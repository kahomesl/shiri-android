'use strict'

// Calendar and picker share the same Monday-first grid and UTC date arithmetic.
const monthDays=ym=>new Date(Date.UTC(+ym.slice(0,4),+ym.slice(5),0)).getUTCDate()
const monthText=ym=>english()?monthName(ym+'-01','long')+' '+ym.slice(0,4):ym.slice(0,4)+'年'+Number(ym.slice(5))+'月'
function dayGrid(ym,picked,marks){
  const leading=(new Date(ym+'-01').getUTCDay()+6)%7
  const count=monthDays(ym)
  let html=Array.from(english()?['M','T','W','T','F','S','S']:'一二三四五六日',k=>'<span>'+k+'</span>').join('')
  if(marks)html+='<span></span>'.repeat(leading)
  // Six weeks in the bottom sheet keep the month arrows stationary.
  const offset=leading||(!marks&&count===28?7:0)
  for(let i=marks?1:1-offset;i<=(marks?count:42-offset);i++){
    if(i<1||i>count){
      const nearby=D.add(ym+'-01',i-1)
      html+=D.valid(nearby)?btn('dateDay',Number(nearby.slice(8)),'nearby',dayline(nearby),nearby):'<span></span>'
      continue
    }
    const iso=ym+'-'+pad(i), lunar=D.lunar(iso)
    const label=english()?lunarLabel(lunar):lunarLabel(lunar).split('月')[lunar.day===1?0:1]+(lunar.day===1?'月':'')
    html+=btn(marks?'selectDate':'dateDay',i+'<small>'+label+'</small>',
      [iso===today?'isToday':'',iso===picked?'picked':'',marks?.has(iso)?'marked':''].join(' '),dayline(iso),iso)
  }
  return html
}

const dateTitle=id=>tr(({start:'起始日期',end:'结束日期',time:'提醒时间',month:'选择月份'})[id]||
  (draft?.subscription?'续费日期':'选择日期'))
const dateText=(id,value)=>id==='time'?value:id==='month'?monthText(value):pretty(value)
function dateInput(id,value){
  const label=dateText(id,value)
  return `<button type="button" class="${id==='month'?'monthField':'menuField dateField'}" id="${id}" value="${value}" data-do="dateOpen" data-value="${id}" aria-haspopup="dialog" aria-label="${esc(dateTitle(id)+' · '+label)}"><span>${label}</span>${icon('down',15)}</button>`
}
function openDate(id){
  const initial=$(id).value
  if(id==='time'){
    activeMenu={id,initial}
    showClock(initial)
    return
  }
  const date=id==='month'?initial+'-01':initial
  activeMenu={id,initial,date,day:+date.slice(8),view:id==='month'?'month':'day'}
  drawDate()
}
function drawDate(){
  const {id,view,date}=activeMenu
  const ym=date.slice(0,7), year=+date.slice(0,4)
  const byDay=view==='day', byYear=view==='year'
  const jump=btn('dateView',(byDay?monthText(ym):byYear?tr('选择年份'):year+(english()?'':'年'))+icon('down',16),
    'monthJump','',byDay?'month':byYear?'month':'year')
  const controls=byYear?'':`<div class="dateArrows">${[-1,1].map(step=>{
    const bound=(byDay?ym:String(year))===(step<0?(byDay?'1901-01':'1901'):(byDay?'2099-12':'2099'))
    const label=byDay?(step<0?'上个月':'下个月'):(step<0?'上一年':'下一年')
    return `<button type="button" data-do="dateMove" data-value="${step}" aria-label="${tr(label)}" ${bound?'disabled':''}>${icon(step<0?'left':'right',19)}</button>`
  }).join('')}</div>`
  let grid=''
  if(byDay)grid=dayGrid(ym,date)
  else for(let i=0;i<(byYear?199:12);i++){
    const key=byYear?String(1901+i):year+'-'+pad(i+1)
    const caption=byYear?key:english()?monthName(key+'-01'):i+1+'月'
    grid+=btn(byYear?'dateYear':'dateMonth',caption,date.startsWith(key)?'picked':'','',key)
  }
  const title=menuHeader(dateTitle(id),btn('dateDone',tr("完成"),'save'))
  const value=id==='month'?monthText(ym):dayline(date)
  const body=`<div class="dateNav">${jump}${controls}</div>
    <div class="dateGrid ${byDay?'grid':byYear?'yearGrid':'monthGrid'}">${grid}</div>
    <div class="dateFoot">${icon('calendar',18)}<b aria-live="polite">${value}</b>${btn('dateToday',tr(id==='month'?'本月':'今天'),'link')}</div>`
  const panel=$('picker')
  if(!panel.open){
    panel.innerHTML=`<div class="menuBody datePanel">${title}<div id="dateBody">${body}</div></div>`
    panel.showModal()
  }else $('dateBody').innerHTML=body
  if(byYear)panel.querySelector('.picked')?.scrollIntoView({block:'center'})
}
function moveDate(act,key){
  const m=activeMenu,year=m.date.slice(0,4),mm=m.date.slice(5,7)
  let ym=m.date.slice(0,7)
  switch(act){
    case 'dateView':m.view=key;break
    case 'dateMove':
      ym=new Date(Date.UTC(+year,+mm-1+Number(key)*(m.view==='day'?1:12),1)).toISOString().slice(0,7)
      break
    case 'dateYear':ym=key+'-'+mm;m.view='month';break
    case 'dateMonth':ym=key;if(m.id!=='month')m.view='day';break
    case 'dateToday':case 'dateDay':
      if(act==='dateToday'){key=today;m.view=m.id==='month'?'month':'day'}
      ym=key.slice(0,7);m.day=+key.slice(8);break
  }
  if(!D.valid(ym+'-01'))return
  m.date=ym+'-'+pad(Math.min(monthDays(ym),m.day))
  drawDate()
}

// Scroll snapping keeps the item beneath the central highlight selected.
// Read the live scroll position on Done, including taps during a fling.
function showClock(time){
  const parts=time.split(':')
  const wheels=['小时','分钟'].map((label,i)=>{
    const n=i?60:24
    const rows=Array.from({length:n*3},(_,k)=>`<div data-do="wheelPick" data-value="${k%n}" aria-hidden="true">${pad(k%n)}</div>`).join('')
    return `<div class="clockWheel" id="wheel${i}" role="spinbutton" tabindex="0" aria-label="${tr(label)}" aria-valuemin="0" aria-valuemax="${n-1}" aria-valuenow="${+parts[i]}">${rows}</div>`
  })
  const panel=$('picker')
  panel.innerHTML=`<div class="menuBody">${menuHeader(tr("提醒时间"),btn('dateDone',tr("完成"),'save'))}
    <div class="clockUnits" aria-hidden="true"><span>${tr("小时")}</span><span>${tr("分钟")}</span></div>
    <div class="clockFace">${wheels[0]}<b aria-hidden="true">:</b>${wheels[1]}</div></div>`
  panel.showModal()
  parts.forEach((value,i)=>{
    const el=$('wheel'+i)
    el.count=i?60:24
    el.onscroll=()=>markWheel(el)
    // Recenter on an identical copy after scrolling, so 00 and 59 are adjacent.
    el.onscrollend=()=>{
      if(!el.isConnected||!el.firstElementChild.offsetHeight)return
      if(el.current<el.count||el.current>=el.count*2)setWheel(el,wheelValue(el))
    }
    setWheel(el,+value)
  })
}
function wheelIndex(el){
  return Math.max(0,Math.min(el.children.length-1,Math.round(el.scrollTop/el.firstElementChild.offsetHeight)))
}
const wheelValue=el=>wheelIndex(el)%el.count
function markWheel(el){
  if(!el.firstElementChild.offsetHeight)return
  const value=wheelIndex(el)
  if(el.current===value)return
  el.children[el.current]?.classList.remove('chosen')
  el.children[value].classList.add('chosen')
  el.current=value
  el.setAttribute('aria-valuenow',value%el.count)
}
function setWheel(el,value){
  el.scrollTop=(value+el.count)*el.firstElementChild.offsetHeight
  markWheel(el)
}
function wheelKey(e){
  const el=e.target,n=wheelValue(el)
  const value={ArrowUp:n+1,ArrowDown:n-1,PageUp:n+5,PageDown:n-5,Home:0,End:el.count-1}[e.key]
  if(typeof value==='number'){e.preventDefault();setWheel(el,value)}
}
function finishDate(){
  const {id,date,initial}=activeMenu
  const value=id==='time'?[0,1].map(i=>pad(wheelValue($('wheel'+i)))).join(':'):id==='month'?date.slice(0,7):date
  closeMenu()
  const field=$(id)
  if(!field||value===initial)return
  field.value=value
  if(id==='start'||id==='end'){
    field.querySelector('span').textContent=pretty(value)
    field.ariaLabel=dateTitle(id)+' · '+pretty(value)
  }
  changeField(field)
}
