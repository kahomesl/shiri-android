'use strict'

let widget, picks, automatic, ordering
const widgetId=window.Native?.configuring?.()||0
const widgets=()=>JSON.parse(host?.widgets?.()||'[]')
const available=id=>find(id)&&!find(id).archived
const historyWidget=w=>w.kind==='HistorySmall'||w.kind==='HistoryWide'

function widgetSettings(){
  const all=widgets()
  const hw=host?.huaweiMode?.()??-1
  const guide=hw<0?tr("长按桌面空白处，打开「小组件」，搜索「拾日」，长按拖到桌面。"):
    tr("在桌面双指捏合，点「服务卡片」，滑到底部打开「窗口小工具」，找到「拾日」并长按添加。部分版本可直接点「窗口小工具」。")
  const rows=all.map((w,i)=>{
    const names=w.picks.filter(available).map(id=>find(id).alias||find(id).title)
    const desc=historyWidget(w)?tr("每日自动更新 · 点桌面组件打开日历"):
      w.picks.length?(names.join(' · ')||tr("需要重新选择")):tr("自动选择")
    return btn('chooseWidget',icon('widget',20)+'<span class="itemText"><strong>'+esc(w.title)+
      '</strong><small>'+esc(desc)+'</small></span>'+icon('right',17),'line',tr("编辑")+w.title+' '+(i+1),w.id)
  }).join('')
  show('widgets',sheetTop(tr("桌面小组件"))+
    (hw<0?'':`<div class="widgetList"><label class="line"><span><strong>${tr("华为桌面适配")}</strong><small>${tr("鸿蒙 4.2 及以下 · 仅此设备")}</small></span><input id="huaweiMode" type="checkbox" ${hw?'checked':''}></label></div>`)+
    (typeof data!=='undefined'&&data.widgetTemplates?.length?'<p class="help">'+tr("添加同尺寸小组件时选择「备份模板」，可恢复原来的日子、顺序和外观。")+'</p>':'')+
    (all.length?`<h3>${tr("已添加")}</h3><div class="widgetList">`+rows+'</div>':'')+
    `<h3>${tr("添加方法")}</h3><div class="prose"><p>${guide}</p>`+
    `<p>${tr("单日卡有 1×1、2×1、2×2 和 4×2 四种。想同时看多个日子，选 2×2「日子清单」或 4×2「宽幅清单」。上下滑动清单能看更多，点一行就能查看详情。")}</p>`+
    `<p>${tr("「历史上的今天」每天自动更新。2×2 展示每日精选，4×2 可上下滑动浏览当天全部往事。轻点条目在日历里查看。")}</p>`+
    `<p>${tr("每个组件可以单独设置。点已添加的组件就能换日子、改外观。清单能选每屏 4、5 或 6 行。选「逐行封面」可让每行显示日子自己的插画或相册照片。")}</p></div>`)
}

function chooseWidget(id){
  widget=widgets().find(w=>w.id===Number(id))
  if(!widget){if(widgetId)host.cancelWidget();else widgetSettings();return}
  ordering=false
  widget.style={...widget.style}
  if(widget.kind==='ListSmall'&&widget.configured===false&&!widget.style.mode)widget.style.mode='rowCover'
  widget.drafts={}
  widget.palette=''
  widget.history=historyWidget(widget)
  widget.appearance=widget.history
  picks=widget.history?[]:widget.picks.filter(available)
  automatic=widget.history||!widget.picks.length&&(!widget.multi||widget.configured||!widgetId)
  const back=widgetId?tool('close',tr("取消"),'cancelWidget'):tool('left',tr("返回"),'widget')
  const tabs=widget.history?'':'<div class="widgetTabs">'+
    btn('widgetTab',tr("选择日子"),'selected','','days')+btn('widgetTab',tr("外观"),'','','style')+'</div>'
  show('chooseWidget','<div class="sheetTop">'+back+'<h2>'+esc(widget.title)+'</h2>'+
    btn('saveWidget',tr("保存"),'save')+'</div>'+(typeof widgetTemplatePicker==='function'?widgetTemplatePicker(widget):'')+tabs+'<div id="widgetChoice"></div>')
  if(widget.history)widgetAppearance()
  else widgetChoice()
}

function widgetChoice(){
  const check=on=>'<span class="widgetCheck '+(on?'on':'')+'">'+(on===true?icon('ok',16):on||'')+'</span>'
  const item=e=>{
    const pos=picks.indexOf(e.id), {n,date}=row(e)
    const suffix=english()?dayUnit(n)+(n<0?' ago':' left'):tr(n<0?'天前':'天后')
    return btn('widgetPick',badge(e.motif)+'<span class="itemText"><strong>'+esc(e.title)+
      '</strong><small>'+(e.alias?esc(e.alias)+' · ':'')+date.replace(/-/g,'.')+' · '+(n===0?tr("今天"):Math.abs(n)+' '+suffix)+
      '</small></span>'+check(pos<0?false:widget.multi?pos+1:true),'item',e.title,e.id)
  }
  const selected=ordering&&picks.map((id,i)=>'<div class="orderRow"><span>'+ (i+1) +'</span><strong>'+esc(find(id).title)+'</strong>'+
    (i?tool('left',tr("上移")+find(id).title,'widgetUp',id):'')+tool('close',tr("移除")+find(id).title,'widgetPick',id)+'</div>').join('')
  const group=(title,events)=>events.length?'<h3 class="caption">'+title+'</h3><div class="widgetGroup">'+events.map(item).join('')+'</div>':''
  const guide=widget.multi?tr("按点选顺序显示。在桌面上下滑动可看更多。"):tr("选择一个日子，或交给拾日自动选择。")
  const retained=picks.map(find).filter(e=>e.festival&&!holidays.some(h=>h.id===e.id))
  const count=english()?picks.length+' selected':tr("已选")+' '+picks.length+' '+tr("个日子")
  $('widgetChoice').innerHTML='<p>'+guide+'</p>'+
    btn('widgetAuto',icon('sparkle',22)+`<span class="itemText"><strong>${tr("自动选择")}</strong><small>${tr("置顶优先，其次按日期远近")}</small></span>`+check(automatic),'item widgetAuto'+(automatic?' chosen':''))+
    (widget.multi?'<div class="orderHeading"><strong>'+(automatic?tr("自动选择"):count)+'</strong>'+
      (picks.length>1?btn('widgetOrder',ordering?tr("收起"):tr("调整顺序"),'link'):'')+'</div>':'')+
    (selected&&picks.length>1?'<div class="orderBox">'+selected+'</div>':'')+
    group(tr("我的日子"),data.events.filter(e=>!e.archived))+
    group(tr("常用节日"),holidays.filter(h=>picks.includes(h.id)||!customized(h)).concat(retained))
  const save=$('sheet').querySelector('[data-do=saveWidget]')
  save.disabled=!automatic&&!picks.length
}
function widgetPick(id,up=false){
  const index=picks.indexOf(id)
  automatic=false
  if(up&&index>0){
    picks.splice(index,1);picks.splice(index-1,0,id)
  }else if(index>=0)picks.splice(index,1)
  else if(widget.multi)picks.push(id)
  else picks=[id]
  if(picks.length<2)ordering=false
  widgetChoice()
}
function saveWidget(){
  if(!automatic&&!picks.length)return toast(tr("请先选择日子"))
  const style={...widget.style}
  if(widget.history)style.mode=backgroundMode()
  if(style.mode!=='image'){delete style.scene;delete style.photo}
  if(style.scene==='photo'&&style.photo?.startsWith('data:')){
    style.photo=host.storePhoto(style.photo.split(',')[1])
    if(!style.photo)return toast(tr("照片保存失败，请检查可用空间"))
  }
  if(!host.saveWidget(widget.id,JSON.stringify(picks),JSON.stringify(style)))return toast(tr("保存失败，请检查桌面小组件是否还在"))
  if(!widgetId){widgetSettings();toast(tr("小组件已更新"))}
}
