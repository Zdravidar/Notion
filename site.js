
const toggle=document.querySelector('header button'),menu=document.querySelector('nav')
function openMenu(open){
 menu.classList.toggle('open',open)
 toggle.setAttribute('aria-expanded',String(open))
}
toggle.addEventListener('click',()=>openMenu(!menu.classList.contains('open')))
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.classList.contains('open')){openMenu(false);toggle.focus()}})
document.addEventListener('click',e=>{
 if(!toggle.contains(e.target))openMenu(false)
 const link=e.target.closest('a[data-event],a[data-channel]')
 if(!link)return
 const {channel,event,id,place}=link.dataset
 const params={source_page:location.pathname}
 if(channel)params.channel=channel
 if(link.dataset.certificate||link.dataset.gift)params.certificate=link.dataset.certificate||link.dataset.gift
 if(id)params.service_id=id
 if(place)params.placement=place
 if(!place)params.placement=link.closest('header')?'header':link.closest('#contacts')?'footer':link.closest('.hero')?'hero':'body'
 if(!event && channel==='map')return
 const name=event||(channel==='reviews'?'reviews_click':'contact_click')
 if(channel==='reviews')params.placement='reviews'
 window.dispatchEvent(new CustomEvent('zdravidar',{detail:{name,params}}))

})
const hero=document.querySelector('.hero'),end=document.querySelector('#contacts'),bar=document.querySelector('.sticky')
const offers=Array.from(document.querySelectorAll('#formats, #certificates'))
function update(){
 const inOffers=offers.some(section=>{
  const bounds=section.getBoundingClientRect()
  return bounds.top<innerHeight && bounds.bottom>0
 })
 bar.classList.toggle('active',!inOffers&&hero.getBoundingClientRect().bottom<=0&&end.getBoundingClientRect().top>innerHeight)
}
window.addEventListener('scroll',update,{passive:true})
window.addEventListener('resize',update)
update()

const copy=document.getElementById('copy')
if(copy)copy.addEventListener('click',async()=>{
 const draft=document.getElementById('draft')
 const state=document.getElementById('copied')
 try{
  await navigator.clipboard.writeText(draft.textContent)
  state.textContent='Текст скопирован. Перед отправкой добавьте свой город и удобное время.'
 }catch{
  const range=document.createRange()
  range.selectNodeContents(draft)
  const sel=window.getSelection()
  sel.removeAllRanges()
  sel.addRange(range)
  state.textContent='Текст выделен. Выберите «Копировать» и вставьте его в переписку.'
 }
})


const targets=document.querySelectorAll('.cards article,.gift,.gallery button,.portrait,.reviews>div,.reading>div>div,.visit-head,.faq details,.duo,.example')
if('IntersectionObserver' in window&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
 const seen=new IntersectionObserver(list=>{
  for(const entry of list)if(entry.isIntersecting){
   const el=entry.target
   const sequence=el.closest('.gallery,.cards,.gifts')
   if(sequence)el.style.setProperty('--delay',Array.from(sequence.children).indexOf(el)*.055+'s')
   el.classList.add('reveal')
   seen.unobserve(el)
  }
 },{rootMargin:'0px 0px -3% 0px'})
 targets.forEach(el=>seen.observe(el))
}
const order=document.getElementById('order'),viewer=document.getElementById('viewer')
if(order&&viewer){
 const large=viewer.querySelector('#large')
 let slides=[],current=0,swipe=null
 function displaySlide(n){
  current=(n+slides.length)%slides.length
  const source=slides[current].querySelector('img')
  large.src=source.src
  large.alt=source.alt
  viewer.querySelector('.controls span').textContent=(current+1)+' / '+slides.length
  large.classList.remove('next-photo')
  void large.offsetWidth
  large.classList.add('next-photo')
 }
 document.querySelectorAll('[data-gallery]').forEach(button=>button.addEventListener('click',()=>{
  slides=Array.from(document.querySelectorAll('[data-gallery]')).filter(el=>el.dataset.gallery===button.dataset.gallery)
  displaySlide(slides.indexOf(button))
  viewer.showModal()
 }))
 viewer.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>displaySlide(current+Number(b.dataset.step)))
 viewer.addEventListener('keydown',e=>{
  if(e.key==='ArrowRight')displaySlide(current+1)
  if(e.key==='ArrowLeft')displaySlide(current-1)
 })
 large.addEventListener('touchstart',e=>{swipe=e.touches.length===1?e.touches[0]:null},{passive:true})
 large.addEventListener('touchend',e=>{
  if(!swipe)return
  const touch=e.changedTouches[0]
  const dx=touch.clientX-swipe.clientX,dy=touch.clientY-swipe.clientY
  swipe=null
  if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy))displaySlide(current-Math.sign(dx))
 },{passive:true})
 document.querySelectorAll('.buy').forEach(button=>button.addEventListener('click',e=>{
  if(!order.showModal||e.ctrlKey||e.metaKey||e.shiftKey)return
  e.preventDefault()
  const gift=button.closest('.gift')
  order.querySelector('h2').textContent=gift.querySelector('h3').textContent
  order.querySelector('#order-meta').textContent=gift.querySelector('.gift-info span').textContent+' · '+gift.querySelector('strong').textContent
  order.querySelector('#order-link').href=button.href
  order.querySelectorAll('[data-channel]').forEach(el=>el.dataset.certificate=button.dataset.gift)
  order.querySelector('#order-text').textContent=new URL(button.href).searchParams.get('text')
  order.querySelector('.feedback').textContent=''
  order.showModal()
  order.scrollTop=0
 }))
 order.querySelector('[data-copy]').onclick=async()=>{
  const text=order.querySelector('#order-text'),feedback=order.querySelector('.feedback')
  try{await navigator.clipboard.writeText(text.textContent);feedback.textContent='Сообщение скопировано'}
  catch{const range=document.createRange();range.selectNodeContents(text);const sel=getSelection();sel.removeAllRanges();sel.addRange(range);feedback.textContent='Текст выделен. Выберите «Копировать».'}
 }
 for(const modal of [order,viewer]){
  modal.querySelector('[data-close]').onclick=()=>modal.close()
  modal.addEventListener('click',e=>{
   const r=modal.getBoundingClientRect()
   if(e.target===modal&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))modal.close()
  })
 }
}
