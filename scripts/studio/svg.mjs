// Turns the SVG text a model wrote into a picture the app can ship: pulls the
// document out of the reply, removes anything a drawing has no business
// containing, adds the finish every card shares, and renders it.
import sharp from 'sharp'

export const WIDTH = 1024
export const HEIGHT = 1536

/** The <svg>...</svg> document inside a reply, or undefined if there is none. */
export const extractSvg = (text) => text.match(/<svg[\s\S]*<\/svg>/i)?.[0]

/**
 * A drawing is shapes, gradients and filters. Model output is not trusted, so
 * everything else is removed: scripts, embedded pages, pictures loaded from
 * elsewhere, entity tricks, event handlers and links out of the document.
 * @returns {{ svg: string, removed: string[] }}
 */
export function clean(svg) {
  const removed = []
  const strip = (pattern, label) => {
    svg = svg.replace(pattern, () => {
      if (!removed.includes(label)) removed.push(label)
      return ''
    })
  }
  strip(/<\?xml[\s\S]*?\?>/gi, 'xml declaration')
  strip(/<!DOCTYPE[\s\S]*?>/gi, 'doctype')
  strip(/<!ENTITY[\s\S]*?>/gi, 'entity')
  strip(/<!--[\s\S]*?-->/g, 'comments')
  for (const tag of ['script', 'foreignObject', 'style', 'text', 'iframe', 'animate', 'animateTransform', 'animateMotion', 'set']) {
    strip(new RegExp(`<${tag}\\b[\\s\\S]*?</${tag}\\s*>`, 'gi'), `<${tag}>`)
    strip(new RegExp(`<${tag}\\b[^>]*/>`, 'gi'), `<${tag}>`)
  }
  strip(/<image\b[^>]*>(?:\s*<\/image\s*>)?/gi, '<image>')
  strip(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*')/gi, 'event handler')
  // A reference may only point inside the document ("#name").
  strip(/\s(?:xlink:)?href\s*=\s*(?:"(?!#)[^"]*"|'(?!#)[^']*')/gi, 'outside link')
  strip(/url\(\s*["']?(?!#)[^)]*\)/gi, 'outside url()')

  // One fixed canvas, whatever the reply declared.
  svg = svg.replace(/<svg\b[^>]*>/i, (open) => {
    const kept = open
      .replace(/\s(?:width|height|viewBox|preserveAspectRatio)\s*=\s*(?:"[^"]*"|'[^']*')/gi, '')
      .replace(/^<svg/i, '')
      .replace(/>$/, '')
    const xmlns = /xmlns\s*=/.test(kept) ? '' : ' xmlns="http://www.w3.org/2000/svg"'
    return `<svg${xmlns}${kept} viewBox="0 0 ${WIDTH} ${HEIGHT}" width="${WIDTH}" height="${HEIGHT}">`
  })
  return { svg, removed }
}

/**
 * The finish shared by every picture: the bottom falls away to the topic's
 * ground colour, where the card's text begins. (A film grain was tried here
 * and dropped: it made each file about twenty times larger.)
 */
export function finish(svg, topic) {
  const layer = [
    '<defs>',
    '<linearGradient id="lumen-fall" x1="0" y1="0" x2="0" y2="1">',
    `<stop offset="0.58" stop-color="${topic.ground}" stop-opacity="0"/>`,
    `<stop offset="0.80" stop-color="${topic.ground}" stop-opacity="0.82"/>`,
    `<stop offset="0.94" stop-color="${topic.ground}" stop-opacity="1"/>`,
    '</linearGradient>',
    '</defs>',
    `<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#lumen-fall)"/>`,
  ].join('')
  return svg.replace(/<\/svg\s*>\s*$/i, `${layer}</svg>`)
}

/** Renders SVG text to PNG bytes. The topic's ground shows through any gap. */
export const render = (svg, topic, width = WIDTH) =>
  sharp(Buffer.from(svg), { density: 72 })
    .resize({ width })
    .flatten({ background: topic.ground })
    .png()
    .toBuffer()

/** Counts what a drawing is made of, to spot an empty or runaway one. */
export const census = (svg) => ({
  characters: svg.length,
  shapes: (svg.match(/<(?:path|rect|circle|ellipse|polygon|polyline|line|use)\b/gi) ?? []).length,
})
