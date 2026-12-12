/* Положительный ID своего счётчика задаётся только после настройки целей. */
(() => {
  const counter = 0
  if (!Number.isSafeInteger(counter) || counter <= 0 ||
      location.origin !== 'https://zdravidar.ru') return

  const key = 'zdravidar.analytics.v1'
  const pages = ['/', '/uslugi/online/', '/uslugi/p-dtr/', '/uslugi/ladanie/', '/uslugi/spina-sheya/']
  const goals = ['booking_click','contact_click','format_open','formats_click','profile_click',
                 'reviews_click','certificates_click','certificate_open','certificate_contact']
  const allowed = {
    placement:['header','hero','card','sticky','footer','reviews','certificates','gallery','example','body'],
    channel:['telegram','phone','reviews','map'],
    service_id:['22173191','22038680','22038978','22993765'],
    certificate:['750','1000','2000']
  }
  const route = location.pathname.replace(/index\.html$/, '')
  if (!pages.includes(route)) return

  let enabled = false
  function start() {
    if (enabled) return
    enabled = true
    if (!window.ym) {
      window.ym = function () { (window.ym.a = window.ym.a || []).push(arguments) }
      window.ym.l = Date.now()
      const script = document.createElement('script')
      script.async = true
      script.referrerPolicy = 'no-referrer'
      script.src = 'https://mc.yandex.ru/metrika/tag.js?id=' + counter
      document.head.append(script)
    }
    const send = (...args) => { try { window.ym(counter, ...args) } catch {} }
    send('init', {defer:true, clickmap:false, trackLinks:false, webvisor:false,
      accurateTrackBounce:false, trackHash:false, ecommerce:false, disableYtm:true})
    let referer = ''
    try { referer = new URL(document.referrer).origin + '/' } catch {}
    send('hit', location.origin + route, {referer, title:document.title})
    window.addEventListener('zdravidar', ({detail}) => {
      if (!enabled || !detail || !goals.includes(detail.name)) return
      const fields = {source_page:route}
      for (const [field, values] of Object.entries(allowed)) {
        const value = detail.params?.[field]
        if (values.includes(value)) fields[field] = value
      }
      send('reachGoal', detail.name, fields)
    })
  }
  const options = document.querySelector('.stats-options')
  const box = document.createElement('dialog')
  if (!options || typeof box.showModal !== 'function') return
  box.className = 'stats-dialog'
  box.setAttribute('aria-labelledby','stats-title')
  box.innerHTML = '<h2 id="stats-title">Статистика посещений</h2><p>Разрешить Яндекс Метрике учитывать просмотры и нажатия на кнопки? Сервис может использовать файлы cookie. Запись экрана отключена. Выбор можно изменить внизу страницы.</p><a href="/privacy/">Подробнее</a><div class="row"><button type="button" data-choice="no" class="btn">Отклонить</button><button type="button" data-choice="yes" class="btn">Разрешить</button></div>'
  document.body.append(box)
  options.hidden = false
  options.onclick = () => box.showModal()
  let choice
  try { choice = localStorage.getItem(key) } catch {}
  function choose(value) {
    try { localStorage.setItem(key, value) } catch {}
    box.close()
    if (value === 'yes') start()
    else if (enabled) { enabled = false; location.reload() }
  }
  box.addEventListener('click', e => {
    const value = e.target.dataset.choice
    if (value === 'yes' || value === 'no') choose(value)
  })
  box.addEventListener('cancel', e => { e.preventDefault(); choose('no') })
  window.addEventListener('storage', e => {
    if (e.key === key && e.newValue !== 'yes' && enabled) { enabled = false; location.reload() }
  })
  if (choice === 'yes') start()
  else if (choice !== 'no') box.showModal()
})()
