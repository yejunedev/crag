// vite build 뒤에 주소마다 내용이 담긴 HTML을 dist에 만든다.
// Cloudflare Pages는 /about을 about.html로 보여주고, 404.html이 있으면 없는 주소에 404로 답한다.
import { readFile, writeFile } from 'node:fs/promises'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

const SITE = 'https://crag-1lm.pages.dev'

const escape = (text) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

function replaceOnce(html, pattern, value) {
  if (!pattern.test(html)) throw new Error(`index.html에서 ${pattern}을 찾지 못했습니다.`)
  return html.replace(pattern, () => value)
}

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
try {
  const { default: StaticPage } = await vite.ssrLoadModule('/src/prerender.jsx')
  const { PAGES } = await vite.ssrLoadModule('/src/lib/pages.js')
  const template = await readFile('dist/index.html', 'utf8')
  for (const [path, { title, description }] of Object.entries(PAGES)) {
    let html = replaceOnce(template, /<title>[^<]*<\/title>/, `<title>${escape(title)}</title>`)
    html = replaceOnce(
      html,
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/,
      `<meta name="description" content="${escape(description)}" />`,
    )
    // 공유했을 때 나오는 제목, 설명, 주소
    const og = { title, description, url: SITE + path }
    for (const [name, value] of Object.entries(og)) {
      html = replaceOnce(
        html,
        new RegExp(`<meta property="og:${name}" content="[^"]*"\\s*/?>`),
        `<meta property="og:${name}" content="${escape(value)}" />`,
      )
    }
    html = replaceOnce(html, /<div id="root"><\/div>/, `<div id="root">${renderToStaticMarkup(createElement(StaticPage, { path }))}</div>`)
    await writeFile(`dist/${path === '/' ? 'index' : path.slice(1)}.html`, html)
  }
  console.log(`${Object.keys(PAGES).length}개 페이지의 HTML을 만들었습니다.`)
} finally {
  await vite.close()
}
