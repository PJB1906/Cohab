import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createServer } from 'vite'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom'
import assert from 'node:assert/strict'

// Render only public components. No app shell, requests, cookies or session data.
const vite = await createServer({
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  appType: 'custom',
})
try {
  const load = name => vite.ssrLoadModule('/src/features/landing/' + name + '.tsx')
  const { Landing } = await load('Landing')
  const { default: Policy } = await load('Policy')
  const { pages, email, version } = await vite.ssrLoadModule('/src/features/landing/publicInfo.ts')
  const { site } = await vite.ssrLoadModule('/src/android.ts')
  const shell = await readFile('dist/index.html', 'utf8')
  await mkdir('dist/public-pages', { recursive: true })
  for (const [slug, title, description] of [['', 'Cohab', 'Student roommate matching and accommodation discovery for university students aged 18+.'], ...pages]) {
    const path = '/' + slug
    const page = slug ? createElement(Policy, { page: slug }) : createElement(Landing, { signedIn: false })
    const body = renderToStaticMarkup(createElement(StaticRouter, { location: path }, page))
    const html = shell
      .replace(/<title>.*?<\/title>/, '<title>' + title + (slug ? ' | Cohab' : ' | Student roommate matching') + '</title>')
      .replace(/<meta name="description"[^>]*>/, '<meta name="description" content="' + description + '"><link rel="canonical" href="' + site + path + '">')
      .replace('<div id="root"></div>', () => '<div id="root">' + body + '</div>')
    assert.equal(html.match(/<h1\b/g)?.length, 1)
    assert(html.includes('href="' + site + path + '"'))
    for (const [link] of pages) assert(body.includes('href="/' + link + '"'))
    for (const [, anchor] of body.matchAll(/href="#([^"]+)"/g)) assert(body.includes('id="' + anchor + '"'), anchor)
    if (slug) assert(body.includes('mailto:' + email))
    if (slug === 'privacy' || slug === 'terms') assert(body.includes(version))
    if (slug === 'privacy') assert(body.includes('Brevo') && body.includes('gmail.send') && body.includes('Limited Use'))
    if (slug === 'contact') assert.equal(body.match(/subject=Cohab/g)?.length, 8)
    await writeFile('dist/public-pages/' + (slug || 'home') + '.html', html)
  }
} finally {
  await vite.close()
}
