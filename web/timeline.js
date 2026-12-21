'use strict'

// Only the selected language is loaded, and only when the calendar is used.
const historyScripts={'zh-CN':'history.js','zh-TW':'history-zh-TW.js',en:'history-en.js'}
const loadingHistory=new Set()
let historyRequest, timeline, historyTimer
function historySource(){
  if(english())return globalThis.historyDaysEn
  return data.language==='zh-TW'?globalThis.historyDaysTw:globalThis.historyDays
}
function loadHistory(){
  const lang=data.language||'zh-CN'
  if(loadingHistory.has(lang))return
  loadingHistory.add(lang)
  const el=document.createElement('script')
  el.src=historyScripts[lang]
  el.onload=el.onerror=()=>{
    el.remove()
    loadingHistory.delete(lang)
    if(section!=='calendar'||lang!==(data.language||'zh-CN'))return
    const slot=$('historySlot')
    if(slot)slot.innerHTML=historyCard()
    if(sheet==='historyLoading'&&historyRequest)showHistory(...historyRequest)
  }
  document.head.appendChild(el)
}
function openHistoryToday(index){
  if(widgetId||readError||(sheet==='edit'&&dirty))return
  today=D.today()
  go('calendar')
  showHistory(today,0,index)
}
function historyDate(){
  return selected||(month===today.slice(0,7)?today:month+'-01')
}
function historyCard(){
  const date=historyDate(), events=historySource()?.[date.slice(5)]
  const [year,title]=events?.[0]||[]
  const link=events?(english()?'See all '+events.length+' entries':`${tr("查看全部")} `+events.length+` ${tr("条")}`):
    loadingHistory.has(data.language||'zh-CN')?tr("正在读取历史…"):tr("轻点重试")
  return btn('history',`<span class="historyCopy">
    <span class="historyHeading"><strong>${tr("历史上的今天")}</strong><small>${md(date)}</small></span>
    <span class="historyLead">${events?`<b>${year}${english()?'':' 年'}</b> ${esc(title)}`:''}</span>
    <span class="historyLink">${link}${icon('right',14)}</span>
  </span><img alt="" src="history-book.svg">`,'historyCard','',date)
}
function historyCredits(date){
  return `<details class="historySource"><summary>${tr("资料来源")}</summary>
    <p>${tr("拾日根据各月日的维基百科条目选编、改写。历史条目按 CC BY-SA 4.0 共享。")}</p>
    ${english()?'<p>English Wikipedia contributors<br>https://en.wikipedia.org/wiki/'+monthName(date,'long')+'_'+Number(date.slice(8))+'<br>via https://history.muffinlabs.com/<br>https://creativecommons.org/licenses/by-sa/3.0/</p>':`<p>${tr("中文维基百科贡献者《")}${md(date)}》<br>https://zh.wikipedia.org/wiki/${date.slice(5)}</p>
    <p>PrintNow / TodayInHistory · MIT<br>https://github.com/PrintNow/TodayInHistory</p>`}
    <p>https://creativecommons.org/licenses/by-sa/4.0/</p>
  </details>`
}

// The two Chinese editions share the same original row order. English has its own sources.
function validStars(items){
  return Array.isArray(items)&&items.length<=30000&&new Set(items).size===items.length&&items.every(k=>
    typeof k==='string'&&/^(zh|en):\d{2}-\d{2}:(?:0|[1-9]\d{0,2}):[1-9]\d{0,3}$/.test(k)&&D.valid('2024-'+k.slice(3,8)))
}
function historyEntry(day,index,entry){
  const [year,text,kind=1]=entry
  return {day,index,year,text,kind,key:`${english()?'en':'zh'}:${day}:${index}:${year}`}
}
function historyRows(){
  const {date,query,saved}=timeline, table=historySource()
  const key=date.slice(5), q=query.trim().toLowerCase()
  const matches=([year,text])=>!q||String(year)===q||text.toLowerCase().includes(q)
  const rows=[]
  if(saved){
    for(const id of data.historyStars||[]){
      const [lang,day,i,y]=id.split(':')
      if(lang!==(english()?'en':'zh'))continue
      const entry=table[day]?.[i]
      if(entry&&entry[0]===Number(y)&&matches(entry))rows.push(historyEntry(day,Number(i),entry))
    }
  }else if(q){
    for(const day of Object.keys(table)){
      const list=table[day]
      for(let i=0;i<list.length;i++)if(matches(list[i]))rows.push(historyEntry(day,i,list[i]))
    }
  }else table[key].forEach((row,i)=>rows.push(historyEntry(key,i,row)))
  rows.sort((a,b)=>a.year-b.year||a.day.localeCompare(b.day))
  return rows
}
function starButton(key,active){
  const label=tr(active?'取消收藏':'收藏')
  return `<button type="button" data-do="historyStar" data-value="${key}" class="starEntry" aria-pressed="${active}" aria-label="${label}">${icon('bookmark',18)}</button>`
}
function timelineContent(){
  const {query,saved,filter,limit}=timeline
  const across=saved||!!query.trim(), stars=new Set(data.historyStars)
  const labels=[tr("全部"),tr("事件"),tr("诞辰"),tr("逝世")]
  const all=historyRows(), counts=[all.length,0,0,0]
  for(const row of all)counts[row.kind]++
  const rows=all.filter(r=>!filter||r.kind===filter)
  timeline.rows=rows
  const tabs=`<div class="historyFilters" role="group" aria-label="${tr("历史分类")}">
    ${labels.map((name,i)=>`<button type="button" data-do="historyFilter" data-value="${i}" aria-pressed="${filter===i}">${name}<span>${counts[i]}</span></button>`).join('')}
    </div>`
  const none=across?(saved&&!query&&!all.length?tr("还没有收藏。轻点条目旁的书签即可收藏。"):tr("没有找到匹配的历史条目")):
    tr("当天暂无")+labels[filter]+tr("记录")
  const shown=across?rows.slice(0,limit):rows
  const content=shown.length?`<ol class="historyList">${shown.map(({year,text,kind,day,index,key})=>
    `<li><strong>${year}${english()?'':' 年'}</strong><small>${labels[kind]}</small><div>${across?btn('historyJump',md('2024-'+day)+icon('right',12),'dateJump','',day+':'+index):''}${esc(text)}</div>${starButton(key,stars.has(key))}</li>`).join('')}</ol>`+
    (shown.length<rows.length?btn('historyMore',tr("显示更多")+' · '+shown.length+' / '+rows.length,'link moreHistory'):''):`<p class="empty">${none}</p>`
  return {tabs,content}
}
function historyNavigation(){
  const {date,query,saved}=timeline
  if(saved||query.trim())return btn('historyDay',icon('left',16)+md(date),'returnDay')+
    '<strong>'+tr(saved?'我的收藏':'全年搜索')+'</strong><span></span>'
  return tool('left',tr("前一天"),'historyStep','-1')+'<strong>'+dayline(date)+'</strong>'+tool('right',tr("后一天"),'historyStep','1')
}
function historyTools(date){
  const {query,saved}=timeline
  const heading=timeline.back?btn('historyReturn',icon('left',15)+tr(timeline.back.state.saved?'我的收藏':'全年搜索'),'link'):tr("历史上的今天")
  return `<div class="sheetTop">${tool('close',tr("关闭"))}<h2>${heading}</h2>
    <button type="button" class="tool myStars" data-do="myStars" aria-pressed="${saved}" aria-label="${tr("我的收藏")}">${icon('bookmark',19)}</button></div>
    <div class="timeBrowse">${historyNavigation()}</div>
    <label class="timeSearch">${icon('search',17)}<input type="search" id="historyQuery" maxlength="80" autocomplete="off" placeholder="${tr(saved?'搜索收藏':'搜索全年历史、人物或年份')}" value="${esc(query)}"></label>`
}
function showHistory(date,filter=0,index,back){
  const events=historySource()?.[date.slice(5)]
  if(!events){
    if(sheet==='historyLoading'&&!loadingHistory.has(data.language||'zh-CN')){dismiss(true);toast(tr("读取失败，请重试"));return}
    historyRequest=[date,filter,index]
    show('historyLoading',sheetTop(tr("历史上的今天"))+`<p class="help">${tr("正在读取历史…")}</p>`)
    loadHistory()
    return
  }
  clearTimeout(historyTimer)
  historyRequest=null
  timeline={date,filter,query:'',saved:false,limit:48,back}
  renderTimeline()
  // Desktop widget indices refer to the original order, before sorting by year.
  if(Number.isInteger(index)&&events[index]){
    const panel=$('sheet'), target=panel.querySelector('.historyList').children[timeline.rows.findIndex(r=>r.index===index)]
    target.classList.add('historyFocus')
    const header=panel.querySelector('.historyTop').getBoundingClientRect()
    panel.scrollTop=Math.max(0,target.getBoundingClientRect().top-header.bottom-10)
  }
}
function renderTimeline(){
  const {tabs,content}=timelineContent()
  show('history',`<div class="historyPanel">
    <div class="historyTop">${historyTools(timeline.date)}<div id="timeTabs">${tabs}</div></div>
    <div id="timeRows">${content}</div>${historyCredits(timeline.date)}</div>`)
}
function queryHistory(value){
  clearTimeout(historyTimer)
  timeline.query=value
  historyTimer=setTimeout(()=>{
    if(sheet!=='history')return
    timeline.filter=0;timeline.limit=48
    const {tabs,content}=timelineContent()
    $('timeTabs').innerHTML=tabs
    $('timeRows').innerHTML=content
    $('sheet').querySelector('.timeBrowse').innerHTML=historyNavigation()
    $('sheet').scrollTop=0
  },120)
}
function toggleHistoryStar(button,key){
  if(!timeline.rows.some(r=>r.key===key))return
  const stars=data.historyStars||[], exists=stars.includes(key)
  if(!commit({historyStars:exists?stars.filter(k=>k!==key):[key,...stars]}))return
  if(timeline.saved){
    const top=$('sheet').scrollTop
    renderTimeline();$('sheet').scrollTop=top
  }else{
    button.outerHTML=starButton(key,!exists)
    toast(tr(exists?'已取消收藏':'已收藏'))
  }
}
function switchHistoryDate(date,index,back){
  if(!D.valid(date))return
  selected=date;month=date.slice(0,7)
  calendar()
  showHistory(date,0,index,back)
}
function returnToHistory(){
  clearTimeout(historyTimer)
  const {state,scroll,selection}=timeline.back
  timeline=state
  selected=selection
  month=timeline.date.slice(0,7)
  calendar();renderTimeline();$('sheet').scrollTop=scroll
}
function historyAction(action,value,button){
  if(sheet!=='history')return
  if(action!=='historyStar')clearTimeout(historyTimer)
  switch(action){
    case 'historyStar':toggleHistoryStar(button,value);break
    case 'historyFilter':timeline.filter=Number(value);timeline.limit=48;renderTimeline();break
    case 'myStars':
      timeline.filter=0;timeline.limit=48;timeline.query='';timeline.saved=!timeline.saved
      renderTimeline();break
    case 'historyDay':showHistory(timeline.date);break
    case 'historyStep':switchHistoryDate(D.add(timeline.date,Number(value)));break
    case 'historyJump':{
      const [day,index]=value.split(':')
      let year=+timeline.date.slice(0,4)
      if(!D.valid(year+'-'+day))year=year<1904?1904:year-year%4
      const back={state:{...timeline,rows:undefined,back:undefined},scroll:$('sheet').scrollTop,selection:selected}
      switchHistoryDate(year+'-'+day,Number(index),back)
      break
    }
    case 'historyReturn':returnToHistory();break
    case 'historyMore':{
      const top=$('sheet').scrollTop
      timeline.limit+=48
      renderTimeline();$('sheet').scrollTop=top
    }
  }
}
