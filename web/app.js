'use strict'
const D=Dates, $=id=>document.getElementById(id), host=window.Native
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const pad=n=>String(n).padStart(2,'0')
const english=()=>data.language==='en'
const monthName=(s,format='short')=>new Date(s+'T12:00:00Z').toLocaleString('en-US',{month:format,timeZone:'UTC'})
const lunarText=s=>data.language==='zh-TW'?s.replace(/闰/g,'閏').replace(/腊/g,'臘'):s
const ruleName=id=>english()?D.ruleTextEn[id]:data.language==='zh-TW'?
  (D.allFestivals.find(e=>e.rule===id&&e.festivalSet!=='cn')?.titleTw||tr(D.ruleText[id])):D.ruleText[id]
const lunarLabel=l=>english()?(l.month<0?'Leap ':'')+Math.abs(l.month)+'/'+l.day:lunarText(l.text)
const weekday=s=>english()?['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][new Date(s).getUTCDay()]:'星期'+'日一二三四五六'[new Date(s).getUTCDay()]
const md=s=>english()?monthName(s)+' '+Number(s.slice(8)):Number(s.slice(5,7))+'月'+Number(s.slice(8))+'日'
const pretty=s=>english()?md(s)+', '+s.slice(0,4):s.slice(0,4)+'年'+md(s)
const dayline=s=>pretty(s)+' · '+weekday(s)
const names={none:'不重复',week:'每周',month:'每月',year:'每年'}
const leads=[-1,0,1,2,3,7,14,30]
const reminderDays=e=>e.lead<0?[]:[e.lead,...(e.extraLeads||[])]
const dayUnit=n=>english()?(Math.abs(n)===1?'day':'days'):'天'
const before=n=>english()?(n<0?'None':n===0?'On the day':n+' '+dayUnit(n)+' before'):n<0?tr('不提醒'):n===0?tr('当天'):'提前 '+n+' 天'
const groups={生活:'leaf',生日:'cake',纪念日:'heart',工作:'work',旅行:'plane',学习:'book',节日:'lantern',订阅:'wallet'}
const themes={auto:'跟随系统',light:'浅色',dark:'深色'}
const rank={near:'按日期远近',new:'按添加顺序',name:'按名称排序'}
const mm=matchMedia('(prefers-color-scheme:dark)')
const uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),n=>n.toString(16).padStart(2,'0')).join('')
const defaults={version:1,language:'zh-CN',festivalSet:'cn',events:[],theme:'auto',holidays:true,order:'near'}
let data=defaults, readError=false
try {
  const raw=host?host.load():localStorage.getItem('shiri')
  if(raw){ const parsed=JSON.parse(raw); validate(parsed); data=parsed }
} catch { readError=true }
let today=D.today(), section='days', tab='all', group='', query='', searching=false
let month=today.slice(0,7), selected='', sheet='', current='', viewedDate, draft, dirty=false, timer
const blank=()=>({id:uid(),title:'',date:today,lunar:false,repeat:'none',lead:-1,time:'09:00',group:'生活',motif:'day',scene:'sea',note:'',pinned:false,archived:false})
function localizedHolidays(list=english()?D.festivalsFor(data.festivalSet||'cn'):D.festivals){
  return list.map(e=>({...blank(),...e,group:'节日',festival:true,
    title:english()?e.titleEn:data.language==='zh-TW'?e.titleTw:e.title}))
}
let holidays=localizedHolidays()
// Christmas is included in both the original and Western calendars.
const holidayOrigin=id=>id==='festival107'?'festival23':id
const customized=h=>data.events.some(e=>holidayOrigin(e.origin)===holidayOrigin(h.id))
function active(){
  const list=data.events.filter(e=>!e.archived)
  if(!data.holidays) return list
  return list.concat(holidays.filter(h=>!customized(h)))
}
function find(id){
  const event=data.events.find(e=>e.id===id)||holidays.find(e=>e.id===id)
  if(event||!id)return event
  // A hand-picked widget can outlive a change of holiday calendar.
  const other=D.allFestivals.find(f=>f.id===id)
  return other?localizedHolidays([other])[0]:undefined
}
const occurrence=e=>D.next(e,today)||e.date
const row=(e,date=occurrence(e))=>({e,date,n:D.diff(today,date)})
function validate(d){
  const check=value=>{if(!value) throw Error(tr("格式错误"))}
  check(d.version===1&&Array.isArray(d.events)&&typeof d.holidays==='boolean'&&
    Object.keys(themes).includes(d.theme)&&Object.keys(rank).includes(d.order))
  check(d.language===undefined||['zh-CN','zh-TW','en'].includes(d.language))
  check(d.festivalSet===undefined||['cn','western','orthodox','islamic'].includes(d.festivalSet))
  check(d.accent===undefined||typeof d.accent==='string'&&Object.hasOwn(accents,d.accent))
  check(d.reduceMotion===undefined||typeof d.reduceMotion==='boolean')
  if(d.historyStars!==undefined)check(validStars(d.historyStars))
  if(d.widgetTemplates!==undefined)check(validTemplates(d.widgetTemplates))
  const ids=new Set()
  for(const e of d.events){
    check(typeof e.id==='string'&&/^[a-f0-9]{24}$/.test(e.id)&&!ids.has(e.id))
    ids.add(e.id)
    check(e.alias===undefined||typeof e.alias==='string'&&e.alias.length<=16&&!/[\r\n]/.test(e.alias))
    for (const [s,len] of [[e.title,60],[e.group,12],[e.note,500]]) check(typeof s==='string'&&s.length<=len)
    const original=D.allFestivals.find(f=>f.id===e.origin)
    check(e.title.trim()&&e.group.trim()&&!e.festival&&(!e.origin||original)&&
      (e.rule===undefined||(original&&original.rule===e.rule&&e.repeat==='year'&&e.lunar===original.lunar))&&
      D.valid(e.date)&&['lunar','archived','pinned'].every(k=>typeof e[k]==='boolean')&&
      Object.keys(motifs).includes(e.motif)&&validCover(e)&&
      (e.subscription!==undefined?Billing.valid(e):Object.keys(names).includes(e.repeat))&&(!e.lunar||['none','year'].includes(e.repeat))&&
      leads.includes(e.lead)&&typeof e.time==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(e.time))
    if(e.extraLeads!==undefined)check(e.lead>=0&&Array.isArray(e.extraLeads)&&e.extraLeads.length<=6&&
      e.extraLeads.every((n,i)=>leads.includes(n)&&n>(i?e.extraLeads[i-1]:e.lead)))
    if(e.onceOn!==undefined)check(e.lead>0&&e.repeat!=='none'&&D.valid(e.onceOn)&&D.next(e,e.onceOn)===e.onceOn)
  }
}
function prepare(e){
  const clean={}
  for(const k of ['id','title','date','repeat','lunar','lead','time','group','note','pinned','archived','scene','motif','origin']) clean[k]=e[k]
  if(e.subscription){
    const {amount,currency,auto,url,index=0}=e.subscription
    clean.subscription={amount,currency,auto,url,index}
  }
  if(e.alias?.trim())clean.alias=e.alias.trim()
  if(e.followCover!==undefined)clean.followCover=e.followCover
  if(e.scene==='photo') clean.photo=e.photo
  if(e.extraLeads?.length) clean.extraLeads=e.extraLeads
  if(e.onceOn) clean.onceOn=e.onceOn
  if(e.rule&&e.repeat==='year') clean.rule=e.rule
  if((e.lunar||e.rule)&&e.repeat==='year') clean.lunarDates=D.between(e,e.date,'2099-12-31')
  return clean
}
function commit(values){
  if(readError) {toast(tr("原数据无法读取，已暂停写入"));return false}
  try {
    const next={...data,...values}
    validate(next)
    const raw=JSON.stringify(next)
    if(host){
      const appearanceOnly=Object.keys(values).every(k=>['historyStars','theme','accent','reduceMotion'].includes(k))
      const ok=appearanceOnly&&host.saveDisplay?host.saveDisplay(raw):host.save(raw)
      if(!ok)throw Error('storage')
    }
    else localStorage.setItem('shiri',raw)
    data=next
    return true
  } catch {toast(tr("未保存，请检查数据或可用空间"));return false}
}
function update(e){
  const list=data.events.slice(), index=list.findIndex(x=>x.id===e.id)
  if(index>=0) list[index]=e
  else list.unshift(e)
  return commit({events:list})
}
function toast(msg){
  clearTimeout(timer);$('toast').textContent=msg;$('toast').classList.add('show')
  timer=setTimeout(()=>$('toast').classList.remove('show'),2600)
}
function appearance(){
  document.documentElement.lang=data.language||'zh-CN'
  document.title=tr("拾日")
  const dark=data.theme==='dark'||(data.theme==='auto'&&(host?host.isDark():mm.matches))
  document.documentElement.classList.toggle('dark',dark)
  syncMotion();paintAccent(sheet==='colors'&&trial||accent())
  if(host)host.appearance(dark)
}
function btn(action,content,cls='',title='',value=''){
  return `<button type="button" class="${cls}" data-do="${action}" data-value="${esc(value)}"${title?' aria-label="'+esc(title)+'"':''}>${content}</button>`
}
const tool=(key,title,action=key,val='')=>btn(action,icon(key),'tool',title,val)
const subhead=(title,desc='',actions='')=>`<header><div><h1>${title}</h1>${desc?'<p>'+desc+'</p>':''}</div><div class="tools">${actions}</div></header>`
function show(type,html){
  sheetIn(type)
  sheet=type;$('sheet').innerHTML=html;$('sheet').scrollTop=0
  $('overlay').hidden=false;document.body.classList.add('modal')
}
function dismiss(force=false,offset=0){
  if($('picker').open){closeMenu();if(!force)return false}
  if(choice){closeChoices();if(!force)return false}
  if(dragSheet){dragSheet=null;$('sheet').style.transform=''}
  if(sheet==='restoreBackup')finishBackupImport()
  if(!force&&sheet==='edit'&&dirty){
    const editing=draft
    ask(tr("放弃还没保存的修改？"),draft.title.trim()||tr("未保存的修改会丢失。"),tr("放弃"),()=>{
      if(sheet==='edit'&&draft===editing){dirty=false;dismiss()}
    },true)
    return false
  }
  if(sheet==='colors'){trial='';paintAccent(accent())}
  if(sheet==='history'||sheet==='historyLoading'){clearTimeout(historyTimer);historyRequest=null;timeline=null}
  sheetOut(force,offset);sheet='';dirty=false
  document.body.classList.remove('modal');return true
}
function sheetTop(title,save=''){
  return `<div class="sheetTop">${tool('close',tr("关闭"))}<h2>${title}</h2>${save?btn(save,tr("保存"),'save'):'<span></span>'}</div>`
}
function go(name){
  const previous=section
  dismiss(true);section=name;searching=false;query='';group='';tab='all'
  if(section==='subscriptions'){billFilter='all';billScope=''}
  if(section==='calendar'){selected='';month=today.slice(0,7)}
  window.scrollTo(0,0);render()
  if(previous!==name){
    const order=['days','subscriptions','calendar','archive','settings']
    reveal($('page'),order.indexOf(name)>order.indexOf(previous)?16:-16)
  }
}
function render(){
  const links={days:tr("日子"),calendar:tr("日历"),plus:section==='subscriptions'?tr("添加订阅"):tr("添加日子"),archive:tr("归档"),settings:tr("设置")}
  $('nav').setAttribute?.('aria-label',english()?'Main navigation':data.language==='zh-TW'?'主導覽':'主导航')
  $('nav').innerHTML=Object.entries(links).map(([key,label])=>key==='plus'?btn('new',icon(key,29),'add',label):
    btn('go',icon(key,24)+label,(section==='subscriptions'?'days':section)===key?'here':'',label,key)).join('')
  if(section==='days'||section==='archive') home()
  if(section==='calendar') calendar()
  if(section==='settings') settings()
  if(section==='subscriptions')subscriptions()
}
// Past personal dates never become overdue. A manual bill stays due until confirmed.
const overdue=({e,n})=>n<0&&!e.archived&&!!e.subscription&&!e.subscription.auto
function dueRows(rows){
  return rows.filter(r=>!r.e.archived&&!r.e.festival&&(r.n===0||overdue(r))).sort((a,b)=>a.n-b.n)
}
function dueSummary(rows){
  if(!rows.length)return ''
  const late=rows.filter(overdue).length,now=rows.length-late
  const count=(label,n)=>n&&tr(label)+' '+n+tr(" 项")
  const line=[count("已逾期",late),count("今天",now)].filter(Boolean).join('　·　')
  const titles=rows.slice(0,3).map(r=>esc(r.e.title)).join(english()?', ':'、')+(rows.length>3?'…':'')
  return btn('due',`<i>${icon('bell',20)}</i><span><strong>${line}</strong><small>${titles}</small></span>${icon('right',16)}`,
    'dueSummary'+(late?' urgent':''))
}
function showDue(){
  const rows=dueRows(data.events.map(e=>row(e)))
  if(!rows.length){dismiss();return}
  const sectionFor=(title,items)=>items.length?`<h3 class="caption">${title} · ${items.length}</h3>`+list(items):''
  show('due',sheetTop(tr("到期提醒"))+sectionFor(tr("已逾期"),rows.filter(overdue))+
    sectionFor(tr("今天"),rows.filter(r=>r.n===0)))
}
function hero(r,detail=false){
  const late=overdue(r)
  const {e,n,date}=r
  const daySize=String(Math.abs(n)).length
  const title=esc(e.title)
  const content=`<img src="${coverSrc(e)}" alt=""><div class="heroBody" style="color:${textColor(e.scene)}">
    <div class="heroTitle">${e.pinned?icon('pin',17):''}<strong>${title}</strong><span>${late?tr("已逾期"):english()?'':n>0?tr('还有'):n<0?tr('已经'):''}</span></div>
    <div class="number" style="--scale:${daySize>4?0.64:daySize>3?0.8:1}">${n===0?`<b class="now">${tr("今天")}</b>`:'<b>'+Math.abs(n)+'</b><span>'+(english()?dayUnit(n)+(late?'':n<0?' ago':' left'):'天')+'</span>'}</div>
    <div class="heroDate">${dayline(date)}</div></div>`
  return detail?`<div class="hero ${e.scene}">${content}</div>`:btn('detail',content,'hero '+e.scene,tr("查看")+e.title,e.id)
}
function item(r){
  const {e,n,date}=r
  const late=overdue(r)
  const unit=english()?dayUnit(n)+(n<0&&!late?' ago':''):n<0&&!late?'天前':'天'
  const extra=e.subscription?icon('membership',15):e.pinned?icon('pin',14):e.lead>=0?icon('bell',14):e.repeat!=='none'&&!e.festival?icon('repeat',14):''
  return btn('detail',badge(e.motif)+`<span class="itemText"><strong>${esc(e.title)}</strong><small>${date.replace(/-/g,'.')} · ${weekday(date)} ${extra}</small></span>
  <span class="count ${late?'late':n<0?'past':n===0?'today':''}">${n===0?tr("今天"):`${late?'<span>'+tr("已逾期")+'</span>':''}<b>${Math.abs(n)}</b><span>${unit}</span>`}</span>`,'item','',section==='calendar'?e.id+'@'+date:e.id)
}
const list=rows=>`<div class="card list">${rows.map(item).join('')}</div>`
const empty=(title,desc,act='')=>`<div class="empty">${icon('days',38)}<h3>${title}</h3><p>${desc}</p>${act}</div>`
function home(){
  const arch=section==='archive'
  const actions=(!arch?tool('calc',tr("日期计算器")):'')+tool('search',tr("搜索"))
  $('page').innerHTML=(searching?`<header class="search"><label>${icon('search')}<input type="search" placeholder="${tr("搜索名称、备注或日期")}" id="q" value="${esc(query)}"></label>${btn('search',tr("取消"),'link')}</header>`:
    subhead(arch?tr("归档"):tr("拾日")+btn('go',icon('membership',16)+tr("订阅管理"),'subEntry',tr("订阅管理"),'subscriptions'),arch?tr("已归档的日子不再提醒"):english()?weekday(today)+', '+pretty(today):md(today)+' '+weekday(today)+`　${tr("农历")}`+lunarLabel(D.lunar(today)),actions))+'<div id="results"></div>'
  results()
}
// Selection and text filters share one set of date calculations until data or day changes.
let homeCache
function results(){
  const arch=section==='archive',key=query.trim().toLowerCase()
  if(!homeCache||homeCache.data!==data||homeCache.today!==today||homeCache.arch!==arch){
    const all=arch?data.events.filter(e=>e.archived):active()
    homeCache={data,today,arch,rows:all.map(e=>row(e))}
  }
  let rows=homeCache.rows.filter(({e,date,n})=>(!group||e.group===group)&&
    (tab==='all'||(tab==='soon'?n>=0:n<0))&&(!key||[e.title,e.group,e.note,e.date,date,pretty(date)].join(' ').toLowerCase().includes(key)))
  const compare=(a,b)=>data.order==='name'?a.e.title.localeCompare(b.e.title,data.language||'zh-CN'):data.order==='new'?0:
    overdue(a)!==overdue(b)?(overdue(a)?-1:1):
    (a.n<0)!==(b.n<0)?(a.n<0?1:-1):Math.abs(a.n)-Math.abs(b.n)
  rows.sort((a,b)=>Number(b.e.pinned)-Number(a.e.pinned)||Number(!!a.e.festival)-Number(!!b.e.festival)||compare(a,b))
  let html=''
  if(!searching&&!arch&&rows.length){
    if(tab==='all'&&!group)html+=dueSummary(dueRows(rows))
    const first=rows.shift()
    html+=hero(first)
  }
  if(!arch&&!searching){
    html+=`<div class="tabs"><div class="tabRail">${Object.entries({all:tr("全部"),soon:tr("即将到来"),past:tr("已过去")}).map(([k,v])=>btn('tab',v,k===tab?'selected':'','',k)).join('')}</div>
    ${btn('filter',icon('filter',21),'filter'+(group||data.order!=='near'?' active':''),tr("分类和排序"))}</div>`
    if(group)html+=btn('reset',esc(category(group))+icon('close',14),'chip active')
  }
  if(rows.length){
    const mine=rows.filter(r=>!r.e.festival),fest=rows.filter(r=>r.e.festival)
    if(mine.length)html+=list(mine)
    if(fest.length)html+=(!data.events.some(e=>!e.archived)&&!searching&&!group?'':`<h3 class="caption">${tr("节日")}</h3>`)+list(fest)
  } else if(!html.includes('heroBody')) {
    if(searching)html+=empty(tr("没有找到日子"),tr("换个关键词试试"))
    else if(arch)html+=empty(tr("还没有归档"),tr("在日子详情里，可以将它移到这里"))
    else if(group||tab!=='all') html+=empty(tr("这里还没有日子"),'',btn('reset',tr("查看全部"),'primary'))
    else html+=empty(tr("记下第一个日子"),tr("生日、旅行，或一个值得记住的瞬间"),btn('new',tr("添加日子"),'primary'))
  }
  $('results').innerHTML=html
}
function filter(){
  const tags=[...new Set(active().map(e=>e.group))]
  show('filter',sheetTop(tr("分类与排序"))+`<h3>${tr("分类")}</h3><div class="chips">${['',...tags].map(k=>btn('group',esc(category(k)||tr("全部")),'chip '+(k===group?'active':''),'',k)).join('')}</div>
  <h3>${tr("排序")}</h3>${Object.entries(rank).map(([k,s])=>btn('order',tr(s)+(data.order===k?icon('ok'):''),'line','',k)).join('')}`)
}
function openEvent(id,date){
  const e=find(id)
  if(!e||sheet==='edit'&&dirty)return
  current=id;viewedDate=date
  const r=row(e,date),rec=e.repeat!=='none'
  const line=(k,s)=>`<div class="info">${icon(k,18)}<span>${s}</span></div>`
  const action=(key,name,act=key)=>btn(act,icon(key,20)+name,'detailAct')
  const lunar=D.lunar(r.date)
  show('detail',sheetTop(e.subscription?tr("订阅详情"):tr("日子详情"))+hero(r,true)+(e.subscription?chargeDetails(e):'')+`<div class="details">`+
    (e.title.length>7?line('home',esc(e.title)):'')+
    line('tag',esc(category(e.group))+(e.subscription?'':english()?
      (e.rule?' · '+D.ruleTextEn[e.rule]:rec?' · '+tr(names[e.repeat])+(e.lunar?' (lunar)':''):''):(e.rule?` ${tr("· 每年")}`+ruleName(e.rule):rec?' · '+(e.lunar?tr("农历"):tr("公历"))+tr(names[e.repeat])+tr("重复"):'')))+
    line('calendar',(english()?'Lunar '+lunar.year+' / '+lunarLabel(lunar):tr("农历")+lunar.year+'年'+lunarLabel(lunar))+(e.date!==r.date&&!e.festival?`　${tr("始于")} `+pretty(e.date):''))+
    (e.lead>=0?line('bell',e.archived?tr("已暂停提醒"):reminderDays(e).map(before).join(' · ')+
      '\n'+reminderText(reminderPlan(e))+(host&&!host.notificationsEnabled()?tr("（通知未开启）"):'')):'')+
    (e.note?line('note',esc(e.note)):'')+`</div><div class="actRow">${e.festival?action('plus',tr("加入我的日子"),'adopt'):
     action('edit',tr("编辑"))+(!e.archived?action('pin',e.pinned?tr("取消置顶"):tr("置顶")):'')+action(e.archived?'restore':'archive',e.archived?tr("恢复"):tr("归档"),'move')}
    ${action('image',tr("存图"))}${!e.festival?action('trash',tr("删除")):''}</div>`+
    (e.subscription?btn('detach',tr("转为普通倒数日"),'convert link'):!e.festival&&!e.lunar&&!e.rule&&!e.archived?
      btn('convert',icon('membership',17)+tr("转为订阅"),'convert link','',e.id):''))
}

function lunarInputs(){
  const {year,month,day}=D.lunar(draft.date)
  const months=D.months(year)
  return '<div class="lunar">'+
    menuField('ly',tr("农历年份"),Array.from({length:200},(_,i)=>[1900+i,(1900+i)+(english()?'':'年')]),year)+
    menuField('lm',tr("农历月份"),months.map(m=>[m.month,english()?(m.month<0?'Leap ':'')+Math.abs(m.month):lunarText(m.name)]),month)+
    menuField('ld',tr("农历日期"),Array.from({length:months.find(m=>m.month===month).days},(_,i)=>[i+1,english()?i+1:LunarUtil.DAY[i+1]]),day)+'</div>'
}
function dateFields(){
  if(draft.subscription){
    $('dateFields').innerHTML=subscriptionDates()
    notifyFields();return
  }
  const s=draft.date
  $('dateFields').innerHTML=`<div class="line"><span>${tr("日期")}</span><div class="segments">${[false,true].map(l=>btn('lunar',l?tr("农历"):tr("公历"),l===draft.lunar?'active':'','',l?'1':'0')).join('')}</div>
  ${draft.lunar?'':dateInput('date',s)}</div>
  ${draft.lunar?lunarInputs():''}
  <div class="hint">${draft.lunar?`${tr("公历")} `+dayline(s):weekday(s)+` ${tr("· 农历")}`+(english()?' ':'')+lunarLabel(D.lunar(s))}</div>
  <label class="line">${tr("重复")}${menuField('repeat',tr("重复"),menuPairs(draft.lunar?{none:names.none,year:names.year}:names),draft.repeat)}</label>
  ${draft.rule?`<div class="hint">${tr("每年按")}`+ruleName(draft.rule)+`${tr("计算。修改日期或重复周期后改用普通日期。")}</div>`:''}`
  notifyFields()
}

// Match DayEvent.upcoming in local time. Compare reminder dates, not only the
// nearest occurrence (a weekly alert can be scheduled more than a week ahead).
function reminderPlan(e,day=D.today(),now=Date.now()){
  const target=D.next(e,day)
  const at=d=>new Date(d+'T'+e.time).getTime()
  let next=Infinity,covered=false
  for(const lead of reminderDays(e)){
    let date=D.next(e,D.add(day,lead))
    if(!date)continue
    let alarm=at(D.add(date,-lead))
    if(alarm<=now&&e.repeat!=='none'&&(!e.subscription||e.subscription.auto)){
      date=D.next(e,D.add(date,1))
      if(!date)continue
      alarm=at(D.add(date,-lead))
    }
    if(alarm>now){
      if(date===target)covered=true
      next=Math.min(next,alarm)
    }
  }
  const missed=e.lead>0&&e.repeat!=='none'&&!!target&&!covered&&at(target)>now
  const once=missed&&e.onceOn===target
  if(once)next=Math.min(next,at(target))
  return {target,missed,once,next}
}
function reminderText(plan){
  if(!Number.isFinite(plan.next))return tr("没有待发送的提醒")
  const t=new Date(plan.next)
  const date=t.getFullYear()+'-'+pad(t.getMonth()+1)+'-'+pad(t.getDate())
  return tr("下次提醒")+' · '+pretty(date)+' '+pad(t.getHours())+':'+pad(t.getMinutes())
}
let showLeads,skipOnce
function setReminderDays(days){
  const values=days.sort((a,b)=>a-b)
  draft.lead=values[0]??-1
  if(values.length>1)draft.extraLeads=values.slice(1)
  else delete draft.extraLeads
  skipOnce=''
  delete draft.onceOn
}
function notifyFields(){
  const days=reminderDays(draft)
  const plan=days.length&&draft.time&&!draft.archived?reminderPlan(draft):null
  const label=showLeads?tr("提前天数 · 可多选"):days.length?days.map(before).join(' · '):tr("不提醒")
  const chips=leads.map(n=>{
    const on=n<0?!days.length:days.includes(n)
    const text=n>0?n+' '+dayUnit(n):before(n)
    return `<button type="button" class="chip${on?' active':''}" data-do="lead" data-value="${n}" aria-label="${before(n)}" aria-pressed="${on}">${text}</button>`
  }).join('')
  const missed=plan?.missed?`<div id="missedAlert"><p>${md(plan.target)} · ${tr("本次提前提醒时间已过")}</p>
    <div class="segments">${btn('extraAlert',tr("仅本次当天提醒"),plan.once?'active':'','','once')}${btn('extraAlert',tr("跳过本次"),skipOnce===plan.target?'active':'','','skip')}</div></div>`:''
  $('notify').innerHTML=`<button type="button" class="line" data-do="showLeads" aria-expanded="${showLeads}">${tr("提醒")}<small>${label}</small>${icon('right',16)}</button>`+
    (showLeads?`<div class="leadGrid">${chips}</div>`:'')+
    (days.length?`<label class="line">${tr("提醒时间")}${dateInput('time',draft.time)}</label>`:'')+
    missed+(plan?`<p class="nextAlert" aria-live="polite">${reminderText(plan)}</p>`:'')
}
function category(value){
  return Object.hasOwn(groups,value)?tr(value):value
}
function tagFields(){
  const tags=[...new Set([...Object.keys(groups),...data.events.map(e=>e.group),draft.group])]
  const items=tags.map(k=>[k,category(k)])
  items.push(['',tr("＋ 自定义分类")])
  $('tags').innerHTML=`<label class="line">${tr("分类")}${menuField('group',tr("分类"),items,draft.group)}</label>`
}
let suggestedName=false
function editor(e,adopt=false){
  suggestedName=false
  draft=e?{...e}:blank()
  if(e?.subscription){
    draft.subscription={...e.subscription}
    manualIndex=e.subscription.auto?D.cycleIndex(e,today):e.subscription.index
  }
  if(!e&&section==='calendar') draft.date=selected||(month===today.slice(0,7)?today:month+'-01')
  if(!e&&group){draft.group=group;if(Object.hasOwn(groups,group))draft.motif=groups[group]}
  if(adopt) draft={...draft,id:uid(),date:viewedDate||occurrence(e),origin:e.id,festival:false}
  dirty=false;pickedIcon=!!e
  showLeads=draft.lead>=0;skipOnce=''
  // An existing reminder may already have been delivered. Editing a title
  // should not require opting out of a second reminder.
  if(showLeads&&!draft.onceOn&&data.events.some(item=>item.id===draft.id&&!!item.subscription===!!draft.subscription)){
    const plan=reminderPlan(draft)
    if(plan.missed)skipOnce=plan.target
  }
  const title=draft.subscription?(draft.subscription.amount?tr("编辑订阅"):tr("添加订阅")):e&&!adopt?tr("编辑日子"):tr("添加日子")
  show('edit',sheetTop(title,'save')+`
    <div class="formBox">
      <div class="titleInput">${btn('motifs',badge(draft.motif),'iconField',tr("选择图标"))}<input type="text" id="title" maxlength="60" placeholder="${draft.subscription?tr("订阅名称"):tr("给这个日子起个名字")}" value="${esc(draft.title)}" aria-label="${tr("日子名称")}"></div>
      ${draft.subscription?btn('motifs',tr("选择服务图标")+icon('right',14),'link iconLink'):''}
      ${draft.subscription?'<div id="coverField"></div>':''}
      <div id="dateFields"></div>
    </div>
    ${draft.subscription?subscriptionFields(draft):''}
    <div class="formBox"><div id="notify"></div><div id="tags"></div>
      <label class="line">${tr("置顶显示")}<input id="pinned" type="checkbox" ${draft.pinned?'checked':''}></label>
    </div>
    <div class="formBox">${draft.subscription?'':'<div id="coverField"></div>'}
      <label class="line aliasField">${tr("桌面简称")}<input id="alias" type="text" maxlength="16" placeholder="${tr("选填，默认显示全名")}" value="${esc(draft.alias||'')}"></label>
      <textarea placeholder="${tr("添加备注")}" aria-label="${tr("备注")}" id="note" maxlength="500" rows="2">${esc(draft.note)}</textarea>
    </div>`)
  dateFields();tagFields();coverField()
}
function editInput(t){
  dirty=true
  switch(t.id){
    case 'billAmount':case 'billCurrency':case 'billAuto':case 'billURL':chargeInput(t);break
    case 'alias':draft.alias=t.value;break
    case 'title':suggestedName=false;draft.title=t.value;break
    case 'note':draft.note=t.value;break
    case 'time':draft.time=t.value;skipOnce='';notifyFields();break
    case 'repeat':
      if(draft.repeat!==t.value){
        if(draft.subscription){
          draft.date=billDate(draft)
          manualIndex=draft.subscription.index=0
          delete draft.onceOn
        }
        draft.repeat=t.value;delete draft.rule;skipOnce='';dateFields()}
      break
    case 'date':
      if(!D.valid(t.value)){toast(tr("请选择 1901 至 2099 年内的日期"));dateFields();return}
      if(draft.subscription){
        if(t.value===billDate(draft))return
        manualIndex=draft.subscription.index=0;delete draft.onceOn
      }
      if(draft.date!==t.value){delete draft.rule;skipOnce=''}
      draft.date=t.value;dateFields();break
    case 'ly':case 'lm':case 'ld':{
      const y=+$('ly').value, m=+$('lm').value,d=+$('ld').value
      const months=D.months(y)
      const mon=months.find(x=>x.month===m)||months.find(x=>x.month===Math.abs(m))
      const s=D.solar(y,mon.month,Math.min(mon.days,d))
      if(draft.date!==s){delete draft.rule;skipOnce=''}
      if(D.valid(s))draft.date=s
      else{draft.date=s<'1901'?'1901-01-01':'2099-12-31';toast(tr("已调整到可用日期范围"))}
      dateFields();break
    }
    case 'group':{
      const name=t.value
      if(name&&name.length<=12){
        draft.group=name
        if(!pickedIcon&&Object.hasOwn(groups,name))setMotif(groups[name])
      }else if(name)toast(tr("分类名最多 12 个字"))
      tagFields();break
    }
    case 'pinned': draft.pinned=t.checked;break
  }
}
function setMotif(key){
  if(draft.subscription&&linkedScene(key)&&(suggestedName||!$('title').value.trim())){
    suggestedName=true
    $('title').value=draft.title=tr(motifs[key][4]||motifs[key][0])
  }
  matchIconCover(key)
  draft.motif=key;dirty=true
  coverField()
  document.querySelector('[data-do="motifs"]').innerHTML=badge(key)
  closeChoices()
}
function save(){
  const title=$('title').value.trim(),note=$('note').value.trim()
  if(!title){toast(tr("请先填上日子名称"));$('title').focus();return}
  if(draft.subscription&&!readCharge())return
  if(draft.lead>=0&&!draft.time){toast(tr("请选择提醒时间"));return}
  if(!draft.time)draft.time='09:00'
  const plan=reminderPlan(draft)
  const notify=!draft.archived&&draft.lead>=0
  if(notify&&plan.missed&&!plan.once&&skipOnce!==plan.target){
    notifyFields();$('missedAlert').scrollIntoView({block:'center'})
    toast(tr("请选择本次提醒方式"));return
  }
  const record=prepare({...draft,title,note})
  if(!plan.once)delete record.onceOn
  if(notify&&draft.repeat==='none'&&!Number.isFinite(plan.next)){
    const editing=draft
    ask(tr("提醒时间已过"),tr("这次提醒时间已经过去。关闭提醒并保存日子？"),tr("关闭提醒并保存"),()=>{
      if(sheet!=='edit'||draft!==editing)return
      record.lead=-1;delete record.extraLeads
      saveRecord(record,plan)
    })
    return
  }
  saveRecord(record,plan)
}
function saveRecord(record,plan){
  if(record.scene==='photo'&&host&&record.photo.startsWith('data:')){
    record.photo=host.storePhoto(record.photo.split(',')[1])
    if(!record.photo){toast(tr("保存照片失败，请检查手机剩余空间"));return}
  }
  if(!update(record))return
  draft=record
  if(record.subscription)billCurrency=record.subscription.currency
  if(draft.archived)go('archive')
  else if(section==='calendar'){
    selected=occurrence(draft);month=selected.slice(0,7);dismiss(true);render()
  } else go(section==='subscriptions'&&draft.subscription?'subscriptions':'days')
  toast(draft.lead>=0&&!draft.archived?reminderText(plan):tr("已保存"))
  if(!draft.archived&&draft.lead>=0&&host&&!host.notificationsEnabled())host.requestNotifications()
}
let monthCache
function calendar(){
  if(!historySource())loadHistory()
  const start=month+'-01', end=month+'-'+monthDays(month)
  if(!monthCache||monthCache.month!==month||monthCache.data!==data||monthCache.today!==today){
    const rows=active().flatMap(e=>D.between(e,start,end).map(d=>row(e,d))).sort((a,b)=>a.date.localeCompare(b.date))
    monthCache={month,data,today,rows}
  }
  const {rows}=monthCache
  const dates=new Set(rows.map(r=>r.date))
  const shown=selected?rows.filter(r=>r.date===selected):rows
  $('page').innerHTML=subhead(tr("日历"),'',btn('today',tr("今天"),'link')+tool('calc',tr("日期计算器")))+
    `<div class="card calendar"><div class="monthTitle">${dateInput('month',month)}<div>${tool('left',tr("上个月"),'month','-1')}${tool('right',tr("下个月"),'month','1')}</div></div>
      <div class="grid">${dayGrid(month,selected,dates)}</div></div>
      <div id="historySlot">${historyCard()}</div>
      <div class="subTitle"><h3>${selected?md(selected)+' '+weekday(selected):tr("本月日子")}</h3>${selected?btn('monthList',tr("查看整月"),'link'):''}</div>`+
      (shown.length?list(shown):empty(tr("还没有日子"),'',btn('new',tr("添加日子"),'primary')))
}
function calculator(mode='interval'){
  const start=$('start')?.value||today
  show('calc',sheetTop(tr("日期计算器"))+`<div class="segments wide">${btn('calc',tr("日期间隔"),mode==='interval'?'active':'')}${btn('addDays',tr("日期推算"),mode==='offset'?'active':'')}</div>
    <label class="line">${tr("起始日期")}${dateInput('start',start)}</label>
    ${mode==='interval'?`<label class="line">${tr("结束日期")}${dateInput('end',start>'2099-12-01'?'2099-12-31':D.add(start,30))}</label>`:
      `<div class="line">${menuField('sign',tr("日期推算"),[[1,tr("往后")],[-1,tr("往前")]],1)}
      <label><input type="number" id="offset" inputmode="numeric" min="0" max="73000" value="100"> ${tr("天")}</label></div>`}
    <div id="answer"></div>`)
  calculate()
}
function calculate(){
  const a=$('start').value,n=Number($('offset')?.value)
  const b=$('end')?$('end').value:(D.valid(a)&&$('offset').value&&Number.isInteger(n)&&n>=0&&n<=73000?D.add(a,n*Number($('sign').value)):'')
  $('answer').innerHTML=!D.valid(a)||!D.valid(b)?tr("请输入有效日期和天数（1901 至 2099 年）"):
    `<strong>${$('end')?`${tr("相差")} `+Math.abs(D.diff(a,b))+' '+dayUnit(D.diff(a,b)):pretty(b)}</strong><p>${$('end')?tr("按自然日计算，不含起始日"):weekday(b)+` ${tr("· 农历")}`+(english()?' ':'')+lunarLabel(D.lunar(b))}</p>`+btn('useDate',tr("用此日期添加日子"),'link','',b)
}
const appVersion=()=>esc(host?.versionName?.()||'')
function alertPanel(){
  if(!host?.notificationStatus){toast(tr("请在安卓应用中设置通知"));return}
  const {allowed,importance,badges}=JSON.parse(host.notificationStatus())
  const enabled=allowed&&importance>0
  const check=(label,state,action,warn)=>btn(action,`<span>${tr(label)}</span><small class="${warn?'late':''}">${tr(state)}</small>`+icon('right',15),'line')
  const channel=importance===0?"未开启":importance<3?"静默":"已开启"
  show('alerts',sheetTop(tr("提醒与角标"))+`
    <div class="badgeGuide">
      <div class="guideHead"><i aria-hidden="true">${icon('bell',25)}</i><strong>${tr("三星数字角标")}</strong></div>
      <p>${tr("系统设置 → 通知 → 高级设置 → 应用程序图标标记，开启后选择「数字」。")}</p>
      ${btn('systemSettings',tr("打开系统设置")+icon('right',14),'link')}
    </div>
    <div class="alertChecks">
      ${check("通知权限",allowed?"已开启":"未开启",'bell',!allowed)}
      ${check("日子提醒",channel,'channel',importance<3)}
      ${check("提醒渠道角标",badges?"允许":"已关闭",'channel',!badges)}
    </div>
    <p class="help">${tr("每个日子最多保留一条通知。划掉通知或过了午夜，对应角标会消失。桌面可能只显示圆点。")}</p>
    ${enabled?btn('testAlert',icon('bell',18)+tr("发送测试提醒"),'primary'):btn('bell',tr("开启通知"),'primary')}
    <p class="testHint">${enabled?tr("测试通知会在 90 秒后自动消失。"):tr("请先允许通知并开启日子提醒。")}</p>`)
}
function settings(){
  const symbol=k=>`<i class="settingIcon glyph-${k}">${icon(k,19)}</i>`
  const tile=(k,title,side,action=k)=>btn(action,symbol(k)+'<span>'+title+'</span><small>'+side+'</small>'+icon('right',15),'line')
  $('page').innerHTML=subhead(tr("设置"))+
    `<div class="card"><label class="line">${symbol('moon')}<span>${tr("外观")}</span>${menuField('theme',tr("外观"),menuPairs(themes),data.theme)}</label>
      ${tile('palette',tr("主题色"),'<i class="accentDot"></i>'+tr(accents[accent()][0]),'colors')}
      <label class="line">${symbol('motion')}<span>${tr("减少动态效果")}</span><input id="reduceMotion" type="checkbox" ${data.reduceMotion?'checked':''}></label>
      </div><div class="card preferences">
      <label class="line">${symbol('globe')}<span>${tr("语言")}</span>${menuField('language',tr("语言"),Object.entries(languageNames),data.language||'zh-CN')}</label>
      ${english()?tile('calendar','Holidays',holidayCalendars[data.festivalSet||'cn'][0],'chooseCalendar'):''}
      <label class="line">${symbol('sparkle')}<span>${tr("显示常用节日")}</span><input id="holidays" type="checkbox" ${data.holidays?'checked':''}></label>
      ${tile('bell',tr("提醒与角标"),host?.notificationsEnabled()?tr("通知已开"):tr("通知已关"),'alerts')}
      ${tile('widget',tr("桌面小组件"),tr("日子与外观"))}</div>
      <p class="help">${tr("提醒按手机本地时间发送，系统省电时可能延迟。")}</p>
      <h3 class="caption">${tr("本机数据")}</h3><div class="card">
      ${tile('archive',tr("自动备份"),typeof backupState==='function'?backupTitle(backupState()):'','backups')}
      ${tile('upload',tr("导出备份"),data.events.length+(english()&&data.events.length===1?' date':` ${tr("个日子")}`),'export')}
      ${tile('download',tr("导入备份"),tr("预览并合并"),'import')}</div>
      <p class="help">${tr("日子、订阅、照片、偏好和小组件模板一起备份。可直接导入 JSON 或 ZIP。文件未加密，请妥善保管。")}</p>
      <div class="card">${tile('repeat',tr("检查更新"),'GitHub','updates')}${tile('info',tr("关于拾日"),appVersion())}</div>
      <p class="help">${tr("点「检查更新」从 GitHub 获取新版。更新前会校验安装包和签名，日子和照片保存在手机里。")}</p>`
}
async function poster(e){
  try{
    const r=row(e,viewedDate),c=document.createElement('canvas'),img=new Image()
    c.width=1440;c.height=880;img.src=coverSrc(e);await img.decode()
    const g=c.getContext('2d')
    g.scale(2,2);g.drawImage(img,0,0,720,440)
    if(e.scene==='photo'){
      const shade=g.createLinearGradient(0,0,720,0)
      shade.addColorStop(0,'#071326c4');shade.addColorStop(.5,'#07132694');shade.addColorStop(1,'#07132605')
      g.fillStyle=shade;g.fillRect(0,0,720,440)
    }
    g.fillStyle=textColor(e.scene)
    const draw=(text,x,y,size,max,bold=false)=>{
      do{g.font=(bold?'bold ':'')+size--+'px sans-serif'}while(size>16&&g.measureText(text).width>max)
      g.fillText(text,x,y,max)
    }
    draw(e.title,48,101,39,430,true)
    draw(english()?(r.n===0?'Today':Math.abs(r.n)+' '+dayUnit(r.n)+(r.n<0?' ago':' left')):r.n===0?tr("就是今天"):(r.n<0?`${tr("已经")} `:`${tr("还有")} `)+Math.abs(r.n)+' 天',45,218,74,390,true)
    draw(dayline(r.date),48,284,26,340)
    const uri=c.toDataURL('image/png')
    if(host)host.saveImage(uri.split(',')[1]);else download(uri,tr("拾日.png"))
  }catch{toast(tr("图片生成失败"))}
}
function download(href,name){const a=document.createElement('a');a.href=href;a.download=name;a.click()}
function changeEvent(e,msg){
  if(update(e)){dismiss(true);render();toast(msg)}
}
function textSheet(title,html){show('info',sheetTop(title)+'<div class="prose">'+html+'</div>')}

document.addEventListener('click',ev=>{
  if(closing)return
  const b=ev.target.closest('[data-do]')
  if(ev.target===$('picker')){closeMenu();return}
  if(!b){if(!widgetId&&ev.target===$('overlay'))dismiss();return}
  const {do:act,value:v}=b.dataset,e=find(current)
  switch(act){
    case 'dateOpen':openDate(v);break
    case 'dateView':case 'dateMove':case 'dateToday':case 'dateDay':case 'dateMonth':case 'dateYear':
      moveDate(act,v);break
    case 'wheelPick':setWheel(b.parentElement,+v);break
    case 'dateDone':finishDate();break
    case 'dialogAccept':closeMenu(true);break
    case 'menu':openMenu(v);break
    case 'menuClose':closeMenu();break
    case 'menuPick':pickMenu(+v);break
    case 'menuSave':saveGroup();break
    case 'colors':showAccents();break
    case 'tryAccent':tryAccent(v);break
    case 'saveAccent':
      if(trial===accent()||commit({accent:trial})){dismiss();settings()}
      break
    case 'chooseCalendar':chooseCalendar();break
    case 'useCalendar':useLanguage('en',v);break
    case 'go':go(v);break
    case 'goDays':go('days');break
    case 'new':if(section==='subscriptions')startSubscription();else editor();break
    case 'newBill':startSubscription();break
    case 'rates':showRates();break
    case 'refreshRates':refreshRates();break
    case 'billFilter':billFilter=v;subscriptions();break
    case 'pickExisting':chooseExisting();break
    case 'convert':if(find(v))startSubscription(find(v));break
    case 'detach':detachBill(e);break
    case 'paid':markRenewed(e);break
    case 'website':
      if(e?.subscription?.url&&Billing.validURL(e.subscription.url)&&!host?.openWebsite?.(new URL(e.subscription.url).href))toast(tr("无法打开，请检查浏览器和网址"))
      break
    case 'close':dismiss();break
    case 'search':
      searching=!searching;query='';group='';tab='all';home();$('q')?.focus();break
    case 'tab':{
      const tabs=['all','soon','past'],x=tabs.indexOf(v)-tabs.indexOf(tab)
      if(x){tab=v;results();reveal($('results').querySelector?.('.list'),Math.sign(x)*14)}
      break
    }
    case 'filter':filter();break
    case 'group':group=v;dismiss();results();break
    case 'order':if(commit({order:v})){dismiss();results()}break
    case 'reset':group='';tab='all';results();break
    case 'due':showDue();break
    case 'detail':openEvent(...v.split('@'));break
    case 'edit':editor(e);break
    case 'adopt':editor(e,true);break
    case 'pin':changeEvent({...e,pinned:!e.pinned},e.pinned?tr("已取消置顶"):tr("已置顶"));break
    case 'move':changeEvent({...e,archived:!e.archived,pinned:false},e.archived?tr("已恢复到日子"):tr("已归档，提醒已暂停"));break
    case 'trash':
      if(e&&!e.festival)ask(tr("删除日子"),tr("确定删除「")+e.title+tr("」？删除后无法撤销。"),tr("删除"),()=>{
        if(find(e.id)===e&&commit({events:data.events.filter(x=>x.id!==e.id)})){
          dismiss();render();toast(tr("已删除"))
        }
      },true)
      break
    case 'image':poster(e);break
    case 'showLeads':showLeads=!showLeads;notifyFields();break
    case 'lead':{
      const n=Number(v),days=reminderDays(draft)
      setReminderDays(n<0?[]:days.includes(n)?days.filter(d=>d!==n):[...days,n])
      dirty=true;notifyFields();break
    }
    case 'extraAlert':{
      const target=reminderPlan(draft).target
      if(v==='once'){draft.onceOn=target;skipOnce=''}
      else{delete draft.onceOn;skipOnce=target}
      dirty=true;notifyFields();break
    }
    case 'lunar':
      if(draft.lunar!==(v==='1')){delete draft.rule;skipOnce=''}
      draft.lunar=v==='1';dirty=true
      if(draft.lunar&&['month','week'].includes(draft.repeat)){draft.repeat='none';toast(tr("农历支持每年重复，已取消原重复周期"))}
      dateFields();break
    case 'motifs':iconPicker();break
    case 'clearIconQuery':$('iconQuery').value='';filterIcons('');$('iconQuery').focus();break
    case 'motif':pickedIcon=true;setMotif(v);break
    case 'covers':coverPicker();break
    case 'scene':selectScene(v);break
    case 'applyCover':useCover(candidate,draft.photo);break
    case 'cancelChoice':closeChoices();break
    case 'pickPhoto':pickPhoto();break
    case 'resetCrop':resetCrop();break
    case 'applyCrop':{
      const jpeg=crop.canvas.toDataURL('image/jpeg',.89)
      if(sheet==='chooseWidget')widgetImage('photo',jpeg)
      else useCover('photo',jpeg)
      break
    }
    case 'save':save();break
    case 'today':month=today.slice(0,7);selected=today;calendar();break
    case 'month':{
      const next=new Date(Date.UTC(+month.slice(0,4),+month.slice(5)-1+Number(v),1)).toISOString().slice(0,7)
      if(D.valid(next+'-01')){month=next;selected='';calendar();reveal($('page').querySelector?.('.grid'),Number(v)*22)}break
    }
    case 'selectDate':selected=selected===v?'':v;calendar();break
    case 'history':showHistory(v);break
    case 'historyReturn':case 'historyDay':case 'historyFilter':case 'historyStar':case 'myStars':case 'historyStep':case 'historyJump':case 'historyMore':
      historyAction(act,v,b);break
    case 'monthList':selected='';calendar();break
    case 'calc':calculator();break
    case 'addDays':calculator('offset');break
    case 'useDate':editor();draft.date=v;dateFields();break
    case 'alerts':alertPanel();break
    case 'channel':host.reminderSettings();break
    case 'systemSettings':host.systemSettings();break
    case 'testAlert':
      if(host.testNotification())toast(tr("已发送测试提醒，请回桌面查看"))
      else{alertPanel();toast(tr("发送失败，请检查通知设置"))}
      break
    case 'bell':if(host)host.requestNotifications();else toast(tr("请在安卓应用中设置通知"));break
    case 'widget':widgetSettings();break
    case 'chooseWidget':chooseWidget(v);break
    case 'widgetTab':widgetTab(v);break
    case 'widgetMode':widgetMode(v);break
    case 'widgetLines':widget.style.lines=Number(v);widget.page=0;widgetAppearance();break
    case 'widgetPage':widget.page=Number(v);widgetAppearance();break
    case 'widgetGallery':widgetGallery();break
    case 'widgetImage':widgetImage(v);break
    case 'widgetPalette':widget.palette=widget.palette===v?'':v;widgetAppearance();break
    case 'widgetColor':widgetColor(v);break
    case 'resetWidget':widget.style=widget.kind==='ListSmall'?{mode:'rowCover'}:{};widget.drafts={};widget.palette='';widgetAppearance();break
    case 'widgetPick':widgetPick(v);break
    case 'widgetUp':widgetPick(v,true);break
    case 'widgetOrder':ordering=!ordering;widgetChoice();break
    case 'widgetAuto':picks=[];ordering=false;automatic=true;widgetChoice();break
    case 'cancelWidget':host.cancelWidget();break
    case 'saveWidget':saveWidget();break
    case 'updates':if(host)host.checkUpdates();else toast(tr("请在安卓应用中检查更新"));break
    case 'info':textSheet((tr("拾日")+" "+appVersion()).trim(),`<p>${tr("日常使用无需联网，无广告，无账号。仅在手动更新应用或汇率时联网。支持 1901 至 2099 年的公历日期。")}</p><p>${tr("按自然日计算，今天显示“今天”。每月或每年重复时，遇到短月取月末。农历闰月在没有对应闰月的年份按同名普通月计算。")}</p><p>${tr("农历换算使用 lunar-javascript 1.7.9")}<br>© 2018 6tail · MIT</p><details><summary>${tr("图标")} · Licenses</summary><pre class="credits">${esc(typeof brandNotices==='string'?brandNotices:'docs/brands')}</pre></details>`);break
    case 'backups':backupPanel();break
    case 'backupFolder':host?.chooseBackupFolder();break
    case 'backupNow':host?.backupNow();break
    case 'disableBackup':
      ask(tr("关闭自动备份"),tr("关闭后不再自动写入，已保存的备份将保留。"),tr("关闭自动备份"),()=>host.disableBackup(),true)
      break
    case 'applyBackup':applyBackup();break
    case 'export':{
      const json=JSON.stringify(data)
      if(host)host.exportBackup(json)
      else download('data:application/json;charset=utf-8,'+encodeURIComponent(json),tr("拾日.json"))
      break
    }
    case 'import':
      if(host)host.importBackup()
      else{
        const file=document.createElement('input');file.type='file';file.accept='.json'
        file.onchange=async()=>{if(file.files.length)onBackup(await file.files[0].text())};file.click()
      }break
  }
})
document.addEventListener('input',({target:t})=>{
  if(t.id==='iconQuery'){filterIcons(t.value);return}
  if(sheet==='chooseWidget'&&widget.appearance)widgetStyleInput(t)
  if(t.id==='q'){query=t.value;results()}
  if(t.id==='historyQuery')queryHistory(t.value)
  if(sheet==='edit'&&['title','note','alias','billAmount','billURL'].includes(t.id))editInput(t)
  if(sheet==='calc'&&t.id==='offset')calculate()
})
document.addEventListener('change',({target})=>changeField(target))
function changeField(t){
  if(t.id==='customGroup'||t.id==='iconQuery')return
  if(sheet==='edit'&&!choice){editInput(t);return}
  if(sheet==='calc'){if(t.id!=='offset')calculate();return}
  if(t.id==='month'){if(D.valid(t.value+'-01')){month=t.value;selected=''}calendar()}
  if(t.id==='widgetTemplate'){useWidgetTemplate(t.value);return}
  if(t.id==='currencySummary'){billScope=t.value;if(billScope)billCurrency=billScope;subscriptions();return}
  if(t.id==='language'){
    if(t.value==='en'){ t.value=data.language||'zh-CN';chooseCalendar() }
    else useLanguage(t.value)
    return
  }
  if(t.id==='huaweiMode'&&sheet==='widgets'){
    if(host.setHuaweiMode(t.checked))toast(tr("小组件已更新"))
    else{t.checked=!t.checked;toast(tr("保存失败，请检查桌面小组件是否还在"))}
    return
  }
  if(t.id==='reduceMotion'){commit({reduceMotion:t.checked});syncMotion();settings()}
  if(t.id==='theme'){commit({theme:t.value});appearance();settings()}
  if(t.id==='holidays'){commit({holidays:t.checked});settings()}
}
function onBack(){
  if($('picker').open){closeMenu();return true}
  if(closing)return true
  if(sheet==='chooseWidget'&&choice){closeChoices();return true}
  if(widgetId){host.cancelWidget();return true}
  if(sheet==='chooseWidget'){widgetSettings();return true}
  if(sheet==='history'&&timeline.back){returnToHistory();return true}
  if(sheet==='history'&&(timeline.saved||timeline.query)){showHistory(timeline.date);return true}
  if(sheet){dismiss();return true}
  if(searching||section!=='days'||group||tab!=='all'){go('days');return true}
  return false
}
function onResume(){
  syncMotion()
  if(widgetId)return
  const now=D.today()
  if(sheet==='edit'&&draft.lead>=0&&!choice)notifyFields()
  if(sheet==='backups')backupPanel()
  if(sheet==='alerts')alertPanel()
  if(now!==today){
    const previousDate=historyDate()
    if(!selected&&month===today.slice(0,7))month=now.slice(0,7)
    today=now;render()
    if(sheet==='due')showDue()
    if((sheet==='history'||sheet==='historyLoading')&&previousDate!==historyDate())showHistory(historyDate())
    if(sheet==='detail')openEvent(current,viewedDate)
  }else if(section==='settings')settings()
  else if(sheet==='detail')openEvent(current,viewedDate)
}
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.preventDefault();onBack()}
  if(e.target.classList?.contains('clockWheel'))wheelKey(e)
  if(e.key==='Enter'&&!e.isComposing&&e.target.id==='iconQuery')e.target.blur()
  if(e.key==='Enter'&&!e.isComposing&&e.target.id==='customGroup'){e.preventDefault();saveGroup()}
})
$('picker').oncancel=e=>{e.preventDefault();onBack()}
mm.addEventListener('change',appearance)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)onResume()})
function midnight(){
  const d=new Date()
  d.setHours(24,0,0,100)
  setTimeout(()=>{onResume();midnight()},d.getTime()-Date.now())
}
appearance()
if(widgetId){
  document.body.classList.add('configuring')
  chooseWidget(widgetId)
}else{render();midnight()}
if(readError)textSheet(tr("无法读取记录"),`<p>${tr("已暂停写入，原文件已保留。请勿卸载应用或清除数据。")}</p>`)
