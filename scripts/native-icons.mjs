// Draws the icons and splash image of the iOS and Android app (mobile/assets/)
// from the same shapes as the website's icon, public/icon.svg.
//
//   node scripts/native-icons.mjs
//
// Run it again only if the icon changes; the results are committed.
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const out = fileURLToPath(new URL('../mobile/assets/', import.meta.url))

/** The crescent and its star, in the 512-unit space of public/icon.svg. */
const mark = (colour) => `
  <mask id="m"><rect width="512" height="512" fill="#fff"/><circle cx="306" cy="222" r="118" fill="#000"/></mask>
  <circle cx="256" cy="262" r="140" fill="${colour}" mask="url(#m)"/>
  <circle cx="330" cy="206" r="26" fill="${colour}"/>`

const ground = `
  <defs><radialGradient id="g" cx="68%" cy="22%" r="85%"><stop offset="0" stop-color="#3a3478"/><stop offset="1" stop-color="#0e0f33"/></radialGradient></defs>
  <rect width="512" height="512" fill="url(#g)"/>`

/** `scale` shrinks the mark about the centre: Android crops its icons to a circle about two thirds of the width. */
const svg = (inner, scale = 1) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><g transform="translate(256 256) scale(${scale}) translate(-256 -256)">${inner}</g></svg>`)

const write = (name, source, size = 1024) => sharp(source, { density: 300 }).resize(size, size).png().toFile(out + name)

await Promise.all([
  // iOS wants a full square with no transparency; it rounds the corners itself.
  sharp(svg(ground + mark('#ffd98a')), { density: 300 }).resize(1024, 1024).flatten({ background: '#0e0f33' }).png().toFile(out + 'icon.png'),
  write('android-icon-background.png', svg(ground)),
  write('android-icon-foreground.png', svg(mark('#ffd98a'), 0.82)),
  write('android-icon-monochrome.png', svg(mark('#ffffff'), 0.82)),
  write('splash-icon.png', svg(mark('#ffd98a'), 1.5)),
])
console.log('Icons written to mobile/assets/.')
