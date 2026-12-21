import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join,posix} from 'node:path'
import {runInNewContext} from 'node:vm'
import {once} from 'node:events'
import {server} from './preview.mjs'
import {root,output,files} from './build.mjs'
const read=name=>readFileSync(join(output,name),'utf8')
const urls=['/','/uslugi/online/','/uslugi/p-dtr/','/uslugi/ladanie/','/uslugi/spina-sheya/']
const articleUrls=['/problemy/ne-mogu-rasslabitsya/','/problemy/napryazhenie-v-plechah/','/problemy/bol-v-shee-pri-povorote/','/problemy/bol-v-pleche-pri-podyome-ruki/','/problemy/napryazhenie-v-tele/','/problemy/poyasnica-pri-sidenii-i-naklone/']
const ids=['22038680','22993765','22038680','22038978','22038680']
const expected=['booking_click','contact_click','format_open','formats_click','profile_click','reviews_click','certificates_click','certificate_open','certificate_contact']
const sitemap=Array.from(read('sitemap.xml').matchAll(/<loc>https:\/\/zdravidar.ru([^<]+)<\/loc>/g),m=>m[1])
assert.deepEqual([...urls,...articleUrls].sort(),sitemap.sort())
assert.match(read('robots.txt'),/^User-agent: \*\s+Allow: \/\s+Sitemap: https:\/\/zdravidar\.ru\/sitemap\.xml\s*$/)
const allEvents=new Set(),titles=new Set(),descs=new Set()
let internal=0,book=0,gifts=0,clicks=0
for(const f of files)assert.ok(readFileSync(join(root,f)).equals(readFileSync(join(output,f))),f)
const source=read('metrics.js')
assert.match(source,/const counter = 115191797\b/)
const counts={}
function stub(active,origin='https://zdravidar.ru',path='/'){
  const events={},calls=[],scripts=[]
  const target=()=>({addEventListener(k,f){(events[k]??=[]).push(f)}})
  const location={pathname:path,origin,search:'?email=private',hash:'#private'}
  const document={title:'Здравидар',referrer:'https://ya.ru/?q=private',createElement:()=>({}),head:{append:s=>scripts.push(s)},...target()}
  const fire=(k,e)=>{for(const handler of events[k]||[])handler(e)}
  const window={...target(),dispatchEvent:e=>fire(e.type,e)}
  const context={window,document,URL,location}
  const code=active ? source : source.replace(/const counter = \d+/, 'const counter = 0')
  runInNewContext(code,context)
  if(window.ym){
    calls.push(...window.ym.a.map(args=>Array.from(args)))
    window.ym=(...args)=>calls.push(args)
  }
  return {fire,calls,scripts,context}
}
for(const inactive of [stub(false),stub(true,'http://127.0.0.1:8053'),stub(true,undefined,'/privacy/')]){
  assert.equal(inactive.scripts.length,0)
}
const test=stub(true)
assert.equal(test.scripts.length,1)
assert.equal(test.scripts[0].src,'https://mc.yandex.ru/metrika/tag.js?id=115191797')
assert.deepEqual(test.calls.map(c=>c[1]),['init','hit'])
assert.equal(test.calls[0][2].webvisor,true)
assert.equal(test.calls[0][2].defer,true)
assert.equal(test.calls[1][2],'https://zdravidar.ru/')
assert.equal(test.calls[1][3].referer,'https://ya.ru/')
test.fire('zdravidar',{detail:{name:'booking_confirmed',params:{}}})
assert.equal(test.calls.length,2)
test.fire('zdravidar',{detail:{name:'contact_click',params:{message:'private',channel:'private',name:'private'}}})
assert.doesNotMatch(JSON.stringify(test.calls),/private/)
assert.equal(test.calls.length,3)
for(const [i,path] of urls.entries()){
 const s=read(path.slice(1)+'index.html')
 assert.equal(s.match(/<h1\b/g)?.length,1)
 assert.ok(s.includes('rel="canonical" href="https://zdravidar.ru'+path+'"'))
 assert.doesNotMatch(s,/noindex|nofollow|—/)
 assert.equal(s.split('src="/metrics.js"').length,2)
 assert.equal(s.split('src="/reviews.js"').length,2)
 assert.ok(s.includes('id="reviews-widget"'))
 if(i>0)assert.match(s,/id="reviews-widget"[^>]+data-service="(?:kineziologiya|ladanie|stress)"/)
 assert.doesNotMatch(s,/mc\.yandex\.ru\/(?:metrika|watch)|\bym\s*\(/)
 assert.doesNotMatch(s,/stats-options|Настройки аналитики/)
 assert.equal([...s.matchAll(/\sid="([^"]+)"/g)].length,new Set([...s.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1])).size)
 titles.add(s.match(/<title>(.+?)<\/title>/)[1])
 descs.add(s.match(/name="description" content="(.+?)"/)[1])
 JSON.parse(s.match(/application\/ld\+json">(.+?)<\/script>/)[1])
 const anchorTags=Array.from(s.matchAll(/<a\s+([^>]+)>/g),m=>m[1])
 assert.doesNotMatch(s,/22173191|коротк(?:ий|ого|ому|ую) (?:при[её]м|встреч)|пробный при[её]м/i)
 const bookings=anchorTags.filter(t=>t.includes('data-event="booking_click"'))
 const bookingIds=bookings.map(t=>t.match(/data-id="(\d+)"/)[1])
 assert.deepEqual(bookingIds.sort(),i ? [ids[i],ids[i],ids[i]] : [ids[0],...ids.slice(1)].sort())
 if(i)assert.deepEqual(bookings.map(t=>t.match(/data-place="(\w+)"/)[1]).sort(),['footer','hero','sticky'])
 assert.ok(!anchorTags.some(t=>t.includes('data-id="kine_osteo"')&&t.includes('data-channel="telegram"')))
 if(i===2||i===4)assert.ok(s.includes('Кинезиология, остеопатия, P-DTR (1ч30мин)'))
 if(i===4){
  const graph=JSON.parse(s.match(/application\/ld\+json">(.+?)<\/script>/)[1])
  const offer=graph['@graph'].find(x=>x['@type']==='Service').offers
  assert.equal(Number(offer.price),3000)
  assert.equal(offer.url,'https://dikidi.net/ru/profile/vladimir_mixajlovich_2038980/service/22038680')
  assert.doesNotMatch(s,/45 минут|1 500 ₽/)
 }
 const instrumented=stub(true,undefined,path)
 assert.equal(instrumented.calls[1][2], 'https://zdravidar.ru'+path)
 const {context,fire,calls}=instrumented
 const empty={contains:()=>false,addEventListener(){},setAttribute(){},getBoundingClientRect:()=>({bottom:3}),classList:{toggle(){},contains:()=>false}}
 context.document.querySelector=()=>empty
 context.document.getElementById=()=>null
 context.document.querySelectorAll=()=>[]
 context.CustomEvent=class {constructor(type,fields){this.type=type;Object.assign(this,fields)}}
 context.window=Object.assign(context.window,{innerHeight:800})
 runInNewContext(read('site.js'),context)
 const hero=anchorTags.find(t=>(t.includes('data-event="booking_click"'))&&t.includes('data-place="hero"'))
 assert.ok(hero.includes('data-id="'+ids[i]+'"'))
 for(const t of anchorTags){
  const ds=Object.fromEntries(Array.from(t.matchAll(/data-([\w-]+)="([^"]*)"/g),m=>[m[1],m[2]]))
  if(ds.event==='booking_click'){
   book++
   assert.ok(t.includes('https://dikidi.net/ru/profile/vladimir_mixajlovich_2038980/service/'+ds.id+'"'))
   if(i>0)assert.equal(ds.id,ids[i])
   if(!i&&ds.place==='card')assert.ok(s.includes('<a '+t+'>Записаться</a>'))
  }
  if(ds.event==='certificate_open'){
   gifts++
   const draft=new URL(t.match(/href="(.+?)"/)[1]).searchParams.get('text')
   assert.ok(draft.replaceAll(' ','').includes(ds.gift+'₽'))
  }
  if(!ds.event&&!ds.channel)continue
  const node={dataset:ds,closest:q=>q.startsWith('a[')?node:null}
  const before=calls.length
  fire('click',{target:node})
  if(ds.channel==='map'&&!ds.event){assert.equal(calls.length,before);continue}
  assert.equal(calls.length,before+1)
  const [,method,name,fields]=calls.at(-1)
  assert.equal(method,'reachGoal')
  assert.equal(name,ds.event||(ds.channel==='reviews'?'reviews_click':'contact_click'))
  if(name==='contact_click')assert.ok(['phone','telegram'].includes(ds.channel))
  counts[name]=(counts[name]||0)+1
  assert.ok(expected.includes(name))
  assert.equal(fields.source_page,path)
  assert.ok(fields.placement,JSON.stringify(ds))
  if(ds.id)assert.equal(fields.service_id,ds.id)
  if(ds.gift)assert.equal(fields.certificate,ds.gift)
  if(ds.channel)assert.equal(fields.channel,ds.channel)
  allEvents.add(name);clicks++
 }
}
assert.deepEqual([...allEvents].sort(),expected.sort())
assert.equal(titles.size,5);assert.equal(descs.size,5)
for(const path of articleUrls){
 const s=read(path.slice(1)+'index.html')
 assert.equal(s.match(/<h1\b/g)?.length,1)
 assert.ok(s.includes('rel="canonical" href="https://zdravidar.ru'+path+'"'))
 assert.doesNotMatch(s,/noindex|nofollow|—|DIKIDI/)
 assert.equal(s.split('src="/metrics.js"').length,2)
 JSON.parse(s.match(/application\/ld\+json">(.+?)<\/script>/)[1])
 assert.ok(!titles.has(s.match(/<title>(.+?)<\/title>/)[1]))
 assert.ok(!descs.has(s.match(/name="description" content="(.+?)"/)[1]))
}
console.log(counts)
assert.equal(book,17);assert.equal(gifts,3)
for(const file of files.filter(n=>n.endsWith('.html'))){
 const html=read(file)
 for(const m of html.matchAll(/(?:src|href)="([/#][^"]*)"/g)){
  const [p,hash]=m[1].split('#')
  const dest=!p?file:p.slice(1)+(p.endsWith('/')?'index.html':'')
  assert.ok(files.includes(dest),file+' '+dest)
  if(hash)assert.ok(read(dest).includes('id="'+hash+'"'),dest+'#'+hash)
  internal++
 }
}
for(const file of files.filter(n=>n.endsWith('.css'))){
 for(const m of read(file).matchAll(/url\(['"]?([^'")]+)['"]?\)/g)){
  if(m[1].startsWith('data:'))continue
  const p=posix.resolve('/',posix.dirname(file),m[1]).slice(1)
  assert.ok(files.includes(p),p)
 }
}
server.listen(0,'127.0.0.1')
await once(server,'listening')
const host='http://127.0.0.1:'+server.address().port
try{
 for(const f of files){
  const r=await fetch(host+'/'+f.replace(/index\.html$/,''),{redirect:'manual'})
  assert.equal(r.status,f==='kineziolog-novosibirsk/index.html'?301:200,f)
  await r.arrayBuffer()
 }
 for (const old of ['/kineziolog-novosibirsk','/kineziolog-novosibirsk/','/index.html']){
  const res=await fetch(host+old+'?utm_source=check',{redirect:'manual'})
  assert.equal(res.status,301);assert.equal(res.headers.get('location'),'/?utm_source=check')
 }
 assert.equal((await fetch(host+'/missing-check/')).status,404)
}finally{server.close();server.closeAllConnections()}
console.log({internal,book,gifts,clicks,goals:allEvents.size,pages:titles.size})
console.log('OK: локальные проверки, без обращений к Яндексу и DIKIDI')
