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
  if(closing||!ev.isPrimary||ev.target.closest('button,input,textarea'))return
  const picker=$('picker').open
  if(picker&&activeMenu?.busy)return
  if(!picker&&(!sheet||choice||widgetId))return
  const el=ev.target.closest(picker?'#picker .sheetTop':'#sheet .sheetTop')
  if(!el)return
  el.setPointerCapture(ev.pointerId)
  dragSheet={id:ev.pointerId,start:ev.clientY,type:sheet,panel:$(picker?'picker':'sheet')}
})
document.addEventListener('pointermove',ev=>{
  if(ev.pointerId!==dragSheet?.id||reduce||sheet!==dragSheet.type)return
  dragSheet.panel.style.transform='translateY('+Math.max(0,ev.clientY-dragSheet.start)*.72+'px)'
})
function releaseSheet(ev){
  if(ev.pointerId!==dragSheet?.id)return
  const delta=ev.clientY-dragSheet.start, {panel,type}=dragSheet
  dragSheet=null
  panel.style.transform=''
  if(type!==sheet)return
  if(ev.type==='pointerup'&&delta>78){
    if(panel===$('picker')){closeMenu();return}
    if(dismiss(false,reduce?0:delta*.72))return
  }
  if(!reduce&&delta>0)panel.animate?.([{transform:'translateY('+delta*.72+'px)'},{transform:'none'}],
    {duration:220,easing:'cubic-bezier(.2,.8,.25,1)'})
}
document.addEventListener('pointerup',releaseSheet)
document.addEventListener('pointercancel',releaseSheet)

// Keep the edit form mounted underneath a modal picker. Only a confirmed choice changes it.
const menuFields=new Map()
const menuPairs=obj=>Object.entries(obj).map(([key,label])=>[key,tr(label)])
let activeMenu
function menuField(id,title,items,value,placeholder=''){
  value=String(value)
  const label=items.find(([key])=>String(key)===value)?.[1]??placeholder
  menuFields.set(id,{id,title,items,value})
  return `<button type="button" class="menuField" id="${id}" value="${esc(value)}" data-do="menu" data-value="${id}" aria-haspopup="dialog" aria-label="${esc(title+' · '+label)}"><span>${esc(label)}</span>${icon('down',15)}</button>`
}
function menuHeader(title,action=''){
  return `<div class="sheetTop">${tool('close',tr("关闭"),'menuClose')}<h2 id="menuTitle">${esc(title)}</h2>${action}</div>`
}
function openMenu(id){
  const panel=$('picker')
  activeMenu=menuFields.get(id)
  const {items,value,title}=activeMenu
  const summary=id==='currencySummary'
  const grid=['ly','lm','ld'].includes(id)
  const currencyNames=(summary||id==='billCurrency')&&Intl.DisplayNames?new Intl.DisplayNames(data.language||'zh-CN',{type:'currency'}):null
  const rows=items.map(([key,label,amount],i)=>{
    const selected=String(key)===value
    const name=key&&currencyNames?currencyNames.of(key):''
    const symbol=summary&&key?new Intl.NumberFormat(data.language||'zh-CN',{
      style:'currency',currency:key,currencyDisplay:'narrowSymbol'
    }).formatToParts(0).find(p=>p.type==='currency')?.value:''
    const badge=summary?`<i aria-hidden="true">${key&&symbol?.length<=2?esc(symbol):icon('membership',20)}</i>`:''
    return `<button type="button" data-do="menuPick" data-value="${i}" aria-pressed="${selected}">
      ${badge}<span>${esc(label)}${name&&name!==label?'<small>'+esc(name)+'</small>':''}</span>
      ${amount?'<b>'+esc(amount)+'</b>':''}${selected?'<em>'+icon('ok',15)+'</em>':''}</button>`
  }).join('')
  panel.innerHTML=`<div class="menuBody">${menuHeader(title)}
    ${summary?'<p>'+tr("未来 30 天预计续费")+'</p>':''}
    <div class="menuList${summary?' menuTotals':grid?' menuGrid':''}">${rows}</div></div>`
  panel.showModal()
  const current=panel.querySelector('[aria-pressed=true]')
  current?.focus({preventScroll:true})
  current?.scrollIntoView({block:'center'})
}
function closeMenu(accept=false){
  if(activeMenu?.busy)return
  const reply=activeMenu?.reply
  if(dragSheet?.panel===$('picker')){dragSheet=null;$('picker').style.transform=''}
  $('picker').close()
  $('picker').innerHTML=''
  activeMenu=null
  reply?.(accept)
}
function pickMenu(index){
  const {id,items,title,value}=activeMenu
  const [key,label]=items[index]
  if(id==='group'&&key===''){
    const hint=esc(tr("新分类名称（最多 12 个字）"))
    $('picker').innerHTML=`<div class="menuBody">${menuHeader(tr("新建分类"),btn('menuSave',tr("保存"),'save'))}
      <input id="customGroup" maxlength="12" placeholder="${hint}" aria-label="${hint}" autocomplete="off"></div>`
    $('customGroup').focus()
    return
  }
  closeMenu()
  if(String(key)===value&&id!=='widgetTemplate')return
  const field=$(id)
  if(!field)return
  field.value=String(key)
  // Most fields are immediately rendered again, except these persistent inputs.
  if(id==='billCurrency'||id==='sign'||id==='widgetTemplate'){
    field.querySelector('span').textContent=label
    field.ariaLabel=title+' · '+label
    menuFields.get(id).value=field.value
  }
  changeField(field)
}
function saveGroup(){
  const value=$('customGroup').value.trim()
  if(!value){$('customGroup').focus();return}
  closeMenu()
  changeField({id:'group',value})
}

// Confirmations share the modal focus trap and dismissal gestures with the pickers.
// Consume the reply only after closing, since the action may open another panel.
function ask(title,message,action,callback,danger=false){
  messagePanel({title,message,action,cancel:tr('取消'),danger},ok=>{if(ok)callback()})
}
function updateDialog(info){
  if(!info){
    if(activeMenu?.update){
      activeMenu=null
      closeMenu()
    }
    return
  }
  messagePanel(info,ok=>host.replyUpdate(info.id,ok))
}
function messagePanel({id,title,message,action,cancel,danger},reply){
  const panel=$('picker')
  activeMenu={reply,busy:!action,update:!!id}
  const symbol=action?icon(id?'download':danger?'info':'ok',25):'<span class="progressRing"></span>'
  const buttons=(cancel?btn('menuClose',esc(cancel),'dialogCancel'):'')+
    (action?btn('dialogAccept',esc(action),'primary'):'')
  panel.innerHTML=`<div class="menuBody messagePanel${danger?' caution':''}">
    <div class="sheetTop"><i>${symbol}</i><h2 id="menuTitle">${esc(title)}</h2></div>
    <p role="status">${esc(message)}</p>
    ${buttons?'<div class="dialogButtons">'+buttons+'</div>':''}</div>`
  if(!panel.open)panel.showModal()
  else panel.querySelector('button')?.focus()
}
