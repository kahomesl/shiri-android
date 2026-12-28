'use strict'

const colorKeys=['base','accent','ink','digits']
const backgroundMode=()=>widget.style.mode||(widget.history?'gradient':widget.multi?'split':'cover')
const listLines=()=>widget.style.lines??(widget.kind==='ListSmall'?6:4)
const sliderFill=(value,min,max)=>100*(value-min)/(max-min)+'%'
const swatches=['#ffffff','#f6e6cf','#f4bd68','#e17e69','#d64b5e','#bd619a','#7357bb','#3566c7',
  '#e7eef8','#b7dfdc','#499a87','#137975','#384f73','#232d46','#172234','#000000']

function widgetTab(tab){
  widget.appearance=tab==='style'
  $('sheet').scrollTop=0
  $('sheet').querySelectorAll('[data-do=widgetTab]').forEach(b=>b.classList.toggle('selected',b.dataset.value===tab))
  widget.page=0
  if(widget.appearance)widgetAppearance()
  else widgetChoice()
}

function previewRows(){
  const mine=data.events.filter(e=>!e.archived)
  let list=picks.map(find).filter(Boolean)
  if(!list.length){
    list=(!data.events.length&&data.holidays?holidays:mine).map(e=>row(e))
    return list.sort((a,b)=>Number(b.e.pinned)-Number(a.e.pinned)||Number(a.n<0)-Number(b.n<0)||Math.abs(a.n)-Math.abs(b.n))
  }
  return list.map(e=>row(e))
}

function widgetMode(mode){
  const current=backgroundMode()
  if(current===mode)return
  const key=m=>m==='full'?'cover':m
  const colors={}
  for(const k of [...colorKeys,'scene','photo']){
    if(widget.style[k])colors[k]=widget.style[k]
    delete widget.style[k]
  }
  widget.drafts[key(current)]=colors
  Object.assign(widget.style,widget.drafts[key(mode)],{mode})
  widget.palette=''
  widgetAppearance()
}
function widgetLuminance(hex){
  const [r,g,b]=hex.slice(1).match(/../g).map(pair=>{
    const v=parseInt(pair,16)/255
    return v<=.04045?v/12.92:((v+.055)/1.055)**2.4
  })
  return .2126*r+.7152*g+.0722*b
}
function readableOn(base,requested){
  const bg=widgetLuminance(base)+.05,fg=widgetLuminance(requested)+.05
  if(Math.max(bg,fg)>=4.5*Math.min(bg,fg))return requested
  return bg>.229?'#000000':'#ffffff'
}

function paletteFor(mode,scene,style,history=false){
  const follow=['cover','full','rowCover'].includes(mode)
  const colors=widgetColors[follow?scene:mode]||widgetColors.solid
  const p=Object.fromEntries(colorKeys.map((k,i)=>[k,style[k]||colors[i]]))
  if(mode==='rowCover'||mode==='panel'){
    p.ink=readableOn(p.base,p.ink)
    p.digits=readableOn(p.base,p.digits)
  }else if(history){
    const bg=mode==='gradient'?'#'+[1,3,5].map(i=>Math.floor((parseInt(p.base.slice(i,i+2),16)+parseInt(p.accent.slice(i,i+2),16))/2).toString(16).padStart(2,'0')).join(''):p.base
    if(!style.ink)p.ink=readableOn(bg,p.ink)
    if(!style.digits)p.digits=readableOn(bg,p.digits)
  }
  return p
}

function widgetAppearance(){
  const {style:s,multi,history}=widget, mode=backgroundMode()
  const types=history?{gradient:tr("渐变色"),solid:tr("纯色"),image:tr("背景图")}:
    multi?{rowCover:tr("逐行封面"),panel:tr("一体玻璃"),clear:tr("极简透明"),split:tr("双色分栏"),image:tr("背景图"),solid:tr("纯色"),gradient:tr("渐变色")}:
    {cover:tr("渐变小图"),full:tr("整张封面"),solid:tr("纯色"),gradient:tr("渐变色")}
  if(history&&mode==='image'&&(!s.scene||s.scene==='first'))s.scene='sea'
  widget.samples=history?[]:previewRows()
  const colors=paletteFor(mode,widget.samples[0]?.e.scene||'sea',s,history)
  const fields={base:mode==='image'?tr("遮罩色"):mode==='gradient'?tr("起始色"):mode==='split'?tr("标题底色"):tr("背景色")}
  if(mode==='split'||mode==='gradient')fields.accent=mode==='split'?tr("数字底色"):tr("结束色")
  Object.assign(fields,history?{ink:tr("正文"),digits:tr("年份")}:{ink:tr("文字"),digits:tr("数字")})
  if(mode==='clear')delete fields.base
  const key=widget.palette
  const pages=multi?Math.ceil(widget.samples.length/listLines()):1
  widget.page=Math.max(0,Math.min(widget.page||0,pages-1))
  const paging=pages<=1?'':'<div class="widgetPaging">'+
    btn('widgetPage',icon('left',17),'',tr('前一屏'),(widget.page+pages-1)%pages)+
    '<span>'+(widget.page+1)+' / '+pages+'</span>'+
    btn('widgetPage',icon('right',17),'',tr('后一屏'),(widget.page+1)%pages)+'</div>'
  const slider=(k,title,min,max,value,step=5)=>`<label class="widgetSlider"><b>${title}</b><output id="value-${k}">${value}${k==='margin'?' dp':'%'}</output>
    <input type="range" aria-label="${title}" data-appearance="${k}" min="${min}" max="${max}" step="${step}" value="${value}" style="--fill:${sliderFill(value,min,max)}"></label>`
  $('widgetChoice').innerHTML=`<div class="wallpaper"><div id="widgetSample">${history?`<i class="sampleImage historyBg"></i><img class="sampleHistory" alt="${tr("历史上的今天预览")}">`:''}</div>${paging}</div>
    ${history?`<p class="widgetHint">${widget.kind==='HistorySmall'?tr("每天自动更新一条往事。轻点打开日历，查看当天全部记录。"):tr("每天自动更新。上下滑动查看全部往事，轻点条目打开日历。")}</p>`:''}
    ${!automatic&&!picks.length?`<p class="widgetHint">${tr("这是示例预览。请在「选择日子」中勾选要显示的日子。")}</p>`:''}
    ${multi?`<div class="widgetLines"><b>${tr("每屏显示")}</b><div>${[4,5,6].map(n=>btn('widgetLines',n+` ${tr("行")}`,listLines()===n?'chosen':'','',n)).join('')}</div></div>`:''}
    <div class="widgetHead"><h3>${tr("背景")}</h3>${btn('resetWidget',tr("恢复默认"),'link')}</div>
    <div class="widgetModes${multi?' listModes':''}">${Object.entries(types).map(([k,label])=>btn('widgetMode',label,k===mode?'chosen':'','',k)).join('')}</div>
    ${mode==='panel'?`<p class="widgetHint">${tr("每行保留自己的封面，共用一块半透明玻璃背景。")}</p>`:''}
    ${mode==='clear'?`<p class="widgetHint">${tr("仅显示文字和天数。可以按壁纸明暗更换字色。")}</p>`:''}
    ${mode==='rowCover'?`<p class="widgetHint">${tr("每行跟随日子自己的封面。文字或天数与底色太接近时，会自动调整颜色。")}</p>`:''}
    ${mode==='image'?`<div class="widgetImages">${history?'':btn('widgetImage',tr("跟随首项"),(!s.scene||s.scene==='first')?'chosen':'',tr("跟随首个日子的封面"),'first')}
      ${btn('widgetGallery',s.scene&&s.scene!=='first'&&s.scene!=='photo'?tr(scenes[s.scene]):tr("内置插画"),s.scene&&s.scene!=='first'&&s.scene!=='photo'?'chosen':'',tr("选择背景插画"))}
      ${btn('pickPhoto',icon('image',16)+tr("相册"),s.scene==='photo'?'chosen':'',tr("从相册选择背景"))}</div>`:''}
    ${mode==='cover'||mode==='full'?`<p class="widgetHint">${tr("跟随日子封面，换成相册照片后也会自动更新。")}</p>`:''}
    <div class="widgetPaint">${Object.entries(fields).map(([k,label])=>btn('widgetPalette',
      '<i style="background:'+colors[k]+'"></i>'+label,k===key?'chosen':'',tr("调整")+label,k)).join('')}</div>
    ${key?`<div class="widgetPalette"><div class="colorSwatches">${swatches.map(c=>btn('widgetColor',
      '<i style="background:'+c+'"></i>',c===colors[key]?'chosen':'',c,c)).join('')}</div>
      <div class="widgetHex"><input aria-label="${tr("自定义色值")}" data-appearance="hex" type="text" maxlength="7" spellcheck="false"
        autocomplete="off" value="${colors[key]}" placeholder="#RRGGBB">${btn('widgetColor',tr("自动配色"),'link','','auto')}</div></div>`:''}
    <div class="widgetAdjust">${mode==='clear'?'':slider('transparency',tr("背景透明度"),0,100,s.transparency??(mode==='panel'?15:0))}
    ${slider('font',tr("字体大小"),75,140,s.font??100)}</div>
    ${multi?`<details class="listLayout"${widget.advanced?' open':''}><summary>${tr("清单布局")}</summary>
      <div class="widgetAdjust">${slider('margin',tr("额外留白"),0,8,s.margin??0,1)}
      ${slider('spacing',tr("行间距"),0,200,s.spacing??100,10)}
      ${['rowCover','panel'].includes(mode)?slider('artWidth',tr("封面宽度"),60,100,s.artWidth??100):''}
      ${mode==='clear'?'':slider('curve',tr("圆角程度"),0,100,s.curve??100)}</div>
      </details>`:''}
    <p class="widgetHint">${mode==='clear'?'':tr("透明度仅影响背景。")}${history?tr("长句会自动换行，空间不足时适当缩小字号。"):multi?tr("若桌面仍裁切四角，可增加留白。长标题可在编辑日子时设置桌面简称。"):tr("文字过长时会自动缩小或省略。")}</p>`
  const layout=multi&&$('widgetChoice').querySelector('.listLayout')
  if(layout)layout.ontoggle=()=>{widget.advanced=layout.open}
  drawWidgetPreview()
}

function widgetGallery(){
  openChoices('widgetGallery',widget.history?tr("选择历史背景"):tr("选择清单背景"),Object.entries(sceneGroups).map(([title,keys])=>
    `<h3>${tr(title)}</h3><div class="scenes">${keys.map(k=>btn('widgetImage',
      '<img loading="lazy" alt="" src="art/'+k+'.svg"><span>'+tr(scenes[k])+'</span>',widget.style.scene===k?'chosen':'',tr(scenes[k]),k)).join('')}</div>`).join(''))
}
function widgetImage(scene,photo){
  if(choice)closeChoices()
  widget.style.scene=scene
  if(photo)widget.style.photo=photo
  else delete widget.style.photo
  widgetAppearance()
}
function widgetColor(color){
  if(color==='auto')delete widget.style[widget.palette]
  else widget.style[widget.palette]=color
  widgetAppearance()
}
function widgetStyleInput(t){
  const k=t.dataset.appearance
  if(k==='hex'){
    const valid=/^#?[a-f0-9]{6}$/i.test(t.value)
    t.setAttribute('aria-invalid',String(!valid))
    if(!valid)return
    const value='#'+t.value.replace('#','').toLowerCase()
    widget.style[widget.palette]=value
    $('widgetChoice').querySelector('.widgetPaint .chosen i').style.background=value
    $('widgetChoice').querySelectorAll('.colorSwatches button').forEach(b=>b.classList.toggle('chosen',b.dataset.value===value))
  }else if(['transparency','font','margin','spacing','curve','artWidth'].includes(k)){
    widget.style[k]=Number(t.value)
    t.style?.setProperty('--fill',sliderFill(t.value,t.min,t.max))
    $('value-'+k).textContent=t.value+(k==='margin'?' dp':'%')
  }else return
  if(widget.history&&k==='transparency'){
    $('widgetSample').style.setProperty('--opacity',1-widget.style.transparency/100)
    $('widgetSample').style.setProperty('--halo',widgetHalo(widget.ink,widget.style.transparency))
    return
  }
  if(widget.multi){
    // Avoid rebuilding remote rows once per pointer sample during a slider drag.
    const current=widget, target=$('widgetSample')
    clearTimeout(current.pendingPreview)
    current.pendingPreview=setTimeout(()=>{
      if(widget===current&&target&&target===$('widgetSample'))drawWidgetPreview()
    },55)
    return
  }
  if(widget.history&&k==='font'){
    const current=widget
    if(!current.frame)current.frame=requestAnimationFrame(()=>{
      current.frame=0
      if(widget===current&&$('widgetSample'))drawWidgetPreview()
    })
    return
  }
  drawWidgetPreview()
}

function widgetHalo(color,transparency=0){
  return transparency<=10?'none':'0 .25px 1px '+(widgetLuminance(color)>.18?'#081521db':'#ffffffec')
}

// Use the same units and suffix scaling as the launcher's native TextViews.
function widgetCount(n,kind,pen){
  const english=typeof data!=='undefined'&&data.language==='en'
  const single=kind==='single'||kind==='mini'
  const number=n===0?(english?'Today':'今天'):String(Math.abs(n))
  const suffix=n<0?(english?'d ago':single?' 天前':'天前'):
    n>0&&kind==='single'?(english?n===1?' day':' days':' 天'):''
  const scale=single ? .48 : kind==='rowCover' ? .78 : 1
  const em=s=>pen?pen.measureText(s).width/100:Array.from(s).reduce((v,c)=>v+(c.charCodeAt(0)<128 ? .62 : 1),0)
  const units=1.05*(em(number)+em(suffix)*scale)
  return {units,label:number+(suffix&&scale<1?'<span>'+suffix+'</span>':suffix)}
}

// Match the picture window and column weights in the Android list.
function coverStrip(e,n,s,w,h,font,maxFont,scale,gap,normal=font,pen){
  const {base,ink,digits}=paletteFor('rowCover',e.scene,s)
  const photo=e.scene==='photo'
  const width=Math.max(.36*w,h*1.72)
  const left=w*.62-width*(photo ? .5 : .74)
  const height=width*11/18
  const src=host&&!photo?'widgets/art/'+e.scene+'.webp':coverSrc(e)
  const fade=`linear-gradient(90deg,${base} 52.4%,${base}00 56.5%,${base}00 67.5%,${base} 71.6%)`
  const {units,label}=widgetCount(n,'rowCover',pen)
  const size=Math.min(maxFont,normal+scale,(widgetTextWidth(w)/3.53-3)/units)
  return `<div class="sampleStrip perDay" style="height:${h}px;top:${gap}px;margin-bottom:${2*gap}px;font-size:${font}px;color:${ink};--digits:${digits};--halo:${widgetHalo(ink,s.transparency)};--digit-halo:${widgetHalo(digits,s.transparency)}">
    <i style="background:${base}"><img alt="" src="${src}" style="left:${left}px;top:${(h-height)/2}px;width:${width}px;height:${height}px"><i style="background:${fade}"></i></i>
    <b>${esc(e.title)}</b><b style="font-size:${size}px">${label}</b></div>`
}

// Hosts may keep 8dp of padding on each side after a package update.
const hostTrim=16
const widgetTextWidth=w=>Math.max(w*.8,w-hostTrim)
function fitTitle(normal,width,column,em){
  return Math.min(normal,Math.max(Math.min(9,width*.067),(column-1)/(1.04*Math.max(1,em))))
}

// Use the outer mask and the full viewport, including partially scrolled rows.
function listInsets(height,radius=48,width=130,lines=6,margin=0,sixInsets){
  // Only a Huawei 2×2 list gets native six-row insets. Other sizes retain their original geometry.
  const compact=lines===6&&sixInsets
  const top=compact?compact[1]:Math.min(22,Math.round(height*.14))
  const dy=Math.max(0,radius-top)
  const side=compact?compact[0]:Math.max(3,Math.ceil(radius-Math.sqrt(Math.max(0,(radius-1)**2-dy**2))))
  const extra=Math.min(margin,Math.max(0,Math.floor(Math.min((width-2*side-76)/2,(height-2*top-12*lines)/2))))
  return {top:top+extra,side:side+extra}
}

function imageBackground(src,base){
  return `linear-gradient(90deg,${base}ab,${base}87),url('${coverSrc(src)}') ${src.scene==='photo'?'center':'85% center'}/cover no-repeat ${base}`
}

// The native widget lays out the same text for both the launcher and this preview.
function drawHistoryPreview(sample,mode,{base,accent,ink,digits}){
  const [background,layer]=sample.children
  const style=widget.style
  if(mode!=='image'||background.dataset.base!==base){
    // Match the line from (0,0) to (width,height) used by Android's LinearGradient.
    const angle=90+Math.atan2(widget.height,widget.width)*180/Math.PI
    background.style.background=mode==='image'?imageBackground(style,base):
      mode==='gradient'?`linear-gradient(${angle}deg,${base},${accent})`:base
    background.dataset.base=base
  }
  const key=JSON.stringify({font:style.font??100,ink,digits})
  if(widget.textKey!==key){
    widget.textPng=host.historyText(widget.id,key)
    widget.textKey=widget.textPng?key:null
  }
  if(widget.textPng&&layer.dataset.key!==key){
    layer.src='data:image/png;base64,'+widget.textPng
    layer.dataset.key=key
  }
}

function drawWidgetPreview(){
  const sample=$('widgetSample'), rows=widget.samples, s=widget.style
  const mode=backgroundMode(), scale=(s.font??100)/100
  if(!widget.history&&!rows.length){sample.innerHTML=`<b>${tr("请先选择日子")}</b>`;return}
  const {e:original,n,date}=rows[0]||{}
  const e=original?.alias?{...original,title:original.alias}:original
  const colors=paletteFor(mode,e?.scene,s,widget.history)
  const {base,accent,ink,digits}=colors
  const avail=sample.parentElement.clientWidth-20
  // On a cold launch the WebView can still be waiting for its first layout.
  if(avail<=0){
    requestAnimationFrame(()=>{if($('widgetSample')===sample)drawWidgetPreview()})
    return
  }
  const sized=widget.multi||widget.history
  const outerW=widget.width||(widget.kind.endsWith('Wide')?316:sized?134:widget.kind==='Mini'?75:166)
  const outerH=widget.height||(sized||['Square','Wide'].includes(widget.kind)?144:72)
  const radius=widget.outerRadius??Math.min(48,Math.floor(Math.min(outerW,outerH)/2))
  const edge=Math.min(outerW,outerH)
  const cardRadius=Math.min(edge/2,radius*edge/Math.max(1,edge-hostTrim))
  const {top,side}=widget.multi?listInsets(outerH,radius,outerW,listLines(),s.margin,widget.sixInsets):{top:0,side:0}
  const scrolling=widget.multi&&widget.sixInsets&&listLines()===6&&rows.length>6
  const w=Math.max(24,outerW-2*side),h=Math.max(12,outerH-2*top-(scrolling?hostTrim:0))
  const mini=widget.kind==='Mini'||w<98
  const big=!mini&&h>=88&&(widget.kind!=='DayWidget'||w>=212)
  const wide=big&&(widget.kind==='Wide'||w>=212)
  const zoom=Math.min(widget.multi?1.18:1,avail/outerW,204/outerH)
  sample.parentElement.style.height=(outerH*zoom+32)+'px'
  widget.ink=ink
  sample.style.cssText=`width:${w}px;height:${h}px;position:absolute;transform:scale(${zoom});color:${ink};--digits:${digits};--opacity:${1-(s.transparency??0)/100};--radius:${widget.multi?Math.min(16,Math.min(w,h)*.35)*(s.curve??100)/100:cardRadius}px;--halo:${widgetHalo(ink,s.transparency)};--digit-halo:${widgetHalo(digits,s.transparency)}`
  if(widget.history)return drawHistoryPreview(sample,mode,colors)
  const pen=document.createElement('canvas').getContext('2d')
  pen.font='bold 100px sans-serif'
  let bg=base
  if(mode==='gradient')bg='linear-gradient('+(widget.multi?90:90+Math.atan2(h,w)*180/Math.PI)+'deg,'+base+','+accent+')'
  if(widget.multi){
    if(mode==='split')bg='linear-gradient(90deg,'+base+' 64.9%,'+accent+' 64.9%)'
    const image=mode==='image', inside=image?w-16:w
    const lines=listLines(),rowHeight=h/lines
    const gap=Math.min(4,rowHeight*(lines===4 ? .078 : .06)*(s.spacing??100)/100)
    const maxFont=(rowHeight-2*gap)/1.32
    const normal=Math.min(maxFont,Math.min(16,w/12.6,rowHeight*.48)*scale)
    const textWidth=widgetTextWidth(inside)
    const titleWidth=mode==='rowCover'?textWidth*1.85/3.53-5.5:textWidth*1.85/2.85-(image?3:10)
    const src=!s.scene||s.scene==='first'?e:s
    const back=image?`<i class="sampleImage" style="background:${imageBackground(src,base)}"></i>`:''
    const start=(widget.page||0)*lines
    const page=rows.slice(start,start+lines)
    if(host?.listPreview){
      // Background photos can be unsaved drafts. Keep that layer local to this editor.
      const look={...s,mode,lines}
      if(scrolling)look.scrolling=true
      delete look.photo
      delete look.scene
      const png=host.listPreview(widget.id,JSON.stringify(page.map(r=>r.e.id)),JSON.stringify(look))
      if(png){
        sample.innerHTML=back+'<img class="nativeRows" alt="" src="data:image/png;base64,'+png+'">'
        return
      }
    }
    if(mode==='clear')sample.style.setProperty('--opacity',0)
    if(image||mode==='clear')bg='transparent'
    sample.innerHTML=back+page.map(({e,n})=>{
      if(e.alias)e={...e,title:e.alias}
      const em=pen.measureText(e.title).width/100
      if(e.festival&&e.shortEn&&english()&&em*Math.min(9,normal)*1.04>titleWidth-1)e={...e,title:e.shortEn}
      const font=fitTitle(normal,textWidth,titleWidth,pen.measureText(e.title).width/100)
      if(mode==='rowCover'||mode==='panel')return coverStrip(e,n,s,w,rowHeight-2*gap,font,maxFont,scale,gap,normal,pen)
      const {units,label}=widgetCount(n,'list',pen)
      return `<div class="sampleStrip${image?' onImage':''}" style="height:${rowHeight-2*gap}px;top:${gap}px;margin-bottom:${2*gap}px;font-size:${font}px">
        <i style="background:${bg}"></i><b>${esc(e.title)}</b><b style="font-size:${Math.min(maxFont,normal+scale,(textWidth*.35-3)/units)}px">${label}</b></div>`
    }).join('')
    return
  }
  const fade=mode==='cover'
  if(fade||mode==='full'){
    const shade=mini?'180deg,'+base+(fade?'41':'14')+','+base+(fade?'f0':'a0'):
      '90deg,'+base+(fade?(w<h*1.4?' 20%':' 2.86%'):(e.scene==='photo'?'be':'80')+' 10%')+','+base+'00 '+(fade?(w<h*1.4?'91.43%':'71.43%'):'86%')
    bg=`linear-gradient(${shade}),url('${coverSrc(e)}') ${e.scene==='photo'?'center':'85% center'}/cover no-repeat`
  }
  const pad=mini?Math.min(8,w*.13):big?Math.min(wide?21:16,h*.13):Math.min(15,w*.10)
  const title=mini?Math.min(13,Math.max(10,h/5)):big?Math.min(wide?20:17,h/7):13
  const size=big?Math.min(wide?42:36,h*.265):Math.min(mini?27:22,h*.45)
  const small=big?Math.min(wide?13:12,h*.095):0
  const fit=Math.min(scale,(h-(big?pad:0)-Math.min(h*.2,hostTrim))/((title+size+small)*1.29))
  const {units,label}=widgetCount(n,mini?'mini':'single',pen)
  const space=Math.max(20,w-2*pad-hostTrim)
  const titleFit=Math.max(mini?8:10,space/Math.max(1,pen.measureText(e.title).width*.0105))
  pen.font='100px sans-serif'
  const dateText=data.language==='en'?pretty(date):date.replace(/-/g,'.')
  sample.innerHTML=`<div class="sampleSingle" style="padding:0 ${pad}px ${big?pad:0}px;text-align:${mini?'center':'left'}">
    <i style="background:${base}"><i style="background:${bg};left:${fade&&!mini?'30%':0}"></i></i>
    <b style="font-size:${Math.min(title*fit,titleFit)}px">${esc(e.title)}</b>
    <strong style="font-size:${Math.min(size*fit,(big&&!wide&&fade?w*.64:space)/units)}px">${label}</strong>
    ${big?'<span style="font-size:'+Math.min(small*fit,space/Math.max(1,pen.measureText(dateText).width*.0105))+'px">'+esc(dateText)+'</span>':''}</div>`
}
