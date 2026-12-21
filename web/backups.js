'use strict'

const widgetKinds=['Mini','DayWidget','Square','Wide','ListSmall','ListWide','HistorySmall','HistoryWide']
const templateBounds={font:[75,140],transparency:[0,100],lines:[4,6],margin:[0,8],spacing:[0,200],curve:[0,100],artWidth:[60,100]}
function validTemplates(items){
  return Array.isArray(items)&&items.every(t=>{
    if(!t||!widgetKinds.includes(t.kind)||!Array.isArray(t.picks)||!t.style||typeof t.style!=='object'||Array.isArray(t.style))return false
    const multi=t.kind.startsWith('List'), history=t.kind.startsWith('History')
    if(t.picks.some(id=>typeof id!=='string'||!/^([a-f0-9]{24}|festival\d{1,4})$/.test(id))||
      new Set(t.picks).size!==t.picks.length||history&&t.picks.length||!multi&&t.picks.length>1)return false
    const style=t.style
    if(JSON.stringify(style).length>512)return false
    const modes=history?['gradient','solid','image']:multi?['rowCover','panel','clear','gradient','solid','split','image']:['cover','full','solid','gradient']
    if(style.mode!==undefined&&!modes.includes(style.mode))return false
    if(style.scene!==undefined&&style.scene!=='first'&&!Object.hasOwn(scenes,style.scene))return false
    if(style.scene==='photo'?!/^[a-f0-9]{64}$/.test(style.photo):style.photo!==undefined)return false
    return Object.entries(style).every(([key,v])=>{
      if(['base','accent','digits','ink'].includes(key))return typeof v==='string'&&/^#[a-fA-F0-9]{6}$/.test(v)
      if(['scene','mode','photo'].includes(key))return typeof v==='string'
      if(!Object.hasOwn(templateBounds,key))return false
      const [min,max]=templateBounds[key]
      return Number.isInteger(v)&&v>=min&&v<=max
    })
  })
}
function templateKey(t){
  return JSON.stringify([t.kind,t.picks,Object.entries(t.style).sort(([a],[b])=>a.localeCompare(b))])
}
function widgetTemplatePicker(w){
  const items=[]
  for(const [i,t] of (data.widgetTemplates||[]).entries()){
    if(w.kind!==t.kind)continue
    const names=t.picks.filter(available).map(id=>find(id).alias||find(id).title)
    const caption=names.join(' · ')||(t.picks.length?tr("需要重新选择"):tr("自动选择"))
    items.push([i,(i+1)+' · '+caption])
  }
  return items.length?`<label class="line templateChoice">${tr("备份模板")}${menuField('widgetTemplate',tr("备份模板"),items,'',tr("选择模板"))}</label>`:''
}
function useWidgetTemplate(index){
  if(index==='')return
  const t=data.widgetTemplates?.[Number(index)]
  if(!t||t.kind!==widget.kind)return
  picks=t.picks.filter(available)
  automatic=!t.picks.length
  ordering=false
  widget.drafts={};widget.palette='';widget.page=0
  widget.style={...t.style}
  $('sheet').querySelector('[data-do=saveWidget]').disabled=!automatic&&!picks.length
  widgetTab(widget.history||picks.length||automatic?'style':'days')
  if(picks.length!==t.picks.length)toast(tr("部分日子已删除或归档，请检查选择"))
}
let backupCandidate=null
function finishBackupImport(){
  backupCandidate=null
  host?.finishImport?.()
}
function onBackup(raw){
  try{
    const from=JSON.parse(raw)
    validate(from)
    const known=new Map(data.events.map(e=>[e.id,e]))
    const incoming=from.events.map(prepare)
    const add=incoming.filter(e=>!known.has(e.id))
    const changed=incoming.filter(e=>known.has(e.id)&&JSON.stringify(prepare(known.get(e.id)))!==JSON.stringify(e))
    const templates=new Map()
    for(const t of [...(data.widgetTemplates||[]),...(from.widgetTemplates||[])])
      templates.set(templateKey(t),{kind:t.kind,picks:t.picks,style:t.style})
    const prefs={theme:from.theme,accent:from.accent||"blue",reduceMotion:!!from.reduceMotion,order:from.order,holidays:from.holidays,language:from.language||'zh-CN',festivalSet:from.festivalSet||'cn'}
    const stars=[...new Set([...(data.historyStars||[]),...(from.historyStars||[])])]
    const addedStars=stars.length-(data.historyStars?.length||0)
    backupCandidate={add,changed,stars,templates:[...templates.values()],prefs}
    const addedTemplates=templates.size-(data.widgetTemplates?.length||0)
    show('restoreBackup',sheetTop(tr("恢复备份"))+`
      <div class="restoreCounts"><span>${tr("新增日子")}<b>${add.length}</b></span>
      <span>${tr("有差异")}<b>${changed.length}</b></span><span>${tr("新增模板")}<b>${addedTemplates}</b></span></div>
      ${addedStars?'<p class="restoreStars">'+tr("新增历史收藏")+' · '+addedStars+'</p>':''}
      <p class="help">${tr("默认只添加缺少的记录，手机上其他日子不会被删除。")}</p>
      ${changed.length?`<details class="restoreDiff"><summary>${tr("查看差异")}</summary>${changed.map(e=>`<p>${esc(known.get(e.id).title)} → ${esc(e.title)} · ${pretty(occurrence(e))}</p>`).join('')}</details><label class="line">${tr("用备份更新有差异的记录")}<input type="checkbox" id="restoreChanges"></label>`:''}
      <label class="line">${tr("恢复语言、节日和显示偏好")}<input id="restorePrefs" type="checkbox" ${!data.events.length?'checked':''}></label>
      ${templates.size?`<p class="help">${tr("添加同尺寸小组件时选择「备份模板」，可恢复原来的日子、顺序和外观。")}</p>`:''}
      ${btn('applyBackup',tr("确认导入"),'primary restoreButton')}`)
  }catch{
    finishBackupImport()
    toast(tr("无法识别这个拾日备份，未修改记录"))
  }
}
function applyBackup(){
  const candidate=backupCandidate
  if(!candidate)return
  const replace=candidate.changed.length&&$('restoreChanges').checked, restore=$('restorePrefs').checked
  if(replace)ask(tr("覆盖本机记录")+' · '+candidate.changed.length,tr("确认用备份中的版本覆盖这些记录？"),tr("确认覆盖"),()=>commitBackup(candidate,replace,restore),true)
  else commitBackup(candidate,replace,restore)
}
function commitBackup(candidate,replace,restore){
  if(candidate!==backupCandidate)return
  const {add,changed,templates,prefs,stars}=candidate
  const swaps=new Map((replace?changed:[]).map(e=>[e.id,e]))
  const updates=restore?{...prefs}:{}
  updates.events=[...data.events.map(e=>swaps.get(e.id)||e),...add]
  if(templates.length)updates.widgetTemplates=templates
  if(stars.length)updates.historyStars=stars
  if(!commit(updates))return
  holidays=localizedHolidays()
  appearance();go('days')
  toast(tr("已恢复备份"))
  if([...add,...swaps.values()].some(e=>!e.archived&&e.lead>=0)&&host&&!host.notificationsEnabled())host.requestNotifications()
}

function backupState(){
  return JSON.parse(host?.backupStatus?.()||'{}')
}
function backupTitle(b){
  if(b.busy)return tr("备份中")
  if(b.permissionLost)return tr("需要重新授权")
  if(b.failed)return tr("备份失败")
  return tr(b.enabled?"已开启":"未开启")
}
function backupPanel(){
  const b=backupState()
  const date=new Date(b.last)
  const when=b.last?`${date.getFullYear()}.${pad(date.getMonth()+1)}.${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`:''
  show('backups',sheetTop(tr("自动备份"))+`<div class="backupBox">
    <div class="backupFolder">${icon('archive',24)}<b>${backupTitle(b)}</b></div>
    <p>${esc(b.folder||tr("未选择文件夹"))}</p>
    ${when?`<small>${tr("上次成功")} · ${when}</small><small>${esc(b.file)}</small>`:''}</div>
    <p class="help">${tr("建议在手机「文档」中新建「拾日备份」文件夹。选好后立即备份，此后每天检查一次，数据变化才会写入，保留最近 7 份自动备份。")}</p>
    ${b.failed?`<p class="help late">${tr("请检查文件夹权限、可用空间或重新选择位置。")}</p>`:''}
    ${b.busy?'':btn('backupFolder',icon('archive',19)+tr(b.enabled?"更换文件夹":"选择备份文件夹"),'line')+
      (b.enabled?btn('backupNow',icon('upload',19)+tr("立即备份"),'line')+btn('disableBackup',tr("关闭自动备份"),'line late'):'')}
    <p class="help">${tr("备份未加密。云盘目录可能自动同步。换机前请将备份另存到新设备能访问的位置。")}</p>`)
}
function onBackupStatus(){
  if(section==='settings')settings()
  if(sheet==='backups')backupPanel()
}
