(() => {
  const counter = 115191797
  if (!Number.isSafeInteger(counter) || counter <= 0 ||
      location.origin !== 'https://zdravidar.ru') return

  const pages = ['/', '/uslugi/online/', '/uslugi/p-dtr/', '/uslugi/ladanie/', '/uslugi/spina-sheya/',
                 '/problemy/ne-mogu-rasslabitsya/', '/problemy/napryazhenie-v-plechah/',
                 '/problemy/bol-v-shee-pri-povorote/', '/problemy/bol-v-pleche-pri-podyome-ruki/',
                 '/problemy/napryazhenie-v-tele/', '/problemy/poyasnica-pri-sidenii-i-naklone/']
  const goals = ['booking_click','contact_click','format_open','formats_click','profile_click',
                 'reviews_click','certificates_click','certificate_open','certificate_contact']
  const allowed = {
    placement:['header','hero','card','sticky','footer','reviews','certificates','gallery','example','body'],
    channel:['telegram','phone','reviews','map'],
    service_id:['kine_osteo','22038680','22038978','22993765'],
    certificate:['750','1000','2000']
  }
  const route = location.pathname.replace(/index\.html$/, '')
  if (!pages.includes(route)) return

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
  send('init', {defer:true, clickmap:false, trackLinks:false, webvisor:true,
    accurateTrackBounce:false, trackHash:false, ecommerce:false, disableYtm:true})
  let referer = ''
  try { referer = new URL(document.referrer).origin + '/' } catch {}
  send('hit', location.origin + route, {referer, title:document.title})
  window.addEventListener('zdravidar', ({detail}) => {
    if (!detail || !goals.includes(detail.name)) return
    const fields = {source_page:route}
    for (const [field, values] of Object.entries(allowed)) {
      const value = detail.params?.[field]
      if (values.includes(value)) fields[field] = value
    }
    send('reachGoal', detail.name, fields)
  })
})()
