import { readFile, readdir, writeFile, rm } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import sharp from 'sharp'

// Only the site's bundled photography is resized, never user uploads.
for (const name of await readdir('public/photos')) {
  if (!name.endsWith('.webp')) continue
  const image = sharp('public/photos/' + name)
  for (const width of [320, 640, 960]) {
    await image
      .clone()
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: 78 })
      .toFile('dist/photos/' + name.replace('.webp', '-' + width + '.webp'))
  }
}

// APKs already compress their own contents.
if (process.argv.includes('--android')) {
  // Updates are checked on the server. Don't package stale metadata or a service worker.
  await rm('dist/android-release.json', {force:true})
  await rm('dist/sw.js', {force:true})
  process.exit(0)
}

// Compress once at build time instead of on every request.
for (const name of await readdir('dist/assets')) {
  if (!/\.(js|css)$/.test(name)) continue
  const file = 'dist/assets/' + name
  const data = await readFile(file)
  if (data.length >= 1024) await writeFile(file + '.gz', gzipSync(data, { level: 9 }))
}
