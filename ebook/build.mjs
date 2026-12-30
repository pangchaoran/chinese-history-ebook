// Build a single, self-contained book from md/00_目录.md and the files it lists.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'

const require = createRequire(import.meta.url)
const { Marked } = await import(pathToFileURL(require.resolve('marked')))
const dir = fileURLToPath(new URL('.', import.meta.url))
const asset = (name, encoding = 'utf8') => readFileSync(resolve(dir, name), encoding)
const esc = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const icon = name => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`
const chapterNo = i => String(i).padStart(2, '0')
function cn(n) {
  const digits = '〇一二三四五六七八九'
  return n < 10 ? digits[n] : (n >= 20 ? digits[Math.floor(n/10)] : '') + '十' + (n%10 ? digits[n%10] : '')
}

const md = new Marked()
const files = new Map(readdirSync(resolve(dir, '../md')).filter(f => f.endsWith('.md'))
  .map(file => [file, asset('../md/' + file).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')]))
const indexFile = '00_目录.md'
const catalog = md.lexer(files.get(indexFile))
const book = catalog.find(t => t.type === 'heading' && t.depth === 1).text
const pages = [{id: 'c00', title: '全书目录', file: indexFile}]
const groups = []
for (const token of catalog) {
  if (token.type === 'heading' && token.depth === 2) {
    groups.push({name: token.text, id: 'c00-s' + (groups.length + 1), pages: []})
  }
  if (token.type !== 'table') continue
  for (const [link, date] of token.rows) {
    const {text, href: file} = link.tokens.find(t => t.type === 'link')
    const [number, title] = text.split(/\s+(.+)/)
    assert.equal(number, chapterNo(pages.length), '目录编号有误 ' + text)
    assert(files.has(file), '缺少正文 ' + file)
    const group = groups.at(-1)
    const page = {id: 'c' + number, number, title, date: date.text, group, file}
    pages.push(page)
    group.pages.push(page)
  }
}
const targets = new Map(pages.map(page => [page.file, '#' + page.id]))
assert.equal(targets.size, pages.length, '目录存在重复文件')
for (const file of files.keys()) assert(targets.has(file), '目录未收录 ' + file)

// Preserve the eight edges of the Eastern Han flowchart without a runtime dependency.
function cycle(source) {
  const labels = new Map([...source.matchAll(/(\w+)\[([^\]]+)\]/g)].map(([, id, text]) => [id,text]))
  const edges = source.trim().split('\n').slice(1).map(line =>
    line.replace(/\[[^\]]+\]/g,'').trim().split(/\s*-->\s*/))
  assert(edges.length === 8 && edges.every(([a,b], i) => labels.has(a) && b === edges[(i+1)%8][0]),
    '请检查东汉篇的循环图结构')
  return `<ol class="cycle" aria-label="外戚与宦官的政治循环，第八步回到第一步">${edges.map(([id], i) =>
    `<li data-n="${i+1}">${esc(labels.get(id))}<span aria-hidden="true">${'→↓↓↓←↑↑↑'[i]}</span></li>`
  ).join('')}</ol>\n`
}
let current, section
md.use({renderer: {
  link({href, tokens}) {
    const inner = this.parser.parseInline(tokens)
    if (targets.has(href)) return `<a href="${targets.get(href)}">${inner}</a>`
    assert(/^https?:\/\//.test(href), '未识别的链接 ' + href)
    return `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${inner}</a>`
  },
  heading({depth, tokens}) {
    if (depth === 1) return ''
    if (depth !== 2) return false
    const title = this.parser.parseInline(tokens).replace(/^([一二三四五六七八九十]+)、/,
      '<span class="numeral">$1</span><span class="sr">、</span>')
    return `<h2 id="${current}-s${++section}">${title}</h2>\n`
  },
  code({lang, text}) { return lang === 'mermaid' ? cycle(text) : false },
  html({text}) { return esc(text) }
}})

function pager(page, direction, label) {
  return `<a class="${direction}" href="#${page.id}">${icon(direction)}<span><small>${label}</small>${esc(page.title)}</span></a>`
}
function article(page, i) {
  const {id, file, title, group, date} = page
  current = id
  section = 0
  const raw = files.get(file)
  const count = raw.match(/[\p{Script=Han}a-zA-Z0-9]/gu).length
  const body = md.parse(raw).replaceAll('<table>', '<div class="table-wrap"><table>').replaceAll('</table>', '</table></div>')
  const meta = i ? `<span>${icon('calendar')}${esc(date).replaceAll('。','。<br>')}</span><span>${icon('clock')}约 ${Math.ceil(count / 400)} 分钟</span>`
    : `<span>${icon('book')}共 ${pages.length - 1} 篇</span>`
  return `<article id="${id}" data-group="${group?.id || ''}" data-length="${i ? count : 0}" aria-labelledby="${id}-title">
  <header class="hero"><div class="column">
    <div class="kicker">${i ? '第' + cn(i) + '篇' : esc(book)}<i></i></div>
    <h1 id="${id}-title">${esc(title)}</h1>
    <div class="meta">${meta}</div>
  </div></header>
  <div class="column prose">
${body}  </div>
  <nav class="column pager" aria-label="篇目导航">
    ${i ? pager(pages[i-1], 'prev', i > 1 ? '上一篇' : '返回') : ''}
    ${i + 1 < pages.length ? pager(pages[i+1], 'next', i ? '下一篇' : '开始阅读') : pager(pages[0], 'next', '全书完')}
  </nav>
</article>`
}
const toc = groups.map(g => `<details open>
    <summary>${esc(g.name)}${icon('down')}</summary>
    ${g.pages.map(p => `<a class="entry" href="#${p.id}"><span>${p.number}</span>${esc(p.title)}${icon('book')}</a>`).join('\n    ')}
  </details>`).join('\n  ')
const template = asset('layout.html').replace(/\{icon:(\w+)\}/g, (_, name) => icon(name))
const parts = {
  title: esc(book), toc, total: pages.length - 1,
  pages: pages.map(article).join('\n'),
  css: asset('reader.css').replace('mountains.webp', 'data:image/webp;base64,' + asset('mountains.webp', 'base64')),
  script: asset('reader.js')
}
const html = template.replace(/\{\{(\w+)\}\}/g, (_, key) => parts[key])
const output = resolve(dir, '..', book + '.html')
writeFileSync(output, html)
console.log(`${output}  ${groups.length} 组，${pages.length - 1} 篇，${Math.round(Buffer.byteLength(html)/1024)} KiB`)

