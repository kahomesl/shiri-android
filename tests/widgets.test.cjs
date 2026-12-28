const test=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
const {readFileSync}=require('node:fs')
const source=readFileSync(require.resolve('../web/widgets.js'),'utf8')

function configure(multi,initial=[]){
  let saved
  const host={
    configuring:()=>8,
    widgets:()=>JSON.stringify([{id:8,multi,picks:initial}]),
    saveWidget:(id,json)=>{saved={id,picks:JSON.parse(json)};return true}
  }
  const choices={a:{},b:{},c:{},festival1:{},archived:{archived:true}}
  const api=vm.runInNewContext(source+`
    widgetChoice=()=>{}
    chooseWidget(8)
    ;({pick:widgetPick,save:saveWidget})
  `, {window:{Native:host},host,tr:String,find:id=>choices[id],btn:()=>'',tool:()=>'',show:()=>{},esc:()=>'',toast:()=>{}})
  return {pick:api.pick,save:()=>{api.save();return saved}}
}

test('清单按点击顺序保存，支持上移、移除和混选个人日子与节日',()=>{
  const list=configure(true)
  for(const id of ['a','b','festival1','c','b']) list.pick(id)
  list.pick('festival1',true)
  assert.deepEqual(list.save(),{id:8,picks:['festival1','a','c']})
})

test('手选记录失效后须重选，不会意外切换到自动展示',()=>{
  assert.equal(configure(true,['deleted','archived']).save(),undefined)
  assert.deepEqual(configure(true,['archived','b','deleted']).save(),{id:8,picks:['b']})
  assert.equal(configure(true).save(),undefined)
})

test('单日卡默认自动选择，改选后只显示最后选择的一项',()=>{
  assert.deepEqual(configure(false).save(),{id:8,picks:[]})
  const single=configure(false,['a'])
  single.pick('b')
  single.pick('festival1')
  assert.deepEqual(single.save(),{id:8,picks:['festival1']})
})

const styleSource=readFileSync(require.resolve('../web/widget-style.js'),'utf8')
const widgetColors=require('../web/widget-colors.js')
function widgetDraft(kind,style={}){
  const widget={kind,multi:kind.startsWith('List'),style,drafts:{}}
  const api=vm.runInNewContext(styleSource+`
    widgetAppearance=()=>{}
    ;({listLines,widgetMode,widgetColor,paletteFor,widgetImage})
  `,{widget,widgetColors,choice:''})
  return {widget,...api}
}

test('2×2 清单默认六行，宽幅默认四行，指定行数优先',()=>{
  assert.equal(widgetDraft('ListSmall').listLines(),6)
  assert.equal(widgetDraft('ListWide').listLines(),4)
  for(const kind of ['ListSmall','ListWide']){
    for(const lines of [4,5,6])assert.equal(widgetDraft(kind,{lines,font:140}).listLines(),lines)
  }
})

test('切换背景保留行数、透明度和字号，照片只在背景图模式提交',()=>{
  const api=widgetDraft('ListSmall',{lines:6,transparency:25,font:110,base:'#192837'})
  api.widgetMode('image')
  api.widgetImage('photo','01'.repeat(32))
  assert.equal(api.widget.style.base,undefined)
  api.widgetMode('split')
  assert.equal(api.widget.style.base,'#192837')
  assert.equal(api.widget.style.photo,undefined)
  api.widgetMode('image')
  const s=api.widget.style
  assert.equal(s.photo,'01'.repeat(32))
  assert.equal(s.lines,6)
  assert.equal(s.font,110)
  assert.equal(s.transparency,25)
})

test('渐变小图与整张封面跟随日子变化，并保留自定义数字颜色',()=>{
  const api=widgetDraft('Square',{digits:'#ff5500'})
  for (const scene of ['sea','festSpring','photo']) {
    for (const mode of ['cover','full']){
      api.widgetMode(mode)
      const colors=api.paletteFor(mode,scene,api.widget.style)
      assert.equal(colors.base,widgetColors[scene][0])
      assert.equal(colors.digits,'#ff5500')
    }
  }
})

test('所有插画、相册和四类清单背景都有可用于安卓的完整配色',()=>{
  const scenes=require('node:fs').readdirSync(require('node:path').join(__dirname,'../web/art'))
    .filter(file=>file.endsWith('.svg')).map(file=>file.slice(0,-4))
  for(const key of [...scenes,'photo','split','solid','gradient','image']){
    assert.equal(widgetColors[key].length,4)
    for(const color of widgetColors[key])assert.match(color,/^#[a-f0-9]{6}$/)
  }
})

test('逐行封面逐项取图，标题和天数位于图片之外，照片只从本机读取',()=>{
  const {coverStrip}=vm.runInNewContext(styleSource+'\n;({coverStrip})',{
    host:{},widgetColors,esc:String,coverSrc:e=>'covers/'+e.photo+'.jpg'
  })
  const strip=(e,n)=>coverStrip(e,n,{},164,23,13.5,17,1,1)
  const sea=strip({scene:'sea',title:'海边旅行'},7)
  const spring=strip({scene:'festSpring',title:'春节'},0)
  const photo=strip({scene:'photo',photo:'ac'.repeat(32),title:'纪念日'},-520)
  assert.match(sea,/widgets\/art\/sea\.webp/)
  assert.match(spring,/widgets\/art\/festSpring\.webp/)
  assert.match(spring,/今天/)
  assert.match(photo,/covers\/(ac){32}\.jpg/)
  assert.match(photo,/520<span>天前/)
  for(const html of [sea,spring,photo]){
    assert.match(html,/linear-gradient/)
    assert.equal((html.match(/<img /g)||[]).length,1)
  }
})

test('逐行模式全部插画及相册的标题、天数与底色对比度均达 4.5，包含自定义近似色',()=>{
  const {paletteFor}=widgetDraft('ListSmall')
  const lum=color=>color.slice(1).match(/../g).reduce((acc,v,i)=>{
    const c=parseInt(v,16)/255
    return acc+[.2126,.7152,.0722][i]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4)
  },.05)
  for(const scene of Object.keys(widgetColors).filter(k=>!['image','solid','gradient','split'].includes(k))){
    for(const s of [{},{ink:'#ffffff',digits:'#ffffff'},{base:'#777777',ink:'#737373',digits:'#737373'},{base:'#141414',ink:'#141414'}]){
      const p=paletteFor('rowCover',scene,s)
      for(const color of [p.ink,p.digits]){
        const a=lum(p.base),b=lum(color)
        assert(Math.max(a,b)/Math.min(a,b)>=4.5,scene+' '+color)
      }
    }
  }
})

test('玻璃清单的封面只占中间留白，透明背景按每行前景色添加反向柔边',()=>{
  const {coverStrip,widgetHalo}=vm.runInNewContext(styleSource+'\n;({coverStrip,widgetHalo})',{
    data:{language:'en'},host:{},widgetColors,esc:String
  })
  const row=coverStrip({scene:'sea',title:'Trip'},-124,{transparency:35},134,18,10,13,1,1)
  const stops=[...row.matchAll(/(\d+\.\d+)%/g)].map(m=>+m[1])
  assert.equal(stops.length,4)
  assert(stops[0]/100>=1.85/3.53-.001&&stops[3]/100<=1-1/3.53)
  assert.match(row,/124<span>d ago<\/span>/)
  assert.equal(widgetHalo('#ffffff',0),'none')
  assert.match(widgetHalo('#ffffff',60),/#081521/)
  assert.match(widgetHalo('#000000',60),/#ffffff/)
})

test('桌面预览按语言和卡片宽度测算今天、倒数和过去的天数',()=>{
  const data={language:'en'}
  const {widgetCount}=vm.runInNewContext(styleSource+'\n;({widgetCount})',{data})
  const pen={measureText:s=>({width:s.length*60})}
  const text=(n,kind)=>widgetCount(n,kind,pen).label.replace(/<\/?span>/g,'')
  assert.equal(text(0,'list'),'Today')
  assert.equal(text(7,'rowCover'),'7')
  assert.equal(text(1,'single'),'1 day')
  assert.equal(text(2,'single'),'2 days')
  assert.equal(text(-22,'single'),'22d ago')
  assert.equal(text(12,'mini'),'12')
  assert(widgetCount(-22,'rowCover',pen).units<widgetCount(-22,'list',pen).units)
  for(const tag of ['zh-CN','zh-TW']){
    data.language=tag
    assert.equal(text(0,'single'),'今天')
    assert.equal(text(-22,'rowCover'),'22天前')
  }
})

test('背景图和逐行封面可来回预览，两种模式互不覆盖',()=>{
  const style={mode:'image',scene:'photo',photo:'ab'.repeat(32),lines:6,transparency:15,font:105}
  const initial={...style}
  const api=widgetDraft('ListSmall',style)
  api.widgetMode('rowCover')
  assert.equal(style.scene,undefined)
  assert.equal(style.photo,undefined)
  assert.equal(style.lines,6)
  assert.equal(style.transparency,15)
  assert.equal(style.font,105)
  api.widgetMode('image')
  assert.deepEqual(style,initial)
})

test('只有新建的 2×2 清单默认启用逐行封面，旧选择和整图样式不变',()=>{
  function selected(kind,configured,style){
    const host={configuring:()=>4,widgets:()=>JSON.stringify([{id:4,kind,configured,style,multi:true,picks:['a','b']}])}
    return vm.runInNewContext(source+`
      widgetChoice=()=>{}
      chooseWidget(4)
      ;[widget.style.mode,picks.join(',')].join('/')
    `, {window:{Native:host},host,tr:String,btn:()=>'',tool:()=>'',show:()=>{},esc:()=>'',find:()=>({})})
  }
  assert.equal(selected('ListSmall',false,{}),'rowCover/a,b')
  assert.equal(selected('ListSmall',true,{}),'/a,b')
  assert.equal(selected('ListSmall',true,{mode:'image'}),'image/a,b')
  assert.equal(selected('ListWide',false,{}),'/a,b')
})

test('2×2 窄高网格按实宽限制字号，六字名称完整，特长标题保留可读字号',()=>{
  const {fitTitle}=vm.runInNewContext(styleSource+'\n;({fitTitle})',{})
  for(const width of [110,120,134,145,166]){
    const column=width*1.85/3.53-7
    for (const scale of [.75,1,1.4]){
      const normal=width/12.6*scale
      for(const length of [3,4,5,6]){
        const size=fitTitle(normal,width,column,length)
        assert(size*length<column)
        assert(size<=normal)
      }
      assert(fitTitle(normal,width,column,60)>=Math.min(9,width*.067,normal))
    }
  }
})

test('桌面裁切以唯一的最外层背景为准，预览和运行时都不能在内层声明边界',()=>{
  for(const name of ['list','scroll','card','card_mini','history','history_wide','preview_list','preview_six',
      'day','mini','square','wide','history_preview','history_preview_wide']){
    const xml=readFileSync(require.resolve('../android/res/layout/widget_'+name+'.xml'),'utf8')
    const root=xml.slice(0,xml.indexOf('>'))
    assert.equal(xml.match(/android:id="@android:id\/background"/g)?.length,1,name)
    assert.match(root,/android:id="@android:id\/background"/,name)
    assert.match(root,/android:clipToOutline="true"/,name)
    assert.match(root,/android:background="@drawable\//,name)
    assert.match(root,/android:layout_width="match_parent"/,name)
    assert.match(root,/android:layout_height="match_parent"/,name)
  }
})

test('旧桌面单日卡在布局中设对齐方式，不向 RemoteViews 发送 setGravity',()=>{
  for(const [name,gravity] of [['card','start'],['card_mini','center']]){
    const xml=readFileSync(require.resolve('../android/res/layout/widget_'+name+'.xml'),'utf8')
    assert.equal(xml.split('android:gravity="'+gravity+'"').length-1,2)
  }
  const src=readFileSync(require.resolve('../android/src/cn/shiri/app/DayWidget.java'),'utf8')
  assert.doesNotMatch(src,/"setGravity"/)
})

test('清单整块内容在圆角内，滚动到半行与设备像素取整时也不会裁四角',()=>{
  const {listInsets,fitTitle,widgetTextWidth}=vm.runInNewContext(styleSource+'\n;({listInsets,fitTitle,widgetTextWidth})',{})
  for(const h of [100,110,120,134,144,148,158,168,190,196,212,320]){
    for(const w of [110,120,126,134,145,166,314]){
      const radius=Math.min(48,Math.floor(Math.min(w,h)/2))
      const {top,side}=listInsets(h,radius)
      for(const r of [24,28,32,40,radius]){
        // The first visible pixel of a scrolled strip can be a square corner.
        for(const density of [1,1.5,2,2.625,3,3.5,4]){
          const dx=Math.max(0,r*density-Math.round(side*density))
          const dy=Math.max(0,r*density-Math.round(top*density))
          assert(Math.hypot(dx,dy)<r*density)
        }
      }
      const width=w-2*side, textWidth=widgetTextWidth(width), column=textWidth*1.85/3.53-5.5
      for(const lines of [4,5,6]){
        const row=(h-2*top)/lines
        const size=fitTitle(Math.min(width/12.6,row*.48),textWidth,column,6)
        assert(size*6<column)
        if(w>=126&&h>=144) assert(size>=6.25)
      }
    }
  }
})

function historyEditor(kind,style={},clientWidth=360){
  const calls=[],frames=[],width=kind==='HistorySmall'?126:312
  let saved,page,html
  const host={
    configuring:()=>9,
    widgets:()=>JSON.stringify([{id:9,title:'历史上的今天',kind,multi:false,picks:[],width,height:158,style}]),
    historyText:(id,key)=>{assert.equal(id,9);calls.push(JSON.parse(key));return 'YWJj'},
    storePhoto:bytes=>{assert.equal(bytes,'YQ==');return 'aa'.repeat(32)},
    saveWidget:(id,picks,look)=>{saved={id,picks:JSON.parse(picks),style:JSON.parse(look)};return true}
  }
  const sample={parentElement:{clientWidth,style:{}},style:{setProperty(k,v){this[k]=v}}}
  const choice={set innerHTML(value){
    html=value
    sample.children=[{style:{},dataset:{}},{dataset:{}}]
  }}
  const customize=readFileSync(require.resolve('../web/customize.js'),'utf8')
  const api=vm.runInNewContext([customize,source,styleSource,`
    widgetSettings()
    const settings=header()
    chooseWidget(9)
    ;({widget,settings,widgetMode,widgetImage,widgetColor,widgetAppearance,saveWidget,widgetStyleInput})
  `].join('\n'),{window:{Native:host},host,tr:String,widgetColors,esc:String,icon:()=>'',tool:()=>'',sheetTop:()=>'',
    btn:(act,label)=>label,show:(_,text)=>page=text,header:()=>page,
    $:id=>id==='widgetChoice'?choice:id==='widgetSample'?sample:{},requestAnimationFrame:f=>frames.push(f)})
  return {...api,calls,frames,sample,page,html:()=>html,save:()=>{api.saveWidget();return saved},
    change:(appearance,value)=>api.widgetStyleInput({dataset:{appearance},value})}
}

test('配置页首次打开等待 WebView 获得实际尺寸再绘制历史组件',()=>{
  const ui=historyEditor('HistorySmall',{},0)
  assert.equal(ui.calls.length,0)
  ui.sample.parentElement.clientWidth=332
  ui.frames.shift()()
  assert.equal(ui.calls.length,1)
  assert.match(ui.sample.style.cssText,/scale\(1\)/)
})

test('历史组件深色底图自动改用浅色字，手动选色保持原值',()=>{
  const look={mode:'solid',base:'#000000'}
  const auto=historyEditor('HistorySmall',look)
  assert.equal(auto.calls[0].ink,'#ffffff')
  assert.equal(auto.calls[0].digits,'#ffffff')
  const chosen=historyEditor('HistoryWide',{...look,ink:'#333333',digits:'#dedede'})
  assert.equal(chosen.calls[0].ink,'#333333')
  assert.equal(chosen.calls[0].digits,'#dedede')
})

test('历史组件直接编辑外观，无需个人日子，保存与重置均使用渐变色',()=>{
  for(const [kind,count,width] of [['HistorySmall','一条往事',126],['HistoryWide','上下滑动',312]]){
    const ui=historyEditor(kind)
    assert.match(ui.settings,/每日自动更新.*打开日历/)
    assert.equal(ui.widget.appearance,true)
    assert.doesNotMatch(ui.page+ui.html(),/选择日子|每屏显示|跟随首项|日子封面|逐行封面/)
    assert.match(ui.html(),new RegExp(count+'.*打开日历'))
    assert.match(ui.html(),/正文.*年份/)
    assert.match(ui.sample.style.cssText,new RegExp('width:'+width+'px;height:158px'))
    assert.match(ui.sample.children[0].style.background,/linear-gradient\([\d.]+deg,/)
    assert.equal(ui.sample.children[1].src,'data:image/png;base64,YWJj')
    assert.deepEqual(ui.save(),{id:9,picks:[],style:{mode:'gradient'}})
    ui.widgetMode('solid')
    assert.equal(ui.sample.children[0].style.background,widgetColors.solid[0])
    ui.widget.style={}
    ui.widgetAppearance()
    assert.equal(ui.save().style.mode,'gradient')
  }
})

test('历史文字层只跟随正文、年份和字号刷新，拖动透明度不重复生成图片',()=>{
  const ui=historyEditor('HistorySmall')
  ui.change('transparency',100)
  assert.equal(ui.sample.style['--opacity'],0)
  ui.widget.palette='base'
  ui.widgetColor('#233669')
  assert.equal(ui.calls.length,1)
  ui.widget.palette='ink'
  ui.widgetColor('#010203')
  ui.widget.palette='digits'
  ui.widgetColor('#515253')
  ui.change('font',110)
  ui.change('font',120)
  assert.equal(ui.frames.length,1)
  ui.frames.shift()()
  assert.equal(ui.calls.length,4)
  assert.deepEqual(ui.calls.at(-1),{font:120,ink:'#010203',digits:'#515253'})
})

test('历史组件的背景图默认海风，插画和照片可切换，保存照片只提交本地编号',()=>{
  const ui=historyEditor('HistoryWide')
  ui.widgetMode('image')
  assert.doesNotMatch(ui.html(),/跟随首项/)
  assert.match(ui.sample.children[0].style.background,/sea\.svg.*85% center/)
  assert.equal(ui.save().style.scene,'sea')
  ui.widgetImage('photo','data:image/jpeg;base64,YQ==')
  assert.match(ui.sample.children[0].style.background,/data:image\/jpeg;base64,YQ==.*center\/cover/)
  assert.deepEqual(ui.save().style,{mode:'image',scene:'photo',photo:'aa'.repeat(32)})
  ui.widgetImage('ink')
  assert.deepEqual(ui.save().style,{mode:'image',scene:'ink'})
  assert.equal(ui.calls.length,2)
})

test('三种清单外观保留排版参数，独立配色互不污染',()=>{
  const layout={margin:4,spacing:80,curve:45,artWidth:85,lines:6,font:115}
  const {widget,widgetMode,paletteFor}=widgetDraft('ListSmall',{...layout,mode:'rowCover',ink:'#226655'})
  widgetMode('panel')
  assert.deepEqual(widget.style,{...layout,mode:'panel'})
  assert.equal(paletteFor('panel','sea',{base:'#ffffff',ink:'#ffffff'}).ink,'#000000')
  widget.style.base='#213450'
  widgetMode('clear')
  assert.equal(widget.style.base,undefined)
  widget.style.ink='#ffffee'
  widgetMode('rowCover')
  assert.equal(widget.style.ink,'#226655')
  widgetMode('panel')
  assert.equal(widget.style.base,'#213450')
  widgetMode('clear')
  assert.equal(widget.style.ink,'#ffffee')
})

test('额外留白只向内收，窄网格上仍给六行留出高度',()=>{
  const insets=vm.runInNewContext(styleSource+'; listInsets')
  for(const [w,h] of [[110,115],[126,158],[145,148],[165,190],[314,148]]){
    const base=insets(h,48,w,6)
    for(let i=0;i<=8;i++){
      const {top,side}=insets(h,48,w,6,i)
      assert(top>=base.top && side>=base.side)
      assert.equal(top-base.top,side-base.side)
      assert(Math.hypot(48-top,48-side)<48)
      assert(w-2*side>=76 && h-2*top>=72)
    }
  }
})

test('原生预览按每屏行数传递手选顺序，只传日子编号和外观，照片草稿不写入磁盘',()=>{
  const calls=[],sample={parentElement:{clientWidth:340,style:{}},style:{}}
  const host={listPreview:(id,ids,look)=>{calls.push([id,JSON.parse(ids),JSON.parse(look)]);return 'YWJj'}}
  const widget={id:5,kind:'ListSmall',multi:true,width:126,height:158,page:0,
    style:{mode:'panel',margin:2},samples:Array.from({length:8},(_,i)=>({e:{id:String(i),title:'不应传入',alias:'短名',scene:'sea'}}))}
  const draw=vm.runInNewContext(styleSource+';drawWidgetPreview',{host,widget,widgetColors,$:()=>sample,
    document:{createElement:()=>({getContext:()=>({})})}})
  draw()
  assert.match(sample.innerHTML,/class="nativeRows".*data:image\/png;base64,YWJj/)
  assert.deepEqual(calls[0],[5,['0','1','2','3','4','5'],{mode:'panel',margin:2,lines:6}])
  widget.page=1
  widget.style={mode:'rowCover',lines:6,photo:'data:image/jpeg;base64,YQ=='}
  draw()
  assert.deepEqual(calls[1],[5,['6','7'],{mode:'rowCover',lines:6}])
  widget.sixInsets=[7,16]
  draw()
  assert.equal(calls[2][2].scrolling,true)
  assert.match(sample.style.cssText,/height:110px/)
  widget.samples.length=6
  widget.page=0
  draw()
  assert.equal(calls[3][2].scrolling,undefined)
  assert.match(sample.style.cssText,/height:126px/)
})

test('华为设备识别、鸿蒙版本边界与旧桌面的不完整尺寸',t=>{
  const {execFileSync}=require('node:child_process')
  const {mkdtempSync,rmSync}=require('node:fs')
  const {join}=require('node:path')
  const output=mkdtempSync(join(require('node:os').tmpdir(),'shiri-huawei-'))
  t.after(()=>rmSync(output,{recursive:true,force:true}))
  execFileSync('javac',['--release','11','-d',output,
    join(__dirname,'../android/src/cn/shiri/app/HuaweiLayout.java'),join(__dirname,'HuaweiLayoutCheck.java')])
  execFileSync('java',['-ea','-cp',output,'cn.shiri.app.HuaweiLayoutCheck'])
})

test('华为 2×2 只在六行时使用原生留白，三星保留 48dp 圆角基线和原有间距',()=>{
  const inset=vm.runInNewContext(styleSource+';listInsets')
  const pair=r=>[r.side,r.top]
  assert.deepEqual(pair(inset(110,48,110,6,0)),[15,15])
  for(const [w,h] of [[110,110],[124,150],[144,128],[154,180],[180,210]]){
    const y=Math.max(11,Math.min(18,Math.round(h*.1)))
    const x=Math.ceil(36-Math.sqrt(35**2-(36-y)**2))
    for(const lines of [4,5,6]){
      for(const margin of [0,2,4,8]){
        const before=inset(h,48,w,lines,margin)
        const after=inset(h,48,w,lines,margin,[x,y])
        if(lines<6)assert.deepEqual(pair(after),pair(before))
        else{
          assert(Math.hypot(36-after.side,36-after.top)<36)
          assert(after.side>=x && after.top>=y)
          assert(h-2*after.top>=72 && w-2*after.side>=76)
          if(!margin)assert((h-2*y)*(w-2*x)>(h-2*before.top)*(w-2*before.side))
        }
      }
    }
  }
})
