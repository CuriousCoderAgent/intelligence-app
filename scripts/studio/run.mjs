// The card studio: sends cards to the Claude API to be edited and illustrated.
//
//   ANTHROPIC_API_KEY=... node scripts/studio/run.mjs studio/job.json
//
// It changes nothing in content/. Everything it makes goes to studio-out/ for
// a person to read first:
//   cards/<id>.json   the card before and after, the editor's reasons and its
//                     evidence for every new fact
//   svg/<id>.svg      the finished drawing      png/<id>.png   the same, rendered
//   summary.json      what ran, what failed, tokens used and the estimated cost
// `node scripts/studio/apply.mjs` then puts approved results into the deck.
//
// The job file says which cards and which steps:
//   { "name": "pilot-1", "model": "claude-opus-5-5", "steps": ["edit", "draw", "review"],
//     "cards": ["sci-petrichor", ...], "review": ["sci-petrichor"], "maxUsd": 15 }
// "review" lists the cards whose drawing is shown back to the model for one
// round of corrections; leave it out to review every drawing.
//
// In GitHub this runs as the "Card studio" workflow, with the key held as the
// repository secret ANTHROPIC_API_KEY.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import Anthropic from '@anthropic-ai/sdk'
import { loadDeckOrExit } from '../lib/deck.mjs'
import { ARTIST_SYSTEM, EDITOR_SYSTEM, REVIEW_TASK, artistTask, editorTask } from './prompts.mjs'
import { census, clean, extractSvg, finish, render } from './svg.mjs'

const jobPath = process.argv[2] ?? 'studio/job.json'
const job = JSON.parse(readFileSync(jobPath, 'utf8'))
const MODEL = job.model ?? 'claude-opus-5-5'
const STEPS = job.steps ?? ['edit', 'draw', 'review']
const MAX_USD = job.maxUsd ?? 10
const OUT = join('studio-out', job.name ?? 'run')

if (!process.env.ANTHROPIC_API_KEY) {
  console.error('ANTHROPIC_API_KEY is not set. In GitHub, add it as a repository secret with that name.')
  process.exit(1)
}

const { topics, facts } = loadDeckOrExit()
const TOPIC = Object.fromEntries(topics.map((topic) => [topic.id, topic]))
const FACT = new Map(facts.map((fact) => [fact.id, fact]))
const fields = JSON.parse(readFileSync('content/pack.schema.json', 'utf8')).items.properties
// The same character rule `npm run check` applies (scripts/lib/deck.mjs).
const UNSUPPORTED_CHAR = /[^ -~ -ÿıŒœ–—‘’“”…€−]/u

const unknown = job.cards.filter((id) => !FACT.has(id))
if (unknown.length) {
  console.error(`Not card ids: ${unknown.join(', ')}`)
  process.exit(1)
}

for (const dir of ['cards', 'svg', 'png']) mkdirSync(join(OUT, dir), { recursive: true })

// ---- Money -----------------------------------------------------------------

/** US dollars per million tokens: [input, output]. Web search is $10 per 1,000. */
const PRICES = {
  'claude-opus-5-5': [4, 20],
  'claude-fable-5-2': [8, 40],
  'claude-sonnet-5-5': [2, 10],
  'claude-haiku-5-5': [0.1, 0.5],
}
const [PRICE_IN, PRICE_OUT] = PRICES[MODEL] ?? PRICES['claude-opus-5-5']
const spent = { requests: 0, input: 0, cacheWrite: 0, cacheRead: 0, output: 0, searches: 0 }
const dollars = (u = spent) =>
  (u.input * PRICE_IN + u.cacheWrite * PRICE_IN * 1.25 + u.cacheRead * PRICE_IN * 0.1 + u.output * PRICE_OUT) / 1e6 +
  u.searches * 0.01

// ---- One request -----------------------------------------------------------

const client = new Anthropic({ maxRetries: 4 })

/**
 * Sends one conversation and returns the finished reply. Streams, because a
 * drawing can take minutes; resumes a turn the server paused while searching;
 * and lets the API retry on another model if a safety check declines.
 */
async function ask({ system, messages, effort, tools, maxTokens = 32000 }, tally) {
  let container
  for (let resumes = 0; ; resumes += 1) {
    const message = await client.beta.messages
      .stream({
        model: MODEL,
        max_tokens: maxTokens,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
        output_config: { effort },
        messages,
        ...(tools ? { tools } : {}),
        ...(container ? { container } : {}),
      })
      .finalMessage()

    const usage = message.usage
    for (const target of [spent, tally]) {
      target.requests += 1
      target.input += usage.input_tokens ?? 0
      target.cacheWrite += usage.cache_creation_input_tokens ?? 0
      target.cacheRead += usage.cache_read_input_tokens ?? 0
      target.output += usage.output_tokens ?? 0
      target.searches += usage.server_tool_use?.web_search_requests ?? 0
    }
    if (message.container?.id) container = message.container.id

    if (message.stop_reason === 'pause_turn' && resumes < 5) {
      messages = [...messages, { role: 'assistant', content: message.content }]
      continue
    }
    if (message.stop_reason === 'refusal') {
      throw new Error(`declined by a safety check (${message.stop_details?.category ?? 'no category given'})`)
    }
    if (message.stop_reason !== 'end_turn') throw new Error(`stopped early: ${message.stop_reason}`)
    return message
  }
}

const textOf = (message) =>
  message.content
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('')

// ---- Editing ---------------------------------------------------------------

const CARD_FIELDS = ['title', 'body', 'takeaway', 'source', 'visual']
const VERDICTS = ['keep', 'sharpened', 'deepened', 'thin']

/** The JSON object at the end of an editor's reply. */
function parseAnswer(text) {
  const fenced = [...text.matchAll(/```json\s*([\s\S]*?)```/g)].pop()?.[1]
  const raw = fenced ?? text.slice(text.lastIndexOf('\n{') + 1)
  return JSON.parse(raw)
}

/** Everything wrong with an edited card, in words the editor can act on. */
function problemsWith(answer, original) {
  const problems = []
  if (!VERDICTS.includes(answer.verdict)) problems.push(`"verdict" must be one of ${VERDICTS.join(', ')}`)
  for (const field of CARD_FIELDS) {
    const value = answer[field]
    if (typeof value !== 'string') {
      problems.push(`"${field}" is missing`)
      continue
    }
    const { minLength, maxLength } = fields[field]
    if (value.length < minLength || value.length > maxLength) {
      problems.push(`"${field}" is ${value.length} characters; it must be ${minLength} to ${maxLength}`)
    }
    const bad = value.match(UNSUPPORTED_CHAR)
    if (bad) problems.push(`"${field}" contains "${bad[0]}", which the app's fonts cannot show; use plain text`)
    if (value !== value.trim() || /\n/.test(value)) problems.push(`"${field}" must be one line with no space at either end`)
  }
  if (typeof answer.title === 'string' && /[!?]\s*$/.test(answer.title)) problems.push('the title must be a statement')
  const quiz = answer.quiz
  if (!quiz || typeof quiz.question !== 'string' || !Array.isArray(quiz.options)) problems.push('"quiz" must have a question and three options')
  else {
    if (quiz.question.length < 15 || quiz.question.length > 120) problems.push(`the quiz question is ${quiz.question.length} characters; it must be 15 to 120`)
    if (quiz.options.length !== 3 || new Set(quiz.options).size !== 3) problems.push('the quiz needs exactly three different options')
    for (const option of quiz.options) if (typeof option !== 'string' || option.length < 1 || option.length > 60) problems.push('each quiz option must be 1 to 60 characters')
    if (![0, 1, 2].includes(quiz.answer)) problems.push('"answer" must be 0, 1 or 2')
    const bad = [quiz.question, ...quiz.options].join(' ').match(UNSUPPORTED_CHAR)
    if (bad) problems.push(`the quiz contains "${bad[0]}", which the app's fonts cannot show`)
  }
  const bodyChanged = answer.body !== original.body || answer.source !== original.source
  if (bodyChanged && !['deepened', 'thin'].includes(answer.verdict)) {
    problems.push(`verdict "${answer.verdict}" means the body and source are returned exactly as given, but they differ`)
  }
  if (bodyChanged) {
    const evidence = Array.isArray(answer.evidence) ? answer.evidence : []
    const complete = evidence.filter((item) => item?.claim && item?.url && item?.quote)
    if (!complete.length) problems.push('the body or source changed, so "evidence" must list each new fact with its url and a supporting quote')
  }
  return problems
}

const WEB_SEARCH = [{ type: 'web_search_20260318', name: 'web_search', max_uses: job.maxSearches ?? 4 }]

async function edit(card, topic, tally) {
  let messages = [{ role: 'user', content: editorTask(card, topic) }]
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const message = await ask({ system: EDITOR_SYSTEM, messages, effort: job.effort ?? 'high', tools: WEB_SEARCH, maxTokens: 16000 }, tally)
    let answer
    let problems
    try {
      answer = parseAnswer(textOf(message))
      problems = problemsWith(answer, card)
    } catch (error) {
      problems = [`the reply did not end with a JSON object that parses (${error.message})`]
    }
    if (!problems.length) {
      const after = Object.fromEntries(CARD_FIELDS.map((field) => [field, answer[field]]))
      return { verdict: answer.verdict, after, quiz: answer.quiz, changes: answer.changes ?? '', evidence: answer.evidence ?? [] }
    }
    messages = [
      ...messages,
      { role: 'assistant', content: message.content },
      { role: 'user', content: `That answer cannot be used:\n- ${problems.join('\n- ')}\nSend the corrected JSON object in a \`\`\`json block.` },
    ]
  }
  throw new Error('the editor did not return a usable card in two attempts')
}

// ---- Drawing ---------------------------------------------------------------

async function draw(card, topic, review, tally) {
  let messages = [{ role: 'user', content: artistTask(card, topic) }]
  const first = await ask({ system: ARTIST_SYSTEM, messages, effort: 'high' }, tally)
  const draft = extractSvg(textOf(first))
  if (!draft) throw new Error('the illustrator did not return an SVG document')
  let { svg, removed } = clean(draft)
  let reviewed = 'not reviewed'

  if (review) {
    writeFileSync(join(OUT, 'svg', `${card.id}.draft.svg`), finish(svg, topic))
    const preview = await render(finish(svg, topic), topic, 512)
    messages = [
      ...messages,
      { role: 'assistant', content: first.content },
      {
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: 'image/png', data: preview.toString('base64') } },
          { type: 'text', text: REVIEW_TASK },
        ],
      },
    ]
    const second = await ask({ system: ARTIST_SYSTEM, messages, effort: 'high' }, tally)
    const revised = extractSvg(textOf(second))
    if (revised) {
      const cleaned = clean(revised)
      svg = cleaned.svg
      removed = [...new Set([...removed, ...cleaned.removed])]
      reviewed = 'redrawn after review'
    } else {
      reviewed = 'kept after review'
    }
  }

  const finished = finish(svg, topic)
  writeFileSync(join(OUT, 'svg', `${card.id}.svg`), finished)
  writeFileSync(join(OUT, 'png', `${card.id}.png`), await render(finished, topic))
  return { ...census(svg), removed, reviewed }
}

// ---- The run ---------------------------------------------------------------

const results = []
let stopped = false

async function work(id) {
  const card = FACT.get(id)
  const topic = TOPIC[card.category]
  const before = Object.fromEntries(CARD_FIELDS.map((field) => [field, card[field]]))
  const tally = { requests: 0, input: 0, cacheWrite: 0, cacheRead: 0, output: 0, searches: 0 }
  const result = { id, topic: topic.id, pack: card.pack, before, after: before, errors: [] }

  if (STEPS.includes('edit')) {
    try {
      Object.assign(result, await edit(card, topic, tally))
    } catch (error) {
      result.errors.push(`edit: ${error.message}`)
    }
  }
  if (STEPS.includes('draw')) {
    try {
      const review = STEPS.includes('review') && (job.review ?? job.cards).includes(id)
      result.drawing = await draw({ ...card, ...result.after }, topic, review, tally)
    } catch (error) {
      result.errors.push(`draw: ${error.message}`)
    }
  }
  result.usage = { ...tally, usd: Number(dollars(tally).toFixed(4)) }
  writeFileSync(join(OUT, 'cards', `${id}.json`), `${JSON.stringify(result, null, 2)}\n`)
  results.push(result)
  const state = result.errors.length ? `FAILED (${result.errors.join('; ')})` : `${result.verdict ?? 'drawn'}`
  console.log(`${id}: ${state}, $${result.usage.usd.toFixed(2)}; run total $${dollars().toFixed(2)}`)
}

const queue = [...job.cards]
const worker = async () => {
  while (queue.length) {
    if (dollars() >= MAX_USD) {
      stopped = true
      return
    }
    await work(queue.shift())
  }
}
await Promise.all(Array.from({ length: job.concurrency ?? 4 }, worker))

const failed = results.filter((result) => result.errors.length)
const summary = {
  job: job.name,
  model: MODEL,
  steps: STEPS,
  cards: results.length,
  notStarted: queue,
  failed: failed.map((result) => ({ id: result.id, errors: result.errors })),
  verdicts: Object.fromEntries(VERDICTS.map((verdict) => [verdict, results.filter((result) => result.verdict === verdict).length])),
  usage: spent,
  estimatedUsd: Number(dollars().toFixed(2)),
  usdPerCard: results.length ? Number((dollars() / results.length).toFixed(3)) : 0,
}
writeFileSync(join(OUT, 'summary.json'), `${JSON.stringify(summary, null, 2)}\n`)

console.log(`\n${results.length} card(s) done, ${failed.length} with a failed step. Estimated cost $${summary.estimatedUsd}.`)
if (stopped) console.log(`Stopped at the job's limit of $${MAX_USD}; ${queue.length} card(s) were not started.`)
// A run that produced nothing is a failure; one with some failed cards still
// hands over what it made.
process.exit(results.length && failed.length === results.length ? 1 : 0)
