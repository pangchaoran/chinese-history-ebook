(() => {
  'use strict'
  const root = document.documentElement
  const $ = id => document.getElementById(id)
  const all = (selector, el = document) => [...el.querySelectorAll(selector)]
  const book = document.title
  const chapters = all('article')
  const entries = all('.entry')
  const narrow = matchMedia('(max-width:960px)')
  const storageKey = 'local-reader:' + book + ':v1'
  const defaults = {theme:'paper', font:'serif', size:matchMedia('(max-width:680px)').matches ? 17 : 19, spacing:'2'}
  const saved = load()
  let options = {...defaults, ...saved.options}
  if (['1.7', '1.5', '1.2'].includes(options.spacing)) options.spacing = '1.3'
  const marks = new Set((saved.marks || []).filter(id => $(id)))
  let position = saved.position, chapter, blocks, headings, total = 0
  let toastTimer, saveTimer, highlighted = [], lastLight = 'paper'
  let pending = false, storageOK = true
  const bar = () => $('toolbar').offsetHeight
  const ratio = () => Math.min(1,Math.max(0,scrollY/Math.max(1,root.scrollHeight-innerHeight)))
  const where = (el) => el.getBoundingClientRect().top
  const title = el => el.querySelector('h1').textContent
  const label = (el, text) => { el.title = text; el.setAttribute('aria-label', text) }
  const pressed = (el, on) => el.setAttribute('aria-pressed', String(on))
  function item(tag, text, parent) {
    const el = document.createElement(tag)
    if (text) el.textContent = text
    parent.append(el)
    return el
  }
  function notice(text) {
    clearTimeout(toastTimer)
    $('toast').textContent = text
    $('toast').classList.add('show')
    toastTimer = setTimeout(() => $('toast').classList.remove('show'), 1900)
  }
  function load() {
    try { return JSON.parse(localStorage.getItem(storageKey)) || {} }
    catch { return {} }
  }
  function save() {
    clearTimeout(saveTimer)
    try {
      localStorage.setItem(storageKey, JSON.stringify({options, marks:[...marks], position}))
    } catch {
      if (storageOK) notice('浏览器限制了本地存储，进度和书签仅本次有效')
      storageOK = false
    }
  }

  // Stable paragraph anchors also let a narrow screen reopen the same passage.
  const passages = []
  for (const page of chapters) {
    page.beforeCount = total
    total += Number(page.dataset.length)
    page.blocks = all('.prose :is(h2,h3,p,tr,li)',page)
    page.blocks.forEach((el, n) => { if (!el.id) el.id = page.id + '-b' + n })
    for (const el of [page.querySelector('h1'), ...page.blocks]) {
      const text = el.textContent.trim().replace(/\s+/g, ' ')
      passages.push({page, el, text, folded:text.toLowerCase()})
    }
  }
  function currentBlock() {
    if (scrollY < 8) return chapter
    const y = bar()+34
    let nearest = chapter, top = -Infinity
    for (const el of blocks) {
      const t = where(el)
      if (t > y && !el.closest('.cycle')) break
      if (t <= y && t > top) { nearest = el; top = t }
    }
    return nearest
  }
  function locate(block = currentBlock()) {
    return {page:chapter.id, id:block.id, offset:(bar()+24-where(block))/Math.max(1,block.offsetHeight), fraction:ratio()}
  }
  function restore(spot) {
    const el = $(spot?.id)
    if (!spot || spot.page !== chapter.id || !el || !chapter.contains(el) || el === chapter || spot.fraction >= .9999) {
      scrollTo(0, (spot?.fraction || 0) * (root.scrollHeight-innerHeight))
    } else {
      scrollBy(0, where(el) + spot.offset*el.offsetHeight - bar() - 24)
    }
  }
  function update() {
    pending = false
    const block = currentBlock()
    const here = marks.has(block.id)
    pressed($('bookmark'),here)
    label($('bookmark'), here ? '移除当前位置的书签' : '添加书签')
    const progress = (chapter.beforeCount + ratio() * Number(chapter.dataset.length))/total
    if (chapter !== chapters[0]) {
      $('percent').textContent = (progress >= .99999 ? 100 : Math.floor(progress*100)) + '%'
      $('progress').querySelector('progress').value = progress
    }
    $('top').hidden = scrollY < innerHeight*.65
    if (!$('outline').hidden) highlightSection()
    position = locate(block)
    clearTimeout(saveTimer)
    saveTimer = setTimeout(save, 300)
  }
  function schedule() {
    if (!pending) { pending = true; requestAnimationFrame(update) }
  }
  function highlightSection() {
    const heading = headings.filter(el => where(el) <= bar()+36).at(-1)
    for (const a of $('outline').children) {
      if (a.hash === '#' + (heading?.id || chapter.id)) a.setAttribute('aria-current','location')
      else a.removeAttribute('aria-current')
    }
  }
  function showChapter(page) {
    chapter?.classList.remove('current')
    chapter = page
    chapter.classList.add('current')
    document.title = title(chapter) + ' · ' + book
    blocks = page.blocks
    headings = all('h2',page)
    const group = page.dataset.group
    $('period').textContent = group ? $(group).textContent.replace(/^.+?、/,'') : book
    $('period').href = '#' + (group || 'c00')
    $('progress').hidden = !group
    $('outline').replaceChildren()
    item('a',title(page),$('outline')).href = '#' + chapter.id
    for (const h of headings) item('a',h.textContent,$('outline')).href = '#' + h.id
    for (const a of entries) {
      if (a.hash === '#' + page.id) {
        a.parentElement.open = true
        a.setAttribute('aria-current','page')
      } else a.removeAttribute('aria-current')
    }
    revealEntry()
  }
  function revealEntry() {
    const active = $('toc').querySelector('[aria-current]')
    if (!active || !active.offsetHeight) { if (!active) $('toc').scrollTop = 0; return }
    const box = $('toc').getBoundingClientRect(), row = active.getBoundingClientRect()
    if (row.top < box.top || row.bottom > box.bottom) $('toc').scrollTop += row.top-box.top-box.height*.35
  }
  function navigate(id, push = true, spot = null, query = '') {
    const target = $(id) || chapters[1]
    const page = target.closest('article') || chapters[1]
    if (push) {
      try {
        history.replaceState(locate(), '', location.href)
        if (location.hash !== '#' + id) history.pushState(null, '', '#' + id)
      } catch { /* Some local file viewers limit History API access. */ }
    }
    if ($('search').open) $('search').close()
    closePopovers()
    if (narrow.matches) sidebar(false)
    clearHits()
    if (chapter !== page) showChapter(page)
    if (query) highlight(target,query)
    if (spot?.page === page.id) restore(spot)
    else if (target === page || target.tagName === 'H1') scrollTo(0,0)
    else {
      target.scrollIntoView({block:'start',inline:'nearest'})
      if (target.matches('li,tr')) scrollBy(0,-Math.max(0,bar()+24-where(target)))
    }
    $('reading').focus({preventScroll:true})
    update()
  }
  document.addEventListener('click', e => {
    if (e.target.closest('.skip')) {
      e.preventDefault()
      $('reading').focus({preventScroll:true})
      return
    }
    const a = e.target.closest('a[href^="#c"]')
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    navigate(a.hash.slice(1),true,null,a.dataset.search || '')
  })
  history.scrollRestoration = 'manual'
  addEventListener('popstate', e => {
    const id = location.hash.slice(1) || e.state?.page || 'c01'
    navigate(id,false,e.state)
  })
  addEventListener('scroll',schedule,{passive:true})
  addEventListener('resize',schedule)
  addEventListener('pagehide', () => { position = locate(); save() })
  $('top').onclick = () => navigate(chapter.id)

  function sidebar(open) {
    const mobile = narrow.matches
    root.classList.toggle('drawer',mobile && open)
    root.classList.toggle('closed',!mobile && !open)
    $('sideToggle').setAttribute('aria-expanded',String(open))
    $('workspace').inert = mobile && open
    $('veil').hidden = !mobile || !open
    if (open) {
      revealEntry()
      if (mobile) $('closeSide').focus()
    }
  }
  narrow.addEventListener('change', () => sidebar(!narrow.matches))
  $('sideToggle').onclick = () => {
    const spot = locate()
    sidebar($('sideToggle').getAttribute('aria-expanded') !== 'true')
    restore(spot)
  }
  $('closeSide').onclick = $('veil').onclick = () => { sidebar(false); $('sideToggle').focus() }
  function switchTab(showMarks) {
    $('marks').hidden = !showMarks
    $('toc').hidden = showMarks
    pressed($('marksTab'),showMarks)
    pressed($('tocTab'),!showMarks)
    if (showMarks) showMarksList()
    else revealEntry()
  }
  $('tocTab').onclick = () => switchTab(false)
  $('marksTab').onclick = () => switchTab(true)
  function showMarksList() {
    const list = $('marks')
    list.replaceChildren()
    if (!marks.size) {
      const empty = item('p','',list)
      empty.className = 'empty'
      empty.append($('bookmark').firstElementChild.cloneNode(true),'点击阅读栏上的书签图标，保存当前阅读位置。')
    }
    for (const id of [...marks].reverse()) {
      const block = $(id), page = block.closest('article')
      const row = item('div','',list)
      const link = item('a',title(page),row)
      link.href = '#' + id
      item('span',block === page ? '篇首' : block.textContent.trim().replace(/\s+/g,' '),link)
      const remove = item('button','',row)
      remove.className = 'tool'
      remove.append($('closeSide').firstElementChild.cloneNode(true))
      label(remove,'删除书签 · ' + title(page))
      remove.onclick = () => toggleMark(id)
    }
  }
  function toggleMark(id) {
    const removing = marks.delete(id)
    if (!removing) marks.add(id)
    notice(removing ? '已移除书签' : '已保存书签')
    showMarksList()
    update()
    save()
  }
  $('bookmark').onclick = () => toggleMark(currentBlock().id)

  const panels = [['outline','outlineToggle'], ['settings','styleToggle']]
  function closePopovers() {
    for (const [panel,trigger] of panels) {
      $(panel).hidden = true
      $(trigger).setAttribute('aria-expanded','false')
    }
  }
  for (const [panel,trigger] of panels) {
    $(trigger).onclick = () => {
      const open = $(panel).hidden
      closePopovers()
      if (!open) return
      $(panel).hidden = false
      $(trigger).setAttribute('aria-expanded','true')
      if (panel === 'outline') {
        highlightSection()
        $('outline').querySelector('[aria-current]')?.scrollIntoView({block:'nearest'})
      }
      $(panel).querySelector('a,button')?.focus({preventScroll:true})
    }
  }
  document.addEventListener('click',e => {
    if (!e.target.closest('.popover,#outlineToggle,#styleToggle')) closePopovers()
  })
  function style() {
    const spot = chapter && locate()
    root.dataset.font = options.font
    root.dataset.theme = options.theme
    root.style.setProperty('--fontsize',options.size + 'px')
    root.style.setProperty('--leading',options.spacing)
    root.classList.toggle('compact',options.spacing === '1.3')
    $('size').textContent = options.size
    $('less').disabled = options.size <= 15
    $('more').disabled = options.size >= 28
    if (options.theme !== 'dark') lastLight = options.theme
    label($('night'), options.theme === 'dark' ? '切换日间模式' : '夜间模式')
    for (const b of all('[data-val]')) pressed(b,b.dataset.val === options[b.parentElement.dataset.prop])
    if (spot) { restore(spot); update(); save() }
  }
  for (const b of all('[data-val]')) b.onclick = () => {
    options[b.parentElement.dataset.prop] = b.dataset.val
    style()
  }
  $('less').onclick = () => { options.size--; style() }
  $('more').onclick = () => { options.size++; style() }
  $('reset').onclick = () => { options = {...defaults}; style() }
  $('night').onclick = () => { options.theme = options.theme === 'dark' ? lastLight : 'dark'; style() }
  $('full').hidden = !document.fullscreenEnabled
  $('full').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await root.requestFullscreen()
    } catch { notice('浏览器暂时无法全屏显示') }
  }
  document.onfullscreenchange = () => label($('full'),document.fullscreenElement ? '退出全屏' : '全屏阅读')

  function clearHits() {
    for (const node of highlighted) {
      const parent = node.parentNode
      node.replaceWith(node.textContent)
      parent.normalize()
    }
    highlighted = []
  }
  function paint(container, text, query) {
    const folded = text.toLowerCase()
    let start = 0, n
    while ((n = folded.indexOf(query,start)) >= 0) {
      container.append(text.slice(start,n))
      item('mark',text.slice(n,n+query.length),container)
      start = n + query.length
    }
    container.append(text.slice(start))
  }
  function highlight(target, query) {
    const walker = document.createTreeWalker(target,NodeFilter.SHOW_TEXT)
    const nodes = []
    while (walker.nextNode()) if (walker.currentNode.data.toLowerCase().includes(query)) nodes.push(walker.currentNode)
    for (const node of nodes) {
      const part = document.createDocumentFragment()
      paint(part,node.data,query)
      highlighted.push(...all('mark',part))
      node.replaceWith(part)
    }
  }
  function search() {
    const results = $('results')
    const query = $('query').value.trim().toLowerCase()
    results.replaceChildren()
    results.scrollTop = 0
    if (!query) {
      $('status').textContent = '在目录和全部 ' + (chapters.length-1) + ' 篇正文中搜索'
      return
    }
    const rank = p => p.el.tagName === 'H1' ? 0 : p.page === chapters[0] ? 2 : 1
    const hits = passages.filter(p => p.folded.includes(query)).sort((a,b) => rank(a)-rank(b))
    $('status').textContent = hits.length ? '找到 ' + hits.length + ' 处匹配' : '没有找到匹配内容，请换个关键词试试'
    let limit = 0
    function more() {
      const start = limit
      limit = Math.min(limit+36,hits.length)
      for (const {page,el,text,folded} of hits.slice(start,limit)) {
        const a = item('a',title(page),results)
        a.href = '#' + el.id
        a.dataset.search = query
        const index = folded.indexOf(query)
        const left = Math.max(0,index-24)
        const right = left+Math.max(80,query.length+30)
        const preview = (left ? '…' : '') + text.slice(left,right) + (text.length > right ? '…' : '')
        paint(item('div','',a),preview,query)
      }
      if (limit<hits.length) {
        const next = item('button','显示更多',results)
        next.onclick = () => { next.remove(); more() }
      }
    }
    more()
  }
  function openSearch() {
    closePopovers()
    if (root.classList.contains('drawer')) sidebar(false)
    $('search').showModal()
    $('query').focus()
    $('query').select()
    search()
  }
  document.querySelector('.searchbox').onclick = $('mobileSearch').onclick = openSearch
  $('query').oninput = search
  $('search').querySelector('form').onsubmit = e => {
    e.preventDefault()
    $('results').querySelector('a')?.click()
  }
  $('dismiss').onclick = () => $('search').close()
  $('search').onclick = e => { if (e.target === $('search')) $('search').close() }
  document.addEventListener('keydown',e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault()
      openSearch()
      return
    }
    if ($('search').open) return
    if (e.key === 'Escape') {
      if (root.classList.contains('drawer')) $('closeSide').click()
      else {
        for (const [panel,trigger] of panels) if (!$(panel).hidden) $(trigger).focus()
        closePopovers()
        clearHits()
      }
    }
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || root.classList.contains('drawer') ||
        e.target.closest('.popover,#sidebar,button,input') || !getSelection().isCollapsed) return
    const delta = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0
    const destination = chapters[chapters.indexOf(chapter) + delta]
    if (delta && destination) { e.preventDefault(); navigate(destination.id) }
  })
  style()
  root.classList.add('ready')
  sidebar(!narrow.matches)
  const fragment = location.hash.slice(1)
  const initial = $(fragment)?.closest('article') ? fragment : position?.page || 'c01'
  const reloading = performance.getEntriesByType('navigation')[0]?.type === 'reload'
  const resume = (!fragment || reloading) && $(initial)?.closest('article')?.id === position?.page
  const start = resume ? position : null
  navigate(initial,false,start)
  // A browser may scroll to a URL fragment once more after parsing the document.
  if (start && fragment) addEventListener('pageshow', e => {
    if (!e.persisted) { restore(start); update() }
  }, {once:true})
})()

