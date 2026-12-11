import { useMemo, useState } from 'react'
import type { CardRef } from '../types.ts'
import { useFact } from '../lib/deck.ts'
import { rng, shuffle } from '../lib/random.ts'
import { categoryOf } from '../lib/topics.ts'

interface Props {
  /** The card the question is about, read a few cards earlier. */
  card: CardRef
  /** How the reader has done on earlier questions in this sitting. */
  score: { asked: number; right: number }
  onAnswer: (card: CardRef, right: boolean) => void
  onNext: () => void
}

/**
 * "Test yourself": one question on a card the reader saw a few swipes ago.
 * Recalling a fact, rather than reading it again, is what makes it stick.
 * Nothing is stored; the tally lasts for this sitting only.
 */
export function QuizCard({ card, score, onAnswer, onNext }: Props) {
  const state = useFact(card.id)
  const [chosen, setChosen] = useState<number>()
  const fact = state.status === 'ready' ? state.fact : undefined
  const quiz = fact?.quiz

  // Shuffled the same way every time for a given card, so a reload does not
  // move the right answer.
  const order = useMemo(() => (quiz ? shuffle([0, 1, 2], rng(`quiz-${card.id}`)) : []), [quiz, card.id])

  if (!quiz) {
    return (
      <div className="pause">
        <h2 className="pause-title">Test yourself</h2>
        <p className="pause-text">{state.status === 'failed' ? 'This question did not load.' : 'Loading a question...'}</p>
        <button type="button" className="text-btn" onClick={onNext}>
          Keep going
        </button>
      </div>
    )
  }

  const answered = chosen !== undefined
  const right = chosen === quiz.answer
  const choose = (option: number) => {
    if (answered) return
    setChosen(option)
    onAnswer(card, option === quiz.answer)
  }

  return (
    <div className="quiz">
      <p className="label">Test yourself · {categoryOf(card.category).name}</p>
      <h2 className="quiz-question">{quiz.question}</h2>
      <div className="quiz-options" role="group" aria-label="Answers">
        {order.map((option) => {
          const state = !answered ? '' : option === quiz.answer ? ' is-right' : option === chosen ? ' is-wrong' : ' is-dim'
          return (
            <button
              key={option}
              type="button"
              className={`quiz-option${state}`}
              aria-pressed={chosen === option}
              disabled={answered}
              onClick={() => choose(option)}
            >
              {quiz.options[option]}
            </button>
          )
        })}
      </div>
      <div className="quiz-result" aria-live="polite">
        {answered && (
          <>
            <p className="quiz-verdict">{right ? 'Right.' : `Not quite. It was: ${quiz.options[quiz.answer]}.`}</p>
            <p className="quiz-from">From the card: {fact.title}</p>
            {score.asked > 1 && (
              <p className="pause-note">
                {score.right} of {score.asked} right in this sitting
              </p>
            )}
            <button type="button" className="text-btn" onClick={onNext}>
              Keep going
            </button>
          </>
        )}
      </div>
    </div>
  )
}
