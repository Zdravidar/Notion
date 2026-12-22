(() => {
  const PLATFORMS = {
    yandex: {
      id: 'yandex',
      label: 'Яндекс Карты',
      readUrl: 'https://yandex.ru/maps/org/kineziolog/157285933497/reviews/',
      addUrl: 'https://yandex.ru/maps/org/kineziolog/157285933497/?add-review=true'
    },
    '2gis': {
      id: '2gis',
      label: '2ГИС',
      readUrl: 'https://2gis.ru/novosibirsk/firm/70000001115220092/tab/reviews',
      addUrl: 'https://2gis.ru/novosibirsk/search/%D0%BA%D0%B8%D0%BD%D0%B5%D0%B7%D0%B8%D0%BE%D0%BB%D0%BE%D0%B3/firm/70000001115220092/tab/reviews?m=82.966546%2C55.004736%2F12.84'
    },
    avito: {
      id: 'avito',
      label: 'Авито',
      readUrl: 'https://www.avito.ru/brands/0aaefcbfe3a661cf93c572bfed80f14f/all?src=search_seller_info&iid=8081855956&sellerId=78ba6ded5d8288b2889fa5400c4b1c',
      addUrl: 'https://www.avito.ru/brands/0aaefcbfe3a661cf93c572bfed80f14f/all?src=search_seller_info&iid=8081855956&sellerId=78ba6ded5d8288b2889fa5400c4b1c#login?next=authCallbackAddReview&authsrc=rev'
    },
    dikidi: {
      id: 'dikidi',
      label: 'DIKIDI',
      readUrl: 'https://dikidi.net/2038980',
      addUrl: 'https://dikidi.net/2038980'
    }
  }

  const ORDER = ['yandex', '2gis', 'avito', 'dikidi']

  const SERVICE_GROUPS = [
    {
      id: 'kineziologiya',
      label: 'Кинезиология · Спина и шея',
      url: '/uslugi/spina-sheya/',
      test: txt => /кинезиолог|тестировани|позвоночник|ше[яиею]|спин|поясниц|плеч|лопатк|p-dtr|пдтр|pdtr/i.test(txt)
    },
    {
      id: 'ladanie',
      label: 'Ладание',
      url: '/uslugi/ladanie/',
      test: txt => /ладани/i.test(txt)
    },
    {
      id: 'stress',
      label: 'Напряжение и психосоматика',
      url: '/uslugi/online/',
      test: txt => /напряжен|психосомат|психопатич|стресс|расслаб|бессонниц|сенсорн/i.test(txt)
    },
    {
      id: 'other',
      label: 'Общие отзывы',
      url: '',
      test: () => false
    }
  ]

  function getServiceGroups(rev) {
    if (Array.isArray(rev.groups) && rev.groups.length) return rev.groups
    const text = String(rev.text || '')
    const service = String(rev.service || '')
    const fromText = SERVICE_GROUPS.filter(g => g.id !== 'other' && g.test(text)).map(g => g.id)
    if (fromText.length) return fromText
    const fromService = SERVICE_GROUPS.filter(g => g.id !== 'other' && g.test(service)).map(g => g.id)
    if (fromService.length) return fromService
    return ['other']
  }

  function safeUrl(raw, fallback = '') {
    if (!raw || typeof raw !== 'string') return fallback
    try {
      const parsed = new URL(raw.trim(), 'https://zdravidar.ru')
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.href
    } catch {}
    return fallback
  }

  function normalizePlatform(value) {
    const v = String(value || '').trim().toLowerCase()
    if (v === 'ya' || v === 'yandex' || v === 'yandex_maps' || v === 'яндекс' || v === 'яндекс карты') return 'yandex'
    if (v === '2gis' || v === 'twogis' || v === '2гис' || v === 'gis') return '2gis'
    if (v === 'avito' || v === 'авито') return 'avito'
    if (v === 'dikidi') return 'dikidi'
    return v || 'yandex'
  }

  function normalizeText(value) {
    return String(value || '')
      .toLowerCase()
      .replace(/ё/g, 'е')
      .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  }

  function tokenize(value) {
    const norm = normalizeText(value)
    if (!norm) return []
    return norm.split(' ').filter(Boolean)
  }

  function normalizeAuthor(value) {
    return normalizeText(value)
      .replace(/\b(гость|клиент|пользователь|аноним)\b/g, '')
      .trim()
  }

  function authorsMatch(a, b) {
    const na = normalizeAuthor(a)
    const nb = normalizeAuthor(b)
    if (!na || !nb) return false
    if (na === nb) return true
    const partsA = na.split(' ').filter(Boolean)
    const partsB = nb.split(' ').filter(Boolean)
    if (partsA.length >= 2 && partsB.length >= 2 && partsA[1].length >= 2 && partsB[1].length >= 2 && partsA[1] !== partsB[1]) {
      return false
    }
    const firstA = partsA[0]
    const firstB = partsB[0]
    return firstA.length >= 3 && firstA === firstB
  }

  const RU_MONTHS = {
    январ: 0, феврал: 1, март: 2, апрел: 3, ма: 4, июн: 5,
    июл: 6, август: 7, сентябр: 8, октябр: 9, ноябр: 10, декабр: 11
  }

  function parseDateMs(value) {
    if (!value) return NaN
    const str = String(value).trim()
    if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
      const ts = Date.parse(str)
      return Number.isFinite(ts) ? ts : NaN
    }
    const m = str.toLowerCase().match(/^(\d{1,2})\s+([а-яё]+)(?:\s+(\d{4}))?/)
    if (m) {
      const day = Number(m[1])
      const word = m[2].replace(/ё/g, 'е')
      const monthKey = Object.keys(RU_MONTHS).find(k => word.startsWith(k))
      if (monthKey !== undefined && day >= 1 && day <= 31) {
        const year = m[3] ? Number(m[3]) : new Date().getFullYear()
        return Date.UTC(year, RU_MONTHS[monthKey], day)
      }
    }
    const ts = Date.parse(str)
    return Number.isFinite(ts) ? ts : NaN
  }

  const STOP_WORDS = new Set([
    'и', 'в', 'во', 'на', 'с', 'со', 'у', 'к', 'ко', 'о', 'об', 'по', 'из', 'за', 'от', 'до',
    'не', 'ни', 'что', 'как', 'это', 'то', 'же', 'ли', 'бы', 'но', 'а', 'или', 'да', 'ну',
    'очень', 'мне', 'меня', 'мой', 'моя', 'мое', 'мои', 'его', 'ее', 'их', 'вы', 'вас', 'ваш',
    'мы', 'нас', 'он', 'она', 'они', 'уже', 'все', 'вся', 'был', 'была', 'было', 'были',
    'для', 'так', 'там', 'тут', 'еще', 'просто', 'после', 'при', 'без', 'под', 'над', 'через',
    'хочу', 'могу', 'стало', 'стал', 'стала', 'будет', 'этого', 'этом', 'этой', 'владимир', 'владимира', 'владимиру', 'михайлович', 'михайловича', 'михайловичу'
  ])

  function stemRu(word) {
    let w = String(word || '').toLowerCase().replace(/ё/g, 'е')
    if (w.length <= 4) return w
    w = w.replace(/(ами|ями|ого|его|ому|ему|ыми|ими|ость|иями|аний|ений|ения|ания|овал|ева|ала|или|ила|ило|егося|емся|ется|ются|ать|ять|ить|еть|тись|ться|ой|ей|ый|ий|ая|яя|ое|ее|ые|ие|ом|ем|ам|ям|ах|ях|ов|ев|у|ю|а|я|о|е|и|ы)$/, '')
    return w.length >= 3 ? w : String(word || '').toLowerCase().replace(/ё/g, 'е').slice(0, 4)
  }

  function tokenizeStems(value) {
    return tokenize(value)
      .filter(w => w.length >= 3 && !STOP_WORDS.has(w))
      .map(stemRu)
      .filter(w => w.length >= 3)
  }

  function trigrams(value) {
    const clean = normalizeText(value).replace(/\s+/g, ' ')
    const set = new Set()
    if (clean.length < 3) return set
    for (let i = 0; i <= clean.length - 3; i++) set.add(clean.slice(i, i + 3))
    return set
  }

  function setSimilarity(setA, setB) {
    if (!setA.size || !setB.size) return { jaccard: 0, containment: 0 }
    let inter = 0
    for (const x of setA) if (setB.has(x)) inter++
    const union = setA.size + setB.size - inter
    const minSize = Math.min(setA.size, setB.size)
    return {
      jaccard: union ? inter / union : 0,
      containment: minSize ? inter / minSize : 0
    }
  }

  function wordSimilarity(tokensA, tokensB) {
    return setSimilarity(new Set(tokensA), new Set(tokensB))
  }

  function authorsConflict(a, b) {
    const na = normalizeAuthor(a)
    const nb = normalizeAuthor(b)
    if (!na || !nb) return false
    const partsA = na.split(' ').filter(Boolean)
    const partsB = nb.split(' ').filter(Boolean)
    if (partsA.length >= 2 && partsB.length >= 2 && partsA[0] === partsB[0] && partsA[1].length >= 2 && partsB[1].length >= 2 && partsA[1] !== partsB[1]) {
      return true
    }
    return false
  }

  function toSourceList(item) {
    if (Array.isArray(item.sources) && item.sources.length) {
      return item.sources
        .map(src => {
          const platform = normalizePlatform(src.platform || src.id)
          const meta = PLATFORMS[platform]
          const url = safeUrl(src.url, meta ? meta.readUrl : '')
          if (!url) return null
          return {
            platform,
            label: src.label || (meta ? meta.label : platform),
            url,
            date: src.date || item.date || '',
            rating: Number.isFinite(Number(src.rating)) ? Number(src.rating) : (Number.isFinite(Number(item.rating)) ? Number(item.rating) : null)
          }
        })
        .filter(Boolean)
    }
    const platform = normalizePlatform(item.platform || item.source)
    const meta = PLATFORMS[platform]
    const url = safeUrl(item.url || item.sourceUrl, meta ? meta.readUrl : '')
    if (!url) return []
    return [{
      platform,
      label: meta ? meta.label : platform,
      url,
      date: item.date || '',
      rating: Number.isFinite(Number(item.rating)) ? Number(item.rating) : null
    }]
  }

  function mergeSources(existing, incoming) {
    const map = new Map()
    for (const src of [...existing, ...incoming]) {
      if (!src || !src.url) continue
      const key = src.platform + '|' + src.url
      const prev = map.get(src.platform)
      if (!prev) {
        map.set(src.platform, src)
        continue
      }
      if (prev.url === src.url) continue
      const prevGeneric = PLATFORMS[src.platform] && prev.url === PLATFORMS[src.platform].readUrl
      const nextGeneric = PLATFORMS[src.platform] && src.url === PLATFORMS[src.platform].readUrl
      if (prevGeneric && !nextGeneric) {
        map.set(src.platform, src)
      } else if (!prevGeneric && !nextGeneric) {
        map.set(key, src)
      }
    }
    return Array.from(map.values()).sort((a, b) => {
      const ia = ORDER.indexOf(a.platform)
      const ib = ORDER.indexOf(b.platform)
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib)
    })
  }

  function areDuplicates(a, b) {
    if (!a._normText || !b._normText) return false
    if (a._normText === b._normText) {
      if (a._normText.length >= 15) return true
      return authorsMatch(a.author, b.author)
    }
    const minTokens = Math.min(a._tokens.length, b._tokens.length)
    if (minTokens < 4) return false
    const { jaccard, containment } = wordSimilarity(a._tokens, b._tokens)
    if (jaccard >= 0.72 && minTokens >= 5) return true
    if (containment >= 0.85 && (authorsMatch(a.author, b.author) || minTokens >= 6)) return true

    const tA = parseDateMs(a.date)
    const tB = parseDateMs(b.date)
    const hasDates = Number.isFinite(tA) && Number.isFinite(tB)
    const daysApart = hasDates ? Math.abs(tA - tB) / 86400000 : Infinity
    const sameAuthor = authorsMatch(a.author, b.author)
    const conflictAuthor = authorsConflict(a.author, b.author)
    if (conflictAuthor) return false

    const stemSim = wordSimilarity(a._stems, b._stems)
    const minStems = Math.min(a._stems.length, b._stems.length)
    const triSim = setSimilarity(a._trigrams, b._trigrams)

    if (sameAuthor && jaccard >= 0.55 && (!hasDates || daysApart <= 14)) return true
    if (sameAuthor && minStems >= 5 && (!hasDates || daysApart <= 7)) {
      if (stemSim.jaccard >= 0.28 || stemSim.containment >= 0.45 || triSim.jaccard >= 0.28) return true
    }
    if (hasDates && daysApart <= 1 && minStems >= 6) {
      if (stemSim.jaccard >= 0.44 || stemSim.containment >= 0.6 || (triSim.jaccard >= 0.36 && stemSim.jaccard >= 0.32)) return true
    }
    if (minStems >= 10 && (!hasDates || daysApart <= 14)) {
      if (stemSim.jaccard >= 0.58 || (stemSim.containment >= 0.78 && triSim.jaccard >= 0.45)) return true
    }
    return false
  }

  function pickBetterAuthor(a, b) {
    const na = normalizeAuthor(a)
    const nb = normalizeAuthor(b)
    if (!na && nb) return b
    if (na && !nb) return a
    const sa = String(a || '').trim()
    const sb = String(b || '').trim()
    if (sb.length !== sa.length) return sb.length > sa.length ? b : a
    const capA = (sa.match(/\p{Lu}/gu) || []).length
    const capB = (sb.match(/\p{Lu}/gu) || []).length
    return capB > capA ? b : a
  }

  function pickRating(a, b) {
    const ra = Number(a)
    const rb = Number(b)
    if (Number.isFinite(ra) && ra >= 1 && ra <= 5) return ra
    if (Number.isFinite(rb) && rb >= 1 && rb <= 5) return rb
    return null
  }

  function dedupeReviews(rawItems) {
    const list = Array.isArray(rawItems) ? rawItems : []
    const prepared = list
      .map(item => {
        const text = String(item?.text || '').trim()
        const author = String(item?.author || '').trim() || 'Клиент'
        const sources = toSourceList(item || {})
        if (!text || !sources.length) return null
        const ratingNum = Number(item.rating)
        const rating = Number.isFinite(ratingNum) && ratingNum >= 1 && ratingNum <= 5 ? Math.round(ratingNum) : null
        return {
          author,
          text,
          rating,
          date: String(item.date || '').trim(),
          service: String(item.service || '').trim(),
          sources,
          _normText: normalizeText(text),
          _tokens: tokenize(text),
          _stems: tokenizeStems(text),
          _trigrams: trigrams(text),
          _rawCount: sources.length
        }
      })
      .filter(Boolean)

    const merged = []
    let rawCount = 0
    for (const entry of prepared) {
      rawCount += entry._rawCount
      const match = merged.find(existing => areDuplicates(existing, entry))
      if (!match) {
        merged.push({ ...entry })
        continue
      }
      if (entry.text.length > match.text.length) match.text = entry.text
      match.author = pickBetterAuthor(match.author, entry.author)
      match.rating = pickRating(match.rating, entry.rating)
      if (!match.service && entry.service) match.service = entry.service
      const tM = parseDateMs(match.date)
      const tE = parseDateMs(entry.date)
      if (Number.isFinite(tE) && (!Number.isFinite(tM) || tE > tM)) match.date = entry.date
      match.sources = mergeSources(match.sources, entry.sources)
      match._normText = normalizeText(match.text)
      match._tokens = tokenize(match.text)
      match._stems = tokenizeStems(match.text)
      match._trigrams = trigrams(match.text)
    }

    const items = merged
      .map(({ _normText, _tokens, _stems, _trigrams, _rawCount, ...clean }) => clean)
      .sort((a, b) => {
        const ta = parseDateMs(a.date)
        const tb = parseDateMs(b.date)
        if (Number.isFinite(ta) && Number.isFinite(tb) && ta !== tb) return tb - ta
        if (Number.isFinite(tb)) return 1
        if (Number.isFinite(ta)) return -1
        return b.sources.length - a.sources.length
      })

    return {
      items,
      stats: {
        rawCount,
        uniqueCount: items.length,
        duplicatesRemoved: Math.max(0, rawCount - items.length)
      }
    }
  }

  function pluralReviews(n) {
    const abs = Math.abs(n) % 100
    const mod10 = abs % 10
    if (abs > 10 && abs < 20) return 'отзывов'
    if (mod10 > 1 && mod10 < 5) return 'отзыва'
    if (mod10 === 1) return 'отзыв'
    return 'отзывов'
  }

  function formatDate(value) {
    const ts = parseDateMs(value)
    if (!Number.isFinite(ts)) return ''
    try {
      return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(ts))
    } catch {
      return String(value)
    }
  }

  function el(tag, className, text) {
    const node = document.createElement(tag)
    if (className) node.className = className
    if (text !== undefined && text !== null) node.textContent = text
    return node
  }

  function makeReviewId(author, date, text) {
    const src = normalizeText(author) + '|' + String(date || '') + '|' + normalizeText(text).slice(0, 64)
    let hash = 5381
    for (let i = 0; i < src.length; i++) hash = ((hash << 5) + hash + src.charCodeAt(i)) >>> 0
    return 'rev-' + hash.toString(36)
  }

  function trackReviewInteraction(action, payload) {
    if (typeof window === 'undefined' || typeof CustomEvent === 'undefined') return
    window.dispatchEvent(new CustomEvent('zdravidar:review', {
      detail: { action, ...payload }
    }))
    if (action === 'open_widget' || action === 'expand_card') {
      window.dispatchEvent(new CustomEvent('zdravidar', {
        detail: {
          name: 'reviews_click',
          params: { placement: 'reviews', channel: 'reviews' }
        }
      }))
    }
  }

  function renderWidget(container, items, stats) {
    container.textContent = ''
    const allPlatforms = ['yandex', '2gis', 'avito']
    let activePlatform = 'all'
    const itemsWithGroups = items.map(r => ({
      ...r,
      _groups: getServiceGroups(r)
    }))
    const requestedService = String(container.dataset.service || '').trim()
    const presetGroup = SERVICE_GROUPS.find(g => g.id === requestedService)
    const presetCount = presetGroup ? itemsWithGroups.filter(r => r._groups.includes(presetGroup.id)).length : 0
    let activeService = presetGroup && presetCount > 0 ? presetGroup.id : 'all'
    let groupByService = false
    let isOpen = container.dataset.open === 'true'

    const rated = items.filter(x => Number.isFinite(x.rating))
    const avg = rated.length ? (rated.reduce((s, x) => s + x.rating, 0) / rated.length).toFixed(1).replace('.', ',') : ''

    const head = el('div', 'rev-head')
    const info = el('div', 'rev-summary')
    const meta = el('p', 'rev-meta')
    if (items.length) {
      let summary = (avg ? '★ ' + avg + ' из 5 · ' : '') + items.length + ' ' + pluralReviews(items.length) + ' с Яндекс Карт, 2ГИС и Авито'
      if (activeService !== 'all' && presetGroup) summary += ' · ' + presetGroup.label + ' (' + presetCount + ')'
      meta.textContent = summary
    } else {
      meta.textContent = 'Отзывы собираются с Яндекс Карт, 2ГИС и Авито со ссылками на каждый источник.'
    }
    info.append(meta)

    const panel = el('div', 'rev-panel')
    panel.id = 'reviews-panel'
    panel.hidden = !isOpen

    if (items.length) {
      const launchBtn = el('button', 'rev-launch' + (isOpen ? ' is-open' : ''))
      launchBtn.type = 'button'
      launchBtn.setAttribute('aria-expanded', String(isOpen))
      launchBtn.setAttribute('aria-controls', 'reviews-panel')

      const launchLabel = el('span', 'rev-launch-text', isOpen ? 'Скрыть отзывы' : 'Посмотреть отзывы')
      const launchNum = activeService !== 'all' ? presetCount : items.length
      const launchCount = el('span', 'rev-launch-count', String(launchNum))
      launchBtn.append(launchLabel, launchCount)

      const setWidgetOpen = nextOpen => {
        isOpen = nextOpen
        panel.hidden = !isOpen
        launchBtn.classList.toggle('is-open', isOpen)
        launchBtn.setAttribute('aria-expanded', String(isOpen))
        launchLabel.textContent = isOpen ? 'Скрыть отзывы' : 'Посмотреть отзывы'
        if (isOpen) {
          if (typeof renderCardsArea === 'function' && !bodyArea.children.length) renderCardsArea()
          trackReviewInteraction('open_widget', { total: items.length, duplicatesRemoved: stats.duplicatesRemoved })
        }
      }

      launchBtn.addEventListener('click', () => setWidgetOpen(!isOpen))
      head.append(info, launchBtn)

      if (typeof document !== 'undefined') {
        document.addEventListener('click', e => {
          const link = e.target.closest('a[href$="#reviews"]')
          if (link && !isOpen) setWidgetOpen(true)
        })
        if (typeof location !== 'undefined' && location.hash === '#reviews' && !isOpen) {
          setWidgetOpen(true)
        }
      }

      const controls = el('div', 'rev-controls')
      const toolbar = el('div', 'rev-toolbar')

      const platformFilters = el('div', 'rev-filters')
      platformFilters.setAttribute('role', 'group')
      platformFilters.setAttribute('aria-label', 'Фильтр отзывов по площадкам')

      const groupBtn = el('button', 'rev-group-btn', 'Группировать по услугам')
      groupBtn.type = 'button'
      groupBtn.setAttribute('aria-pressed', 'false')

      const serviceFilters = el('div', 'rev-filters')
      serviceFilters.setAttribute('role', 'group')
      serviceFilters.setAttribute('aria-label', 'Фильтр отзывов по услугам')

      const bodyArea = el('div', 'rev-body')

      const buildCard = rev => {
        const reviewId = makeReviewId(rev.author, rev.date, rev.text)
        const needsExpand = rev.text.length > 135 || rev.text.includes('\n')
        const card = el('article', 'rev-card' + (needsExpand ? ' is-collapsible' : ''))
        card.dataset.reviewId = reviewId
        card.dataset.author = rev.author
        card.dataset.platforms = rev.sources.map(s => s.platform).join(',')
        card.dataset.groups = rev._groups.join(',')

        const top = el('div', 'rev-top')
        top.append(el('strong', 'rev-author', rev.author))
        if (rev.rating) {
          const stars = el('span', 'rev-stars', '★'.repeat(rev.rating))
          stars.setAttribute('aria-label', 'Оценка ' + rev.rating + ' из 5')
          top.append(stars)
        }
        card.append(top)

        const dateLabel = formatDate(rev.date)
        const sub = el('div', 'rev-sub', dateLabel || 'Отзыв подтверждён')
        card.append(sub)

        const textEl = el('p', 'rev-text', rev.text)
        textEl.id = reviewId + '-text'
        card.append(textEl)

        const groupLabels = rev._groups
          .map(gid => SERVICE_GROUPS.find(g => g.id === gid)?.label)
          .filter(Boolean)
        const serviceNote = rev.service || (groupLabels.length && rev._groups[0] !== 'other' ? groupLabels.join(' · ') : '')
        if (serviceNote) {
          card.append(el('div', 'rev-service', serviceNote))
        }

        if (needsExpand) {
          const toggleBtn = el('button', 'rev-more', 'Читать полностью')
          toggleBtn.type = 'button'
          toggleBtn.setAttribute('aria-expanded', 'false')
          toggleBtn.setAttribute('aria-controls', textEl.id)
          toggleBtn.dataset.reviewId = reviewId

          const toggleExpand = () => {
            const expanded = !card.classList.contains('is-expanded')
            card.classList.toggle('is-expanded', expanded)
            toggleBtn.setAttribute('aria-expanded', String(expanded))
            toggleBtn.textContent = expanded ? 'Свернуть' : 'Читать полностью'
            if (expanded) card.dataset.opened = 'true'
            trackReviewInteraction(expanded ? 'expand_card' : 'collapse_card', {
              reviewId,
              author: rev.author,
              date: rev.date,
              platforms: rev.sources.map(s => s.platform),
              groups: rev._groups
            })
          }

          toggleBtn.addEventListener('click', e => {
            e.stopPropagation()
            toggleExpand()
          })
          card.addEventListener('click', e => {
            if (e.target.closest('a, button')) return
            toggleExpand()
          })
          card.append(toggleBtn)
        }

        const srcs = el('div', 'rev-sources')
        for (const src of rev.sources) {
          const a = el('a', 'rev-badge', src.label + ' ↗')
          a.href = src.url
          a.target = '_blank'
          a.rel = 'noopener noreferrer'
          a.dataset.channel = 'reviews'
          a.dataset.reviewId = reviewId
          srcs.append(a)
        }
        card.append(srcs)
        return card
      }

      const PAGE_SIZE = 6
      let visibleLimit = PAGE_SIZE
      const renderCardsArea = () => {
        bodyArea.textContent = ''
        if (!isOpen) return
        const visible = itemsWithGroups.filter(r => {
          const okPlatform = activePlatform === 'all' || r.sources.some(s => s.platform === activePlatform)
          const okService = activeService === 'all' || r._groups.includes(activeService)
          return okPlatform && okService
        })

        if (!visible.length) {
          bodyArea.append(el('p', 'rev-empty', 'По выбранным фильтрам пока нет отзывов.'))
          return
        }

        if (!groupByService) {
          const grid = el('div', 'rev-grid')
          const shown = visible.slice(0, visibleLimit)
          for (const rev of shown) grid.append(buildCard(rev))
          bodyArea.append(grid)
          const remaining = visible.length - shown.length
          if (remaining > 0) {
            const moreWrap = el('div', 'rev-more-wrap')
            const moreBtn = el('button', 'rev-show-more', 'Показать ещё (' + remaining + ')')
            moreBtn.type = 'button'
            moreBtn.addEventListener('click', () => {
              visibleLimit = visible.length
              renderCardsArea()
              trackReviewInteraction('show_more', { shown: visible.length })
            })
            moreWrap.append(moreBtn)
            bodyArea.append(moreWrap)
          }
          return
        }

        const sections = el('div', 'rev-sections')
        const targetGroups = activeService === 'all'
          ? SERVICE_GROUPS
          : SERVICE_GROUPS.filter(g => g.id === activeService)

        for (const grp of targetGroups) {
          const list = visible.filter(r => r._groups.includes(grp.id))
          if (!list.length) continue
          const sec = el('section', 'rev-section')
          const sHead = el('div', 'rev-section-head')
          sHead.append(el('h3', '', grp.label + ' (' + list.length + ')'))
          if (grp.url && (typeof location === 'undefined' || location.pathname !== grp.url)) {
            const link = el('a', '', 'Об услуге →')
            link.href = grp.url
            sHead.append(link)
          }
          const grid = el('div', 'rev-grid')
          for (const rev of list) grid.append(buildCard(rev))
          sec.append(sHead, grid)
          sections.append(sec)
        }
        bodyArea.append(sections)
      }

      const platformBtns = []
      const makePlatformBtn = (id, label, count) => {
        const btn = el('button', 'rev-tab' + (id === 'all' ? ' is-active' : ''), label + ' (' + count + ')')
        btn.type = 'button'
        btn.setAttribute('aria-pressed', String(id === 'all'))
        btn.addEventListener('click', () => {
          activePlatform = id
          visibleLimit = PAGE_SIZE
          for (const b of platformBtns) {
            const on = b === btn
            b.classList.toggle('is-active', on)
            b.setAttribute('aria-pressed', String(on))
          }
          renderCardsArea()
          trackReviewInteraction('filter', { platform: id })
        })
        platformBtns.push(btn)
        return btn
      }

      platformFilters.append(makePlatformBtn('all', 'Все', items.length))
      for (const pid of allPlatforms) {
        const count = items.filter(r => r.sources.some(s => s.platform === pid)).length
        platformFilters.append(makePlatformBtn(pid, PLATFORMS[pid].label, count))
      }

      groupBtn.addEventListener('click', () => {
        groupByService = !groupByService
        groupBtn.classList.toggle('is-active', groupByService)
        groupBtn.setAttribute('aria-pressed', String(groupByService))
        groupBtn.textContent = groupByService ? 'Сгруппировано по услугам ✓' : 'Группировать по услугам'
        renderCardsArea()
        trackReviewInteraction('group_by_service', { grouped: groupByService })
      })

      const serviceBtns = []
      const makeServiceBtn = (id, label, count) => {
        const isCurrent = id === activeService
        const btn = el('button', 'rev-tab' + (isCurrent ? ' is-active' : ''), label + ' (' + count + ')')
        btn.type = 'button'
        btn.setAttribute('aria-pressed', String(isCurrent))
        btn.addEventListener('click', () => {
          activeService = id
          visibleLimit = PAGE_SIZE
          for (const b of serviceBtns) {
            const on = b === btn
            b.classList.toggle('is-active', on)
            b.setAttribute('aria-pressed', String(on))
          }
          renderCardsArea()
          trackReviewInteraction('filter_service', { service: id })
        })
        serviceBtns.push(btn)
        return btn
      }

      serviceFilters.append(makeServiceBtn('all', 'Все услуги', items.length))
      for (const grp of SERVICE_GROUPS) {
        const count = itemsWithGroups.filter(r => r._groups.includes(grp.id)).length
        if (count > 0) serviceFilters.append(makeServiceBtn(grp.id, grp.label, count))
      }

      toolbar.append(platformFilters, groupBtn)
      controls.append(toolbar, serviceFilters)
      panel.append(controls, bodyArea)
      renderCardsArea()
      container.append(head, panel)
    } else {
      head.append(info)
      const links = el('div', 'rev-platforms')
      for (const pid of allPlatforms) {
        const p = PLATFORMS[pid]
        const box = el('div', 'rev-platform')
        box.append(el('strong', '', p.label))
        const readLink = el('a', '', 'Читать отзывы')
        readLink.href = p.readUrl
        readLink.target = '_blank'
        readLink.rel = 'noopener noreferrer'
        readLink.dataset.channel = 'reviews'
        const addLink = el('a', '', 'Оставить отзыв')
        addLink.href = p.addUrl
        addLink.target = '_blank'
        addLink.rel = 'noopener noreferrer'
        addLink.dataset.channel = 'reviews'
        box.append(readLink, addLink)
        links.append(box)
      }
      container.append(head, links)
    }
  }

  async function collectAndRender(container) {
    const collected = []
    const inlineEl = typeof document !== 'undefined' ? document.getElementById('reviews-data') : null
    if (inlineEl && inlineEl.textContent) {
      try {
        const inlineData = JSON.parse(inlineEl.textContent)
        if (Array.isArray(inlineData)) collected.push(...inlineData)
        else if (Array.isArray(inlineData.reviews)) collected.push(...inlineData.reviews)
      } catch {}
    }

    const src = container.dataset.src || '/assets/reviews.json'
    const feeds = (container.dataset.feeds || '')
      .split(',')
      .map(s => s.trim())
      .filter(Boolean)

    const shouldFetchLocal = !(typeof location !== 'undefined' && location.protocol === 'file:' && collected.length)
    const urls = [...(shouldFetchLocal ? [src] : []), ...feeds]
    const results = await Promise.allSettled(
      urls.map(async url => {
        const res = await fetch(url, { headers: { Accept: 'application/json' } })
        if (!res.ok) throw new Error('HTTP ' + res.status)
        return res.json()
      })
    )

    for (const r of results) {
      if (r.status !== 'fulfilled' || !r.value) continue
      const data = r.value
      if (Array.isArray(data)) collected.push(...data)
      else if (Array.isArray(data.reviews)) collected.push(...data.reviews)
    }

    const { items, stats } = dedupeReviews(collected)
    renderWidget(container, items, stats)
  }

  const api = {
    PLATFORMS,
    SERVICE_GROUPS,
    safeUrl,
    normalizeText,
    authorsMatch,
    areDuplicates,
    getServiceGroups,
    dedupeReviews,
    renderWidget,
    collectAndRender
  }

  if (typeof globalThis !== 'undefined') globalThis.ZdravidarReviews = api

  if (typeof document !== 'undefined') {
    const mount = () => {
      const root = document.getElementById('reviews-widget')
      if (root) collectAndRender(root)
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount)
    else mount()
  }
})()
