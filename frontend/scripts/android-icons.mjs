import sharp from 'sharp'
import { readFile } from 'node:fs/promises'

const root = 'android/app/src/main/res'
const svg = await readFile('public/favicon-light.svg', 'utf8')
const paths = svg.slice(svg.indexOf('<path'), svg.lastIndexOf('</svg>'))
const render = (size, source, filename) =>
  sharp(Buffer.from(source), {density: 1200}).resize(size).png().toFile(root + '/' + filename + '.png')

for (const [density, size] of Object.entries({mdpi:48, hdpi:72, xhdpi:96, xxhdpi:144, xxxhdpi:192})) {
  const base = 'mipmap-' + density + '/ic_launcher'
  await render(size, svg, base)
  await render(size, svg.replace('rx="12"', 'rx="24"'), base+'_round')
  await render(size * 2.25, '<svg xmlns="http://www.w3.org/2000/svg" width="108" height="108" viewBox="0 0 108 108"><g transform="translate(24 19) scale(1.25)">'+paths+'</g></svg>', base+'_foreground')
}
await render(864, '<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144"><g transform="translate(39 39) scale(1.375)">'+svg.slice(svg.indexOf('<defs>')) .replace('</svg>','</g></svg>'), 'drawable/cohab_splash')
