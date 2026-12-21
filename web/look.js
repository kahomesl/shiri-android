'use strict'

// Name, accessible label color in light and dark mode, gradient highlight and shadow.
const accents={
  blue:['海湾蓝','#095fce','#83c2ff','#62cafe','#183eb7'],
  teal:['松石绿','#00736c','#69dfd1','#52e0bd','#005462'],
  jade:['青竹绿','#347128','#9adc83','#a9da63','#195d4a'],
  amber:['琥珀橙','#a04b06','#ffc078','#ffc155','#963b13'],
  coral:['珊瑚红','#be363f','#ff998d','#ff9278','#a62652'],
  pink:['蔷薇粉','#b12268','#ff99ca','#fa91c6','#8c195b'],
  iris:['鸢尾紫','#7040c3','#c2a6ff','#bc9aff','#4721a6'],
  slate:['石墨灰','#465774','#bbcae3','#adbfda','#222d4a']
}
const accent=()=>data.accent||'blue'
const systemMotion=matchMedia('(prefers-reduced-motion: reduce)')
let reduce=false, trial='', closing
function syncMotion(){
  reduce=!!data.reduceMotion||systemMotion.matches||host?.animationsEnabled?.()===false
  document.documentElement.classList.toggle('still',reduce)
}
systemMotion.addEventListener('change',syncMotion)
function paintAccent(key){
  const style=document.documentElement.style
  if(!style)return
  const [,day,night,shine,shade]=accents[key]
  style.setProperty('--dayInk',day)
  style.setProperty('--nightInk',night)
  style.setProperty('--shine',shine)
  style.setProperty('--shade',shade)
  style.setProperty('--tint',day+'15')
  style.setProperty('--tintDark',night+'24')
  style.setProperty('--mist',shine+'36')
  style.setProperty('--glow',day+'14')
}
function showAccents(){
  trial=accent()
  const choices=Object.entries(accents).map(([key,[name,day,,shine,shade]])=>
    `<button data-do="tryAccent" data-value="${key}" aria-pressed="${trial===key}">
      <i style="background:linear-gradient(140deg,${shine},${day} 62%,${shade})">${icon('ok',21)}</i>${tr(name)}</button>`).join('')
  show('colors',sheetTop(tr("主题色"),'saveAccent')+`
    <div class="colorSample">
      <svg viewBox="0 0 360 130" preserveAspectRatio="none" aria-hidden="true">
        <circle cx="273" cy="52" r="28" fill="white" opacity=".92"/>
        <path d="M0 110 Q70 42 167 78 T361 43 V135H0Z" fill="white" opacity=".25"/>
        <path d="M0 114 Q82 91 158 99 C238 108 270 44 360 77V134H0Z" fill="var(--dayInk)" opacity=".8"/>
        <path d="M0 112 Q63 80 162 108 C269 140 290 73 360 90V136H0Z" fill="var(--shade)" opacity=".69"/>
        <path d="M207 37q6 -2 11 4 3-7 11-8 M184 53q5 -3 9 3 3-6 9-7" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
      </svg><span>${icon('days',21)}${tr("拾日")}</span><b id="sampleAccent">${tr(accents[trial][0])}</b>
    </div><div class="colorOptions">${choices}</div>`)
}
function tryAccent(key){
  if(!Object.hasOwn(accents,key))return
  trial=key;paintAccent(key)
  for(const b of $('sheet').querySelectorAll('[data-do=tryAccent]'))b.setAttribute('aria-pressed',String(b.dataset.value===key))
  $('sampleAccent').textContent=tr(accents[key][0])
  reveal($('sampleAccent'),0,5)
}
function reveal(node,x=0,y=0){
  if(reduce||!node?.animate)return
  node.animate([{opacity:.45,transform:`translate(${x}px,${y}px)`},{opacity:1,transform:'none'}],
    {duration:230,easing:'cubic-bezier(.2,.76,.22,1)'})
}
function sheetIn(type){
  if(dragSheet){dragSheet=null;$('sheet').style.transform=''}
  if(closing){closing.cancel();closing=null}
  if(sheet&&type!==sheet)reveal($('sheet'),15,0)
}
function sheetOut(force,offset){
  const overlay=$('overlay'), panel=$('sheet')
  function hide(){
    overlay.hidden=true;panel.innerHTML='';closing=null
  }
  if(force||!sheet||reduce||!overlay.animate){
    closing?.cancel()
    hide()
    return
  }
  closing=overlay.animate([{opacity:1},{opacity:0}],{duration:155,easing:'ease-out'})
  const animation=closing
  animation.onfinish=()=>{if(closing===animation)hide()}
  panel.animate([{transform:'translateY('+offset+'px)'},{transform:'translateY('+(offset+48)+'px)'}],{duration:155,easing:'ease-in'})
}

// Only the title handle owns this gesture. Lists, input fields and photo crops scroll normally.
let dragSheet
document.addEventListener('pointerdown',ev=>{
  if(!sheet||choice||widgetId||closing||!ev.isPrimary||ev.target.closest('button,input,select,textarea'))return
  const el=ev.target.closest('#sheet .sheetTop')
  if(!el)return
  el.setPointerCapture(ev.pointerId)
  dragSheet={id:ev.pointerId,start:ev.clientY,type:sheet}
})
document.addEventListener('pointermove',ev=>{
  if(ev.pointerId!==dragSheet?.id||reduce||sheet!==dragSheet.type)return
  $('sheet').style.transform='translateY('+Math.max(0,ev.clientY-dragSheet.start)*.72+'px)'
})
function releaseSheet(ev){
  if(ev.pointerId!==dragSheet?.id)return
  const delta=ev.clientY-dragSheet.start, panel=$('sheet'), type=dragSheet.type
  dragSheet=null
  panel.style.transform=''
  if(type!==sheet)return
  if(ev.type==='pointerup'&&delta>78&&dismiss(false,reduce?0:delta*.72))return
  if(!reduce&&delta>0)panel.animate?.([{transform:'translateY('+delta*.72+'px)'},{transform:'none'}],
    {duration:220,easing:'cubic-bezier(.2,.8,.25,1)'})
}
document.addEventListener('pointerup',releaseSheet)
document.addEventListener('pointercancel',releaseSheet)
