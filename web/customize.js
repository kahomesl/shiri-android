'use strict'

// Older WebViews must be able to register covers before saved dates are loaded.
if(!Object.hasOwn)Object.hasOwn=(object,key)=>Object.prototype.hasOwnProperty.call(object,key)

const scenes={
  sea:'海风',dusk:'暮色',mint:'青山',ink:'墨江',sakura:'樱花列车',paper:'月满',
  garden:'柠檬花园',postcard:'阳光小镇',cake:'许愿时刻',aurora:'极光',orbit:'星际漫游',
  whale:'鲸落星海',pixel:'像素之城',fireworks:'烟花夜',vinyl:'黑胶唱片',photo:'相册照片',
  festNewYear:'跨年烟火',festSpring:'新春纳福',festLantern:'元宵花灯',festLabor:'劳动之光',
  festDragon:'端午竞渡',festQixi:'七夕鹊桥',festMoon:'中秋望月',festNational:'金秋国庆',
  festEve:'除夕团圆',festLaba:'暖冬腊八',festLittle:'糖瓜迎春',festSouth:'年糕迎福',
  festLongtaitou:'二月龙吟',festQingming:'清明新绿',festChongyang:'重阳登高',festWinter:'冬至初雪',
  festValentine:'心心相印',festWomen:'自在绽放',festTree:'春芽初生',festMother:'温暖怀抱',
  festKids:'童心飞扬',festFather:'肩上的风',festTeacher:'桃李书香',festChristmas:'平安圣诞',
  festStar:'伯利恒之星',festAshes:'圣灰',festPalms:'棕榈枝',festCross:'受难日',
  festEaster:'复活之晨',festAscension:'升天节',festPentecost:'五旬节',festDomes:'金顶圣诞',
  festTheophany:'主显节',festCleanMonday:'净周一',festPascha:'复活红蛋',festHijri:'伊历新年',
  festAshura:'阿舒拉日',festRamadan:'斋月灯火',festFitr:'开斋节',festArafah:'阿拉法特日',
  festAdha:'宰牲节',
  bandwagon:'搬瓦工',racknerd:'RackNerd',vmiss:'VMISS',
  letters:'纸短情长',grad:'毕业晴空',piggy:'存钱罐',exam:'逢考必过',boarding:'即刻启程',
  sunCat:'猫与晴窗',latte:'一杯拿铁',bakery:'黄油晨光',headset:'私人电台',camp:'松林夜话',
  cosmoCat:'星际来客',chateau:'云端城堡',railNight:'星夜列车',spaceman:'摘星之旅',medusa:'水母之梦',
  biplane:'云端来信',summit:'雪峰初照',balloon:'彩球漫游',dunes:'大漠驼铃',lagoon:'椰影浅滩',
  panda:'竹间小憩',koi:'双鲤戏水',crane:'松鹤流云',canal:'烟雨江南',plum:'寻梅踏雪',
  tulip:'郁金香束',sunflower:'向阳而生',wisteria:'紫藤花雨',maple:'霜染红枫',lotus:'荷塘月色'
}
const sceneGroups={
  '日光旅行':['sea','dusk','mint'],'东方画意':['ink','sakura','paper'],
  '缤纷小品':['garden','postcard','cake'],'星空与海':['aurora','orbit','whale'],
  '城市节拍':['pixel','fireworks','vinyl'],
  'VPS 主机':['bandwagon','racknerd','vmiss'],
  '人生时刻':['letters','grad','piggy','exam','boarding'],
  '日常小确幸':['sunCat','latte','bakery','headset','camp'],
  '奇幻星夜':['cosmoCat','chateau','railNight','spaceman','medusa'],
  '山海旅行':['biplane','summit','balloon','dunes','lagoon'],
  '中式雅韵':['panda','koi','crane','canal','plum'],
  '四季花园':['tulip','sunflower','wisteria','maple','lotus'],
  '岁时节日':['festNewYear','festSpring','festLantern','festLabor','festDragon','festQixi','festMoon','festNational',
    'festEve','festLaba','festLittle','festSouth','festLongtaitou','festQingming','festChongyang','festWinter',
    'festValentine','festWomen','festTree','festMother','festKids','festFather','festTeacher','festChristmas'],
  '信仰节日':['festStar','festAshes','festPalms','festCross','festEaster','festAscension',
  'festPentecost','festDomes','festTheophany','festCleanMonday','festPascha','festHijri',
  'festAshura','festRamadan','festFitr','festArafah','festAdha']
}
if(typeof serviceCovers!=='undefined'){
  for(const [group,keys] of Object.entries(serviceGroups)){
    const added=[]
    for(const key of keys){
      const scene=serviceCovers[key]
      if(Object.hasOwn(scenes,scene))continue
      scenes[scene]=serviceIcons[key][0]
      added.push(scene)
    }
    sceneGroups[group]=added
  }
}
const linkedScene=motif=>typeof serviceCovers!=='undefined'&&Object.hasOwn(serviceCovers,motif)?serviceCovers[motif]:''
const lightText=new Set(['photo','aurora','orbit','whale','pixel','fireworks','festSpring','festMoon','festNewYear','festQixi'])
const coverInk={sea:'#16395f',dusk:'#683640',mint:'#13534d',ink:'#24383a',sakura:'#563744',paper:'#7d3636',
  garden:'#3c5027',postcard:'#643d26',cake:'#7b3554',vinyl:'#493159',
  festLabor:'#522d27',festNational:'#902828',festDragon:'#104c45',festLantern:'#74351f'}
const textColor=scene=>lightText.has(scene)?'#fff':coverInk[scene]||widgetColors[scene][2]
function coverSrc(e){
  if(e.scene!=='photo')return 'art/'+e.scene+'.svg'
  return e.photo.startsWith('data:')?e.photo:'covers/'+e.photo+'.jpg'
}
function validCover(e){
  if(typeof e.scene!=='string'||!Object.hasOwn(scenes,e.scene))return false
  if(e.followCover!==undefined&&typeof e.followCover!=='boolean')return false
  if(e.followCover&&(typeof e.motif!=='string'||e.scene!==linkedScene(e.motif)))return false
  if(e.scene!=='photo')return e.photo===undefined
  return typeof e.photo==='string'&&(host?/^[0-9a-f]{64}$/.test(e.photo):
    /^data:image\/jpeg;base64,[a-zA-Z0-9+/]+={0,2}$/.test(e.photo))
}
function coverField(){
  $('coverField').innerHTML=btn('covers',`<img src="${coverSrc(draft)}" alt=""><span>${tr(draft.followCover?"自动匹配":"封面")}<small>${tr(scenes[draft.scene])}</small></span>`,'coverInfo',tr("选择封面"))+
    btn('pickPhoto',icon('image',17)+tr("相册"),'album',tr("从相册选图"))+
    btn('covers',tr("全部")+icon('right',14),'moreCovers',tr("全部封面"))
}
let choice='', candidate, returnScroll=0, crop, pickedIcon=false
function openChoices(type,title,content,done='',header=''){
  if(!choice)returnScroll=$('sheet').scrollTop
  choice=type
  $('choices').className=type==='icons'?'iconPicker':''
  $('sheet').hidden=true
  $('choices').hidden=false
  $('choices').innerHTML=`<div class="sheetTop">${tool('left',tr("返回编辑"),'cancelChoice')}<h2>${title}</h2>
    ${done?btn(done,tr("使用"),'save'):'<span></span>'}${header}</div>`+content
  $('choices').scrollTop=0
}
function closeChoices(){
  if(!choice)return
  choice='';crop=null;candidate=null
  $('choices').hidden=true;$('choices').innerHTML=''
  $('sheet').hidden=false;$('sheet').scrollTop=returnScroll
}
// Keep the input and grid nodes in place while the keyboard is open.
const iconTerms=new Map()
const compactIconName=s=>s.normalize('NFKC').toLowerCase().replace(/[\s._'’·/&-]+/g,'').replace(/\+/g,'plus')
function matchesIcon(key,query){
  if(!query)return true
  if(!iconTerms.has(key)){
    const [name,,,,short]=motifs[key]
    const labels=[name,short,...(phrases[name]||[]),...(serviceAliases[key]||'').split(' ')]
    iconTerms.set(key,labels.filter(Boolean).map(compactIconName))
  }
  const terms=iconTerms.get(key)
  if(query==='ai'||query==='x')return terms.includes(query)
  return terms.some(term=>term.includes(query))
}
function filterIcons(value){
  const query=compactIconName(value)
  let total=0
  for(const group of $('choices').querySelectorAll('.iconGroup')){
    let count=0
    for(const b of group.querySelectorAll('[data-do="motif"]')){
      b.hidden=!matchesIcon(b.dataset.value,query)
      if(!b.hidden)count++
    }
    group.hidden=!count
    total+=count
  }
  $('iconEmpty').hidden=total>0
  $('choices').scrollTop=0
}
function iconPicker(){
  const groups=Object.entries(motifGroups)
  const services=draft.subscription||draft.motif.startsWith('svc')
  if(services)groups.sort(([a],[b])=>Number(Object.hasOwn(serviceGroups,b))-Number(Object.hasOwn(serviceGroups,a)))
  const hint=tr("搜索图标名称或别名")
  const search=`<div class="timeSearch iconSearch">${icon('search',18)}
    <input id="iconQuery" type="search" maxlength="64" placeholder="${hint}" aria-label="${hint}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search">
    ${btn('clearIconQuery',icon('close',14),'',tr("清空搜索"))}</div>`
  openChoices('icons',tr("选择图标"),groups.map(([title,keys])=>{
    const brand=Object.hasOwn(serviceGroups,title)
    return `<section class="iconGroup"><h3>${tr(title)}</h3><div class="${brand?'brandGrid':'motifs'}">${keys.map(k=>{
      const name=tr(motifs[k][0])
      return btn('motif',badge(k)+(brand?'<small>'+esc(name)+'</small>':''),draft.motif===k?'chosen':'',name,k)
    }).join('')}</div></section>`
  }).join('')+`<p id="iconEmpty" role="status" hidden>${tr("没有匹配的图标，试试其他名称")}</p>`,'',search)
  if(!draft.subscription||draft.motif.startsWith('svc'))$('choices').querySelector('.chosen')?.scrollIntoView({block:'center'})
}
function matchIconCover(key){
  const next=linkedScene(key)
  // Older backups have no switch. Only the old subscription placeholder is replaceable.
  const automatic=draft.followCover??(draft.subscription?draft.scene==='piggy':draft.scene==='sea'&&!data.events.some(e=>e.id===draft.id))
  if(!automatic)return
  if(next){
    draft.scene=next
    draft.followCover=true
  }else if(draft.followCover){
    draft.scene=draft.subscription?'piggy':'sea'
    delete draft.followCover
  }
}
const chosenScene=key=>key==='auto'?linkedScene(draft.motif):key
function liveCard(key){
  const scene=chosenScene(key)
  const e={...draft,scene,title:draft.title.trim()||tr("我的日子")}
  return hero(row(e),true)
}
function coverPicker(){
  const match=linkedScene(draft.motif)
  candidate=draft.followCover?'auto':draft.scene
  openChoices('covers',tr("选择封面"),`<div class="liveCard" id="sample">${liveCard(candidate)}</div>
    ${match?btn('scene',`<img alt="" src="art/${match}.svg"><span>${tr("跟随服务图标")}<small>${esc(tr(scenes[match]))}</small></span>`+icon('ok',19),'autoCover'+(candidate==='auto'?' chosen':''),'','auto'):''}
    ${btn('pickPhoto',icon('image',20)+tr("从相册选图")+icon('right',16),'pickPhoto')}
    ${Object.entries(sceneGroups).map(([title,keys])=>`<h3>${tr(title)}</h3>
    <div class="scenes">${keys.map(k=>btn('scene',`<img loading="lazy" alt="" src="art/${k}.svg"><span>${tr(scenes[k])}</span>`,
      candidate===k?'chosen':'',tr(scenes[k]),k)).join('')}</div>`).join('')}`,'applyCover')
}
function selectScene(key){
  candidate=key
  $('choices').querySelectorAll('[data-do=scene]').forEach(b=>b.classList.toggle('chosen',b.dataset.value===key))
  $('sample').innerHTML=liveCard(candidate)
}
function useCover(key,photo){
  draft.scene=chosenScene(key)
  draft.followCover=key==='auto'
  if(key==='photo')draft.photo=photo
  else delete draft.photo
  dirty=true
  closeChoices();coverField()
}
function pickPhoto(){
  if(host){host.pickPhoto();return}
  const file=document.createElement('input')
  file.type='file';file.accept='image/*'
  file.onchange=async()=>{
    if(!file.files.length)return
    const url=URL.createObjectURL(file.files[0])
    try{await cropPhoto(url)}finally{URL.revokeObjectURL(url)}
  }
  file.click()
}
function onPhoto(jpeg){
  return cropPhoto('data:image/jpeg;base64,'+jpeg)
}
async function cropPhoto(src){
  const id=draft?.id,img=new Image()
  img.src=src
  try {await img.decode()}catch{toast(tr("无法识别图片，请换一张"));return}
  const background=sheet==='chooseWidget'&&widget.style.mode==='image'
  if(!background&&(sheet!=='edit'||draft.id!==id))return
  const preview=background?'<div class="hero"><img alt=""></div>':liveCard('sea')
  openChoices('crop',tr("调整照片"),`
    <div class="photoFrame">${preview}</div>
    <p class="cropHint">${tr("拖动照片调整位置，滑动下方滑块缩放")}</p>
    <label class="zoom"><span>${tr("缩放")}</span><input type="range" id="scalePhoto" aria-label="${tr("缩放")}" min="100" max="300" value="100"><span id="zoomValue">100%</span></label>
    <div class="cropActions">${btn('pickPhoto',icon('image',18)+tr("重选照片"),'link')}${btn('resetCrop',tr("重置"),'link')}</div>`,'applyCrop')
  const frame=$('choices').querySelector('.hero')
  frame.className=background?'hero cropList '+widget.kind:'hero photo'
  frame.style.color='#fff'
  const canvas=document.createElement('canvas')
  canvas.width=1440;canvas.height=880
  if(background&&widget.history){
    // Show the centered area the desktop will retain after a cover crop.
    const ratio=widget.width/widget.height/(canvas.width/canvas.height)
    const inset=ratio>1?`${50*(1-1/ratio)}% 0`:`0 ${50*(1-ratio)}%`
    frame.style.setProperty('--history-inset',inset)
  }
  frame.querySelector('img').replaceWith(canvas)
  const base=Math.max(canvas.width/img.naturalWidth,canvas.height/img.naturalHeight)
  crop={img,canvas,base,zoom:1,x:0,y:0}
  const repaint=()=>{
    const {x,y,zoom}=crop,w=img.naturalWidth*base*zoom,h=img.naturalHeight*base*zoom
    const dx=Math.max(0,(w-canvas.width)/2),dy=Math.max(0,(h-canvas.height)/2)
    crop.x=Math.min(dx,Math.max(-dx,x));crop.y=Math.min(dy,Math.max(-dy,y))
    const g=canvas.getContext('2d')
    g.fillStyle='#fff';g.fillRect(0,0,canvas.width,canvas.height)
    g.imageSmoothingQuality='high'
    g.drawImage(img,crop.x-dx,crop.y-dy,w,h)
  }
  let drag
  frame.onpointerdown=ev=>{
    if(drag)return
    frame.setPointerCapture(ev.pointerId)
    drag={id:ev.pointerId,x:ev.clientX,y:ev.clientY,left:crop.x,top:crop.y}
  }
  frame.onpointermove=ev=>{
    if(!drag||drag.id!==ev.pointerId)return
    crop.x=drag.left+(ev.clientX-drag.x)*canvas.width/frame.clientWidth
    crop.y=drag.top+(ev.clientY-drag.y)*canvas.height/frame.clientHeight
    repaint()
  }
  frame.onlostpointercapture=()=>{drag=null}
  $('scalePhoto').oninput=ev=>{
    const zoom=Number(ev.target.value)/100
    crop.x*=zoom/crop.zoom;crop.y*=zoom/crop.zoom;crop.zoom=zoom
    $('zoomValue').textContent=ev.target.value+'%'
    repaint()
  }
  repaint()
}
function resetCrop(){
  $('scalePhoto').value=100
  crop.x=0;crop.y=0
  $('scalePhoto').dispatchEvent(new Event('input'))
}
