const {test}=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
const {webcrypto}=require('node:crypto')
const vm=require('node:vm')

const read=file=>readFileSync(join(__dirname,'..','web',file),'utf8')
// Separate classic scripts, in the shipped order, including the actual date and icon libraries.
const scripts=Array.from(read('index.html').matchAll(/<script[^>]+src="([^"]+)"/g),
  ([,filename])=>new vm.Script(read(filename),{filename}))
const empty={version:1,language:'zh-CN',festivalSet:'cn',holidays:false,theme:'auto',order:'near',events:[]}
const example={id:'a'.repeat(24),title:'云盘',group:'工作',note:'',date:'2026-01-31',scene:'sea',motif:'svcBaidupan',
  repeat:'month',lunar:false,lead:1,time:'09:00',pinned:false,archived:false}
const subscription={currency:'CNY',amount:999,url:'',index:0,auto:false}

function app(initial=empty,widgetId=0,legacy=false){
  const nodes={},handlers={},noop=()=>{}
  const state={saved:initial,writes:0,finished:0,disabled:0,displayWrites:0,classes:{},style:{}}
  const queue=[],timers=new Map(), motion={matches:false,addEventListener:(_,fn)=>{motion.change=fn}}
  // Flush only input debounce timers. Never advance the daily clock or toast timers.
  const flush=()=>{
    let fired=0
    for(const [fn,ms] of [...timers])if(ms<1000&&timers.delete(fn)){fn();fired++}
    return fired
  }
  const Native={load:()=>JSON.stringify(initial),isDark:()=>false,appearance:noop,notificationsEnabled:()=>true,
    animationsEnabled:()=>state.animations!==false,
    saveDisplay:raw=>{if(state.fail)return false;state.displayWrites++;return Native.save(raw)},
    configuring:()=>widgetId,disableBackup:()=>state.disabled++,
    widgets:()=>JSON.stringify([{id:widgetId,kind:'ListSmall',multi:true,configured:false,style:{},picks:[]}]),
    saveWidget:(id,picks,style)=>{state.widget={id,picks:JSON.parse(picks),style:JSON.parse(style)};return true},
    save:raw=>{state.saved=JSON.parse(raw);state.writes++;return true},finishImport:()=>state.finished++}
  const get=id=>nodes[id]??={id,value:'',style:{},focus:noop,scrollIntoView:noop,classList:{add:noop,remove:noop},
    querySelector:get,querySelectorAll:()=>[],showModal(){this.open=true},close(){this.open=false}}
  get('widgetSample').parentElement={clientWidth:0}
  const document={getElementById:get,querySelector:get,addEventListener:(type,fn)=>{handlers[type]=fn},
    createElement:()=>({remove:noop}),head:{appendChild:el=>queue.push(el)},
    body:get('body'),documentElement:{classList:{toggle:(k,v)=>{state.classes[k]=v}},
      style:{setProperty:(k,v)=>{state.style[k]=v}}}}
  const context=vm.createContext({document,URL,window:{Native,scrollTo:noop},crypto:webcrypto,
    setTimeout:(fn,ms)=>{timers.set(fn,ms);return fn},clearTimeout:fn=>timers.delete(fn),
    requestAnimationFrame:noop,matchMedia:q=>q.includes('reduced-motion')?motion:{addEventListener:noop}})
  const run=code=>vm.runInContext(code,context)
  run(`const Clock=Date
    Date=class extends Clock{
      static now(){return new Clock('2027-01-18T08:30').getTime()}
      constructor(...args){super(...(args.length?args:[Date.now()]))}
    }`)
  if(legacy)run('Object.hasOwn=undefined; String.prototype.replaceAll=undefined')
  for(const script of scripts)script.runInContext(context)
  assert.equal(run('readError'),false)
  const click=(action,value='')=>{
    const button={dataset:{do:action,value:String(value)}}
    handlers.click({target:{closest:()=>button}})
    return button
  }
  const load=(file,fail=false)=>{
    const el=queue.shift()
    assert.equal(el?.src,file)
    if(fail)return el.onerror()
    vm.runInContext(read(file),context,{filename:file})
    el.onload()
  }
  const input=(value,id='historyQuery')=>{
    const target=get(id)
    target.value=value
    handlers.input({target})
  }
  const change=(id,value)=>{
    const target=get(id)
    if(typeof value==='boolean')target.checked=value
    else target.value=value
    handlers.change({target})
  }
  const preview=d=>context.onBackup(JSON.stringify(d))
  const swipe=panel=>{
    const target={closest:selector=>selector==='#'+panel+' .sheetTop'?{setPointerCapture:noop}:null}
    handlers.pointerdown({target,isPrimary:true,pointerId:1,clientY:0})
    handlers.pointermove({pointerId:1,clientY:120})
    handlers.pointerup({type:'pointerup',pointerId:1,clientY:120})
  }
  return {click,change,get,preview,state,run,queue,load,input,flush,motion,swipe}
}

test('旧版 WebView 缺少 hasOwn 和 replaceAll 时仍可显示日子和订阅',()=>{
  const {click,get}=app({...empty,events:[{...example,subscription}]},0,true)
  assert.match(get('results').innerHTML,/云盘/)
  click('go','subscriptions')
  assert.match(get('page').innerHTML,/云盘/)
})

test('订阅从创建、改价到月底续费只更新同一条日子，取消及转回普通日子保留原记录',()=>{
  const {click,change,run,state,get}=app()
  click('go','subscriptions');click('newBill')
  change('title','会员');change('date','2027-01-31')
  click('menu','billCurrency');click('menuPick',run("Billing.currencies.indexOf('USD')"))
  assert.equal(get('billCurrency').querySelector('span').textContent,'USD')
  change('billURL','example.com/manage');change('billAmount','0')
  click('motifs');click('motif','svcNetflix');click('save')
  assert.equal(state.writes,0)
  change('billAmount','1.15');click('save')
  const first=state.saved.events[0]
  assert.deepEqual(first.subscription,{amount:115,currency:'USD',url:'https://example.com/manage',auto:false,index:0})
  assert.equal(first.motif,'svcNetflix')
  assert.match(get('page').innerHTML,/USD 1\.15/)
  const id=first.id
  click('detail',id);click('edit')
  change('billAuto',true)
  click('menu','billCurrency');click('menuPick',run("Billing.currencies.indexOf('JPY')"))
  assert.equal(run('draft.subscription.currency'),'JPY')
  click('close');click('dialogAccept')
  assert.equal(run('data.events[0].subscription.currency'),'USD')
  assert.equal(run('data.events[0].subscription.auto'),false)
  click('detail',id);click('edit')
  change('title',first.title);get('billCurrency').value='USD';change('billAmount','2.29');click('save')
  assert.equal(state.saved.events[0].subscription.amount,229)
  click('detail',id)
  click('paid')
  assert.match(get('picker').innerHTML,/USD 2\.29.*下次续费.*仅更新日期，不会付款。/s)
  click('menuClose');click('dialogAccept')
  assert.equal(state.saved.events[0].subscription.index,0)
  click('paid');click('dialogAccept');click('dialogAccept')
  assert.equal(state.writes,3)
  assert.equal(state.saved.events[0].subscription.index,1)
  assert.equal(run('occurrence(data.events[0])'),'2027-02-28')
  click('goDays')
  assert.deepEqual(state.saved.events.map(e=>e.id),[id])
  assert.equal(get('results').innerHTML.split('data-value="'+id+'"').length,2)
  click('detail',id);click('detach')
  assert.match(get('picker').innerHTML,/caution/)
  click('menuClose')
  assert.equal(state.saved.events[0].subscription.index,1)
  click('detach');click('dialogAccept')
  const plain={...first,date:'2027-02-28',repeat:'none'}
  delete plain.subscription
  assert.deepEqual(state.saved.events,[plain])
})

test('试切自动续费不跳过逾期账单，转回普通日子保留当天补提醒',()=>{
  const due={...example,id:'b'.repeat(24),date:'2027-01-19',subscription,lead:3,onceOn:'2027-01-19'}
  const {click,change,run}=app({...empty,events:[{...example,subscription},due]})
  click('detail',example.id);click('edit')
  change('billAuto',true)
  assert.equal(run('billDate(draft)'),'2027-01-31')
  change('billAuto',false)
  assert.equal(run('billDate(draft)'),example.date)
  click('close');click('dialogAccept')
  click('detail',due.id)
  const before=run('reminderPlan(find(current)).next')
  assert.ok(Number.isFinite(before))
  click('detach');click('dialogAccept')
  assert.equal(run('find(current).subscription'),undefined)
  assert.equal(run('reminderPlan(find(current)).next'),before)
})

test('未保存的表单下拉后先确认，下拉取消与系统返回均保留草稿，确认才关闭',()=>{
  const {click,change,get,run,swipe,state}=app()
  click('new');change('title','<保留草稿>')
  swipe('sheet')
  const picker=get('picker')
  assert.equal(picker.open,true)
  assert.match(picker.innerHTML,/caution.*&lt;保留草稿&gt;/s)
  assert.equal(get('sheet').style.transform,'')
  swipe('picker')
  assert.equal(picker.open,false)
  assert.equal(picker.style.transform,'')
  assert.equal(run('onBack()'),true)
  assert.equal(picker.open,true)
  assert.equal(run('onBack()'),true)
  assert.equal(picker.open,false)
  assert.equal(run('sheet'),'edit')
  assert.equal(run('dirty && draft.title'),'<保留草稿>')
  click('close');click('dialogAccept')
  assert.equal(run('sheet'),'')
  assert.equal(run('dirty'),false)
  assert.equal(state.writes,0)
})

test('过期提醒取消后保留全部提醒，确认后仅保存一次并清除提醒',()=>{
  const {click,change,run,state,get}=app()
  click('new');change('title',' 上周出行 ');change('date','2027-01-10')
  click('lead',0);click('lead',3)
  const draft=run('JSON.stringify(draft)')
  click('save')
  assert.match(get('picker').innerHTML,/关闭提醒并保存/)
  click('menuClose')
  assert.equal(state.writes,0)
  assert.equal(run('sheet'),'edit')
  assert.equal(run('JSON.stringify(draft)'),draft)
  assert.equal(run('reminderDays(draft).join()'),'0,3')
  click('save');click('dialogAccept');click('dialogAccept')
  assert.equal(state.writes,1)
  assert.equal(state.saved.events[0].title,'上周出行')
  assert.equal(state.saved.events[0].lead,-1)
  assert.equal(state.saved.events[0].extraLeads,undefined)
})

test('删除与关闭自动备份均需确认，返回或重复触发都不会多执行一次',()=>{
  const {click,get,state,run}=app({...empty,events:[{...example,title:'工作<年费>'}]})
  click('detail',example.id);click('trash')
  assert.match(get('picker').innerHTML,/caution.*工作&lt;年费&gt;/s)
  run('onBack()');click('dialogAccept')
  assert.equal(run('sheet'),'detail')
  assert.equal(state.writes,0)
  click('trash');click('dialogAccept');click('dialogAccept')
  assert.equal(state.writes,1)
  assert.deepEqual(state.saved.events,[])
  run('host.backupStatus=()=>JSON.stringify({enabled:true})')
  click('backups');click('disableBackup')
  assert.match(get('picker').innerHTML,/caution.*已保存的备份将保留/s)
  click('menuClose')
  assert.equal(state.disabled,0)
  click('disableBackup');click('dialogAccept');click('dialogAccept')
  assert.equal(state.disabled,1)
})

test('普通月末日子转订阅，保留提醒、原始日期和小组件引用，归档后停止统计',()=>{
  const {click,change,state,run}=app({...empty,events:[example]})
  click('go','subscriptions');click('pickExisting');click('convert',example.id)
  change('title',example.title);change('billCurrency','CNY');change('billAmount','12');click('save')
  assert.equal(state.saved.events.length,1)
  assert.deepEqual(state.saved.events[0],{...example,subscription:{...subscription,amount:1200,index:12}})
  click('detail',example.id);click('paid');click('dialogAccept')
  assert.equal(run('billDate(data.events[0])'),'2027-02-28')
  click('detail',example.id);click('paid');click('dialogAccept')
  assert.equal(run('billDate(data.events[0])'),'2027-03-31')
  click('detail',example.id);click('move')
  assert.equal(run('Billing.summary(data.events,today).rows.length'),0)
  assert.equal(run('available(data.events[0].id)'),false)
})

test('服务图标在图标库及旧备份中可用，分组唯一、引用静态本地文件并等比显示',()=>{
  const {run,click,get}=app()
  const icons=run('serviceIcons')
  const keys=Object.values(run('serviceGroups')).flat()
  assert.deepEqual(keys.sort(),Object.keys(icons).sort())
  assert.match(read('style.css'),/\.serviceBadge img\s*\{[^}]*object-fit:\s*contain/)
  assert.ok(keys.length>=40)
  click('newBill');click('motifs')
  for(const key of keys){
    const [name,color,path,size]=icons[key]
    assert.match(path,/^brands\/[a-z0-9]+\.svg$/)
    assert.match(color,/^#[a-f0-9]{6}$/i)
    assert.ok(name&&Number.isInteger(size)&&size>0&&size<=100)
    assert.ok(get('choices').innerHTML.includes('data-value="'+key+'"'))
    assert.ok(run('badge('+JSON.stringify(key)+')').includes('width:'+size+'%;height:'+size+'%'))
    const svg=read(path)
    assert.match(svg,/\bviewBox="/)
    assert.doesNotMatch(svg,/<(?:script|foreignObject|image|animate|style)|\bon\w+\s*=|href\s*=|url\((?!#)|@import/i)
  }
  click('motif','svcSpotify')
  assert.equal(get('title').value,'Spotify')
  run("validate({...data,events:Object.keys(serviceIcons).map(motif=>({...blank(),title:'test',motif}))})")
})

test('自定义分类在原面板内输入，取消不改草稿，确认后转义显示且随日子保存',()=>{
  const {get,click,run,state}=app()
  click('new')
  const picker=get('picker'),original=run('draft.group')
  function custom(){
    click('menu','group')
    click('menuPick',picker.innerHTML.match(/data-do="menuPick"/g).length-1)
    assert.match(picker.innerHTML,/id="customGroup"/)
    assert.equal(picker.open,true)
  }
  custom();get('customGroup').value='草稿';run('onBack()')
  assert.equal(run('draft.group'),original)
  assert.equal(run('dirty'),false)
  custom();get('customGroup').value='  影音 <年费>  ';click('menuSave')
  assert.equal(picker.open,false)
  assert.match(get('tags').innerHTML,/影音 &lt;年费&gt;/)
  assert.doesNotMatch(get('tags').innerHTML,/<年费>/)
  assert.equal(state.writes,0)
  get('title').value='会员';click('save')
  assert.equal(state.saved.events[0].group,'影音 <年费>')
})

test('新建桌面清单时只显示匹配模板，返回不退出配置，确认后按原顺序和样式保存',()=>{
  const picks=['festival1',example.id],style={mode:'rowCover',lines:6,artWidth:80,font:85}
  const record={...empty,events:[example],widgetTemplates:[{kind:'ListWide',picks:[],style:{}},{kind:'ListSmall',picks,style}]}
  const {get,run,click,state}=app(record,24)
  const save=get('[data-do=saveWidget]')
  click('menu','widgetTemplate')
  assert.equal(get('picker').innerHTML.match(/data-do="menuPick"/g).length,1)
  assert.equal(run('onBack()'),true)
  assert.equal(get('picker').open,false)
  assert.equal(run('sheet'),'chooseWidget')
  assert.equal(save.disabled,true)
  click('menu','widgetTemplate');click('menuPick',0)
  assert.equal(save.disabled,false)
  click('saveWidget')
  assert.deepEqual(state.widget,{id:24,picks,style})
})

test('恢复预览不会直接写入，默认合并保留本机差异，覆盖需确认，模板按内容去重',()=>{
  const {preview,click,get,run,state}=app({...empty,events:[example]})
  const changed={...example,title:'云盘 <年费>',subscription}
  const add={...example,id:'b'.repeat(24),title:'域名'}
  const template={kind:'ListSmall',picks:[add.id,example.id],style:{mode:'rowCover',font:85,lines:6}}
  const incoming={...empty,events:[changed,add],theme:'dark',widgetTemplates:[template]}
  preview(incoming)
  assert.equal(run('sheet'),'restoreBackup')
  assert.match(get('sheet').innerHTML,/云盘 &lt;年费&gt;/)
  assert.doesNotMatch(get('sheet').innerHTML,/<input[^>]*\bchecked/)
  assert.equal(state.writes,0)
  click('close');click('applyBackup')
  assert.equal(state.writes,0)
  assert.equal(state.finished,1)
  preview(incoming);click('applyBackup')
  assert.deepEqual(state.saved.events,[example,add])
  assert.equal(state.saved.theme,'auto')
  assert.deepEqual(state.saved.widgetTemplates,[template])
  preview({...incoming,widgetTemplates:[{...template,style:{lines:6,font:85,mode:'rowCover'}}]})
  get('restoreChanges').checked=true;get('restorePrefs').checked=true
  click('applyBackup')
  assert.match(get('picker').innerHTML,/caution.*覆盖本机记录 · 1/s)
  click('menuClose')
  assert.equal(state.writes,1)
  assert.equal(state.finished,2)
  assert.equal(run('sheet'),'restoreBackup')
  click('applyBackup');click('dialogAccept')
  assert.equal(state.writes,2)
  assert.equal(state.finished,3)
  assert.equal(state.saved.theme,'dark')
  assert.deepEqual(state.saved.events,[changed,add])
  assert.equal(state.saved.widgetTemplates.length,1)
  assert.equal(run("widgetTemplatePicker({kind:'HistorySmall'})"),'')
  const restored=app(state.saved,24)
  restored.click('menu','widgetTemplate')
  assert.match(restored.get('picker').innerHTML,/域名 · 云盘 &lt;年费&gt;/)
  assert.doesNotMatch(restored.get('picker').innerHTML,/<年费>/)
})

test('拒绝无效订阅与小组件模板时整份备份不写入，保留合法的相册模板',()=>{
  const {preview,run,state}=app()
  const good={kind:'ListSmall',picks:[example.id],style:{mode:'image',scene:'photo',photo:'c'.repeat(64)}}
  const backup={...empty,events:[example],widgetTemplates:[good]}
  const invalid=[
    {kind:'HistorySmall'},{picks:[example.id,example.id]},{picks:['../file']},{kind:'Mini',picks:[example.id,'festival2']},
    {style:{mode:'image',scene:'photo',photo:'../missing.jpg'}},{style:{scene:'toString'}},
    {style:{mode:'cover'}},{style:{ink:'red'}},{style:{font:141}},{style:{unknown:1}}
  ]
  for(const patch of invalid){
    preview({...backup,widgetTemplates:[{...good,...patch}]})
    assert.equal(run('backupCandidate'),null,JSON.stringify(patch))
  }
  for(const patch of [{amount:0},{index:-1},{url:'file:///invalid'},{auto:'yes'}]){
    preview({...backup,events:[{...example,subscription:{...subscription,...patch}}]})
    assert.equal(run('backupCandidate'),null)
  }
  assert.equal(state.writes,0)
  preview(backup)
  assert.equal(run('backupCandidate.templates.length'),1)
})

test('旧记录默认海湾蓝，预览与系统返回不写盘，失败可重试，保存后重开沿用所选颜色',()=>{
  const {click,state,run,get}=app({...empty,events:[example]})
  const ink=()=>state.style['--dayInk']
  assert.equal(ink(),run('accents.blue[1]'))
  click('go','settings');click('colors')
  assert.equal((get('sheet').innerHTML.match(/data-do="tryAccent"/g)||[]).length,8)
  click('tryAccent','teal');click('tryAccent','constructor')
  assert.equal(ink(),run('accents.teal[1]'))
  assert.equal(run('accent()'),'blue')
  run('appearance()')
  assert.equal(ink(),run('accents.teal[1]'))
  assert.equal(run('onBack()'),true)
  assert.equal(ink(),run('accents.blue[1]'))
  click('colors');click('saveAccent')
  assert.equal(state.writes,0)
  click('colors');click('tryAccent','iris')
  state.fail=true;click('saveAccent')
  assert.equal(run('sheet'),'colors')
  assert.equal(state.writes,0)
  state.fail=false;click('saveAccent')
  assert.equal(state.displayWrites,1)
  assert.equal(state.saved.accent,'iris')
  assert.deepEqual(state.saved.events,[example])
  const reopened=app(state.saved)
  assert.equal(reopened.state.style['--dayInk'],run('accents.iris[1]'))
  assert.equal(reopened.state.style['--nightInk'],run('accents.iris[2]'))
})

test('减少动态效果同时尊重手动开关、系统设置和安卓动画状态',()=>{
  const {get,click,change,state,run,motion}=app()
  let animations=0
  get('page').animate=()=>animations++
  click('go','settings')
  assert.equal(animations,1)
  change('reduceMotion',true)
  assert.equal(state.saved.reduceMotion,true)
  assert.equal(app(state.saved).state.classes.still,true)
  click('go','archive');click('go','settings')
  assert.equal(animations,1)
  motion.matches=true;motion.change()
  change('reduceMotion',false)
  assert.equal(state.classes.still,true)
  motion.matches=false;motion.change()
  assert.equal(state.classes.still,false)
  state.animations=false;run('onResume()')
  assert.equal(state.classes.still,true)
  state.animations=true;run('onResume()')
  click('go','days')
  assert.equal(animations,2)
  assert.equal(state.displayWrites,2)
})

test('恢复时收藏取并集，外观偏好可选，重复导入不重复收藏，旧备份保留本地收藏',()=>{
  const a='zh:01-18:0:1919',b='en:01-18:0:1983'
  const {get,click,preview,state,queue}=app({...empty,events:[example],accent:'teal',historyStars:[a]})
  const incoming={...empty,historyStars:[b,a],accent:'iris',reduceMotion:true,language:'en'}
  preview(incoming)
  assert.match(get('sheet').innerHTML,/新增历史收藏 · 1/)
  click('applyBackup')
  assert.deepEqual(state.saved.historyStars,[a,b])
  assert.equal(state.saved.accent,'teal')
  assert.equal(state.saved.language,'zh-CN')
  preview(incoming)
  assert.doesNotMatch(get('sheet').innerHTML,/新增历史收藏/)
  get('restorePrefs').checked=true;click('applyBackup')
  assert.deepEqual(state.saved.historyStars,[a,b])
  assert.equal(state.saved.accent,'iris')
  assert.equal(state.saved.language,'en')
  assert.equal(state.classes.still,true)
  preview(empty);click('applyBackup')
  assert.deepEqual(state.saved.historyStars,[a,b])
  assert.deepEqual(state.saved.events,[example])
  assert.equal(queue.length,0)
  assert.equal(state.displayWrites,0)
})

test('备份拒绝非法主题、动画偏好与异常收藏键，不写入或替换原有日子',()=>{
  const {click,preview,state,run}=app({...empty,events:[example]})
  const key='zh:02-29:0:2008'
  for(const patch of [
    {accent:'constructor'},{accent:'#12a'},{accent:['blue']},{reduceMotion:'false'},{reduceMotion:0},
    ...[{},null,key,[key,key],[null],['zh:02-30:0:2008'],['es:02-29:0:2008'],
      ['zh:02-29:-1:2008'],['zh:02-29:00:2008'],['zh:02-29:0:0000'],[key+'"><img>']].map(historyStars=>({historyStars}))
  ]){
    preview({...empty,...patch})
    assert.equal(run('backupCandidate'),null,JSON.stringify(patch))
    click('applyBackup')
  }
  assert.equal(state.writes,0)
  assert.deepEqual(state.saved.events,[example])
})

test('收藏中旧库失效的行号或年份不会错误命中其他人物，也不会阻断同日有效收藏',()=>{
  const historyStars=['zh:01-18:0:1918','zh:01-18:999:1919','zh:01-18:0:1919']
  const {click,load,run,state}=app({...empty,historyStars})
  click('go','calendar');load('history.js');click('history','2027-01-18');click('myStars')
  assert.deepEqual(Array.from(run('timeline.rows'),r=>r.key),[historyStars[2]])
  assert.equal(run('onBack()'),true)
  assert.equal(run("sheet==='history'&&!timeline.saved"),true)
  assert.equal(state.writes,0)
})

test('历史库在日历按需读取，加载中返回不会重新弹出，出错后可重试，切语言丢弃过时回调',()=>{
  const {click,load,get,queue,run}=app()
  assert.equal(queue.length,0)
  click('go','calendar');click('selectDate','2027-01-19');click('history','2027-01-19')
  assert.equal(queue.length,1)
  assert.equal(run('sheet'),'historyLoading')
  assert.equal(run('onBack()'),true)
  load('history.js',true)
  assert.equal(run('sheet'),'')
  click('history','2027-01-19')
  assert.equal(queue.length,1)
  run('onBack()')
  click('go','settings');click('menu','language');click('menuPick',2)
  assert.equal(get('picker').open,false)
  assert.equal(run('sheet'),'language')
  assert.equal(run('data.language'),'zh-CN')
  click('useCalendar','western')
  click('go','calendar');click('history','2027-01-18')
  load('history.js')
  assert.equal(run('sheet'),'historyLoading')
  load('history-en.js')
  assert.equal(run('sheet'),'history')
  assert.match(get('sheet').innerHTML,/Jim Thorpe/)
  run('onBack()');click('month','1')
  assert.equal(queue.length,0)
})

test('历史数据尚未加载完成时连续切换日期，最终只加载一个文件并显示最后选择的日期',()=>{
  const {click,load,queue,run}=app()
  click('go','calendar')
  for(let day=11;day<=25;day++)click('selectDate','2027-01-'+day)
  click('history','2027-01-25')
  assert.equal(queue.length,1)
  load('history.js')
  assert.equal(run('sheet'),'history')
  assert.equal(run('timeline.date'),'2027-01-25')
  assert.equal(run('timeline.rows.length'),require('../web/history.js')['01-25'].length)
  assert.equal(queue.length,0)
})

test('输入后立刻选分类或点击书签仍使用最新关键词，不会被过时的定时器改回',()=>{
  const {click,load,input,flush,run,state}=app()
  click('go','calendar');load('history.js');click('history','2027-01-18')
  input('鲁迅');click('historyFilter',2);flush()
  assert.equal(run('timeline.query'),'鲁迅')
  assert.equal(run('timeline.filter'),2)
  assert.equal(run("timeline.rows.some(r=>r.day==='09-25'&&r.kind===2)"),true)
  const key=run('timeline.rows[0].key')
  input('诺曼底');click('historyStar',key);flush()
  assert.deepEqual(state.saved.historyStars,[key])
  assert.equal(run("timeline.rows.some(r=>r.day==='06-06'&&r.text.includes('诺曼底'))"),true)
})

test('全年搜索合并连续输入，按年、关键词、分类筛选，翻页保留位置，退出后不执行旧查询',()=>{
  const {click,load,input,flush,get,run}=app()
  click('go','calendar');load('history.js');click('history','2027-01-18')
  for(const q of ['中','中国','中国','  中国  '])input(q)
  assert.equal(flush(),1)
  assert.ok(run('timeline.rows.length')>96)
  assert.equal(run("timeline.rows.every(r=>r.text.includes('中国'))"),true)
  assert.equal((get('timeRows').innerHTML.match(/<li>/g)||[]).length,48)
  get('sheet').scrollTop=194
  click('historyMore')
  assert.equal((get('sheet').innerHTML.match(/<li>/g)||[]).length,96)
  assert.equal(get('sheet').scrollTop,194)
  click('historyFilter',2)
  assert.equal(run('timeline.rows.length>0&&timeline.rows.every(r=>r.kind===2)'),true)
  input('1969');flush()
  assert.equal(run('timeline.filter'),0)
  assert.equal(run("timeline.rows.some(r=>r.day==='07-20'&&r.year===1969)"),true)
  input('鲁迅');flush()
  assert.equal(run("timeline.rows.some(r=>r.day==='09-25'&&r.kind===2)"),true)
  assert.equal(run("timeline.rows.some(r=>r.day==='10-19'&&r.kind===3)"),true)
  input('');flush()
  assert.equal(run("timeline.rows.every(r=>r.day==='01-18')"),true)
  input('未完成的查询')
  assert.equal(run('onBack()'),true)
  assert.equal(flush(),0)
  assert.equal(run('timeline.query'),'')
  assert.equal(run('timeline.date'),'2027-01-18')
  assert.equal(run('onBack()'),true)
  assert.equal(run('timeline'),null)
  assert.equal(run('onBack()'),true)
  assert.equal(run('section'),'days')
  assert.equal(run('onBack()'),false)
})

test('简繁共享历史收藏，英文独立且忽略大小写，收藏内搜索和取消只影响对应语言',()=>{
  const {click,load,input,flush,state,run,queue}=app()
  const zh='zh:01-18:0:1919',en='en:01-18:0:1983'
  function open(file){
    click('go','calendar')
    if(file)load(file)
    click('history','2027-01-18')
  }
  open('history.js')
  click('historyStar',en)
  assert.equal(state.writes,0)
  state.fail=true;click('historyStar',zh)
  assert.equal(state.writes,0)
  state.fail=false
  assert.match(click('historyStar',zh).outerHTML,/aria-pressed="true"/)
  assert.deepEqual(state.saved.historyStars,[zh])
  click('close');click('go','settings');click('menu','language');click('menuPick',1)
  open('history-zh-TW.js');click('myStars')
  assert.equal(run('timeline.rows.length'),1)
  assert.equal(run('timeline.rows[0].key'),zh)
  assert.match(run('timeline.rows[0].text'),/世界大戰/)
  click('close');click('go','settings');click('menu','language');click('menuPick',2);click('useCalendar','western')
  open('history-en.js');click('myStars')
  assert.equal(run('timeline.rows.length'),0)
  click('myStars');click('historyStar',en);click('myStars')
  input('ThOrPE');flush()
  assert.equal(run('timeline.rows[0].key'),en)
  click('historyStar',en)
  assert.equal(run('timeline.rows.length'),0)
  assert.deepEqual(state.saved.historyStars,[zh])
  click('close');click('go','settings');click('menu','language');click('menuPick',0)
  open();click('myStars');click('historyStar',zh)
  assert.deepEqual(state.saved.historyStars,[])
  assert.equal(state.displayWrites,4)
  assert.equal(queue.length,0)
})

test('平年搜索可跳转闰日，按原始序号定位，按天前后翻到三月，边界不越界',()=>{
  const {click,get,load,input,flush,run}=app()
  click('go','calendar');load('history.js');click('history','2027-01-18')
  input('晴空塔');flush()
  const row=run("timeline.rows.find(r=>r.day==='02-29')")
  assert.ok(row)
  let focused=-1
  get('.historyTop').getBoundingClientRect=()=>({bottom:100})
  get('.historyList').children=Array.from(run("historySource()['02-29']"),(_,i)=>({
    classList:{add:name=>{if(name==='historyFocus')focused=i}},getBoundingClientRect:()=>({top:400})
  }))
  click('historyJump',row.day+':'+row.index)
  assert.match(run('selected'),/-02-29$/)
  assert.equal(run('D.valid(selected)&&selected===timeline.date'),true)
  assert.equal(run('timeline.rows')[focused].key,row.key)
  click('historyStep',1)
  assert.match(run('timeline.date'),/-03-01$/)
  click('historyStep',-1);click('historyStep',-1)
  assert.match(run('selected'),/-02-28$/)
  for(const [date,delta] of [['1901-01-01',-1],['2099-12-31',1]]){
    run('switchHistoryDate("'+date+'")')
    click('historyStep',delta)
    assert.equal(run('timeline.date'),date)
  }
})

test('跨过闰日时自动更新当天，手选日期在次日恢复后保持不动',()=>{
  const {click,load,run}=app()
  run("D.today=()=> '2028-02-28';onResume()")
  click('go','calendar');load('history.js');click('history','2028-02-28')
  run("D.today=()=> '2028-02-29';onResume()")
  assert.equal(run('timeline.date'),'2028-02-29')
  assert.equal(run("timeline.rows.every(r=>r.day==='02-29')"),true)
  click('historyStep',-1)
  run("D.today=()=> '2028-03-01';onResume()")
  assert.equal(run('timeline.date'),'2028-02-28')
  assert.equal(run('month'),'2028-02')
})

test('当月排期缓存复用，跨月、数据变更或本地日期改变后刷新',()=>{
  const {click,get,load,run}=app({...empty,events:[example]})
  run('let calls=0; const original=D.between;D.between=(...args)=>{calls++;return original(...args)}')
  click('go','calendar');load('history.js')
  assert.equal(run('calls'),1)
  click('selectDate','2027-01-31');click('selectDate','2027-01-18');click('monthList')
  assert.equal(run('calls'),1)
  click('month',1)
  assert.equal(run('calls'),2)
  assert.match(get('page').innerHTML,/2027\.02\.28/)
  run("changeEvent({...data.events[0],title:'云盘续费'},'')")
  assert.equal(run('calls'),3)
  assert.match(get('page').innerHTML,/云盘续费/)
  click('month',-1)
  assert.equal(run('calls'),4)
  run("D.today=()=> '2027-01-19'; onResume()")
  assert.equal(run('calls'),5)
  assert.equal(run('monthCache.today'),'2027-01-19')
})

test('搬瓦工与 RackNerd 和 VMISS 同列于云服务，选择时按语言填入空标题',()=>{
  for(const [language,label] of [['zh-CN','搬瓦工'],['zh-TW','搬瓦工'],['en','BandwagonHost']]){
    const {click,run,get}=app()
    run('data.language='+JSON.stringify(language))
    const keys=Array.from(run("serviceGroups['AI 与云服务']"))
    assert.deepEqual(keys.slice(keys.indexOf('svcBandwagon'),keys.indexOf('svcBandwagon')+3),['svcBandwagon','svcRacknerd','svcVmiss'])
    click('newBill');click('motifs')
    assert.ok(get('choices').innerHTML.includes('<small>'+label+'</small>'))
    click('motif','svcBandwagon')
    assert.equal(get('title').value,label)
    assert.equal(run('draft.motif'),'svcBandwagon')
  }
})

test('从全年历史进入某日再返回时恢复查询、日期和滚动位置',()=>{
  const {click,load,input,flush,get,run}=app()
  click('go','calendar');load('history.js');click('history','2027-01-18')
  input('1969');flush();get('sheet').scrollTop=193
  const r=run("timeline.rows.find(r=>r.day==='07-20')")
  const target={classList:{add(){}},getBoundingClientRect:()=>({top:240})}
  get('.historyList').children=Array(128).fill(target)
  get('.historyTop').getBoundingClientRect=()=>({bottom:160})
  click('historyJump',r.day+':'+r.index)
  assert.equal(run('timeline.date'),'2027-07-20')
  input('尚未提交');run('onBack()');flush()
  assert.equal(run('timeline.query'),'1969')
  assert.equal(run('timeline.date'),'2027-01-18')
  assert.equal(get('sheet').scrollTop,193)
})

test('185 个图标分别匹配 185 张封面，原有插画和 VPS 封面仍然可选',()=>{
  const {run,click,get}=app()
  const covers=run('serviceCovers'), keys=Object.keys(run('serviceIcons'))
  assert.equal(keys.length,185)
  assert.equal(new Set(Object.values(covers)).size,keys.length)
  const gallery=Object.values(run('sceneGroups')).flat()
  assert.equal(gallery.length,271)
  assert.equal(new Set(gallery).size,gallery.length)
  click('newBill')
  for(const key of keys){
    const scene=covers[key]
    click('motifs');click('motif',key)
    assert.match(scene,/^[a-zA-Z]{1,30}$/)
    assert.ok(gallery.includes(scene))
    assert.equal(run('draft.scene'),scene)
    assert.ok(run('draft.followCover && validCover(draft)'))
    assert.ok(get('coverField').innerHTML.includes('art/'+scene+'.svg'))
    assert.match(run('textColor(draft.scene)'),/^#[0-9a-f]{6}$/)
  }
  assert.equal(covers.svcBandwagon,'bandwagon')
  assert.equal(covers.svcRacknerd,'racknerd')
  assert.equal(covers.svcVmiss,'vmiss')
  click('motif','wallet')
  assert.equal(run('draft.scene'),'piggy')
  assert.ok(!run('draft.followCover'))
})

test('图标搜索跨语言匹配名称、缩写、别名、全角字符和带空格的套餐名',()=>{
  const {run}=app()
  const results=run('q=>Object.keys(serviceIcons).filter(k=>matchesIcon(k,compactIconName(q)))')
  for(const [query,key] of [
    ['金山办公','svcWps'],[' ＷＰＳ  Office ','svcWps'],['WPS 會員','svcWps'],['b 站','svcBilibili'],
    ['BWH','svcBandwagon'],['banwagong','svcBandwagon'],['Bandwagon Host','svcBandwagon'],
    ['QQ 音樂','svcQqMusic'],['微信讀書','svcWeRead'],['wangyiyun','svcNeteasecloudmusic'],
    ['115','svcPanOne'],['tencent meeting','svcTencentmeeting'],['任天堂','svcNintendo'],
    ['Kindle Unlimited','svcKindle'],['PS+','svcPlayStation'],['Disney Plus','svcDisneyPlus'],
    ['DMIT','svcDmit'],['GitHub Copilot','svcCopilot'],['Microsoft Copilot','svcMicrosoftCopilot']
  ])assert.ok(results(query).includes(key),query)
  assert.deepEqual(Array.from(results('X')),['svcX'])
  assert.ok(results('AI').includes('svcChatgpt')&&!results('AI').includes('svcIqiyi'))
  assert.equal(results('   ').length,185)
  assert.equal(results('<img onerror=1>').length,0)
  assert.equal(run('Object.keys(serviceAliases).every(k=>Object.hasOwn(serviceIcons,k))'),true)
  assert.ok(run('Object.keys(serviceIcons).every(k=>[motifs[k][0],...(phrases[motifs[k][0]]||[])].every(label=>matchesIcon(k,compactIconName(label))))'))
})

test('搜索时保留输入框和草稿，隐藏空组，清空或返回不会改动当前订阅',()=>{
  const {run,click,input,get,state}=app()
  click('newBill');click('motifs')
  const before=run('JSON.stringify(draft)')
  const groups=Object.values(run('motifGroups')).map(keys=>{
    const buttons=keys.map(value=>({dataset:{value}}))
    return {buttons,querySelectorAll:()=>buttons}
  })
  const choices=get('choices')
  choices.querySelectorAll=()=>groups
  const visible=()=>groups.flatMap(g=>g.buttons.filter(b=>!b.hidden).map(b=>b.dataset.value))
  assert.match(choices.innerHTML,/id="iconQuery"/)
  choices.scrollTop=770
  input('不存在的品牌','iconQuery')
  assert.equal(get('iconEmpty').hidden,false)
  assert.ok(groups.every(g=>g.hidden))
  input('WPS','iconQuery')
  assert.deepEqual(visible(),['svcWps'])
  assert.equal(get('iconEmpty').hidden,true)
  assert.equal(choices.scrollTop,0)
  click('clearIconQuery')
  assert.equal(get('iconQuery').value,'')
  assert.equal(visible().length,245)
  click('cancelChoice')
  assert.equal(run('JSON.stringify(draft)'),before)
  assert.equal(state.writes,0)
})

test('WPS 在国内订阅中按语言填名，匹配封面并保留自定义名称和照片',()=>{
  for(const [language,name] of [['zh-CN','WPS 会员'],['zh-TW','WPS 會員'],['en','WPS Office']]){
    const {click,change,run,get,state}=app({...empty,language})
    assert.ok(run("serviceGroups['国内订阅'].includes('svcWps')"))
    click('newBill');click('motifs')
    assert.ok(get('choices').innerHTML.includes('<small>'+name+'</small>'))
    click('motif','svcWps')
    assert.equal(get('title').value,name)
    assert.match(get('coverField').innerHTML,/art\/svcWps\.svg/)
    change('billAmount','10');change('billCurrency','CNY');click('save')
    const row=state.saved.events[0]
    assert.equal(row.motif,'svcWps')
    assert.equal(row.followCover,true)
    assert.equal(app(state.saved).run('data.events[0].scene'),'svcWps')
    click('detail',row.id);click('edit')
    change('title','WPS 365')
    run("useCover('photo','ab'.repeat(32))")
    click('motif','svcOneDrive');click('motif','svcWps')
    assert.equal(get('title').value,'WPS 365')
    assert.equal(run('draft.scene'),'photo')
    assert.equal(run('draft.photo'),'ab'.repeat(32))
  }
})

test('QQ 音乐和微信读书分别使用独立图标和封面，海外服务不与已有图标共用',()=>{
  const {run}=app()
  for(const [group,keys] of [
    ['国内订阅','Wps QqMusic WeRead Mgtv Xunlei Jd SamsClub Jianying'],
    ['海外订阅','DisneyPlus PrimeVideo OneDrive Zoom Adobe Xbox PlayStation']
  ]){
    const services=run("serviceGroups['"+group+"']")
    for(const key of keys.split(' '))assert.ok(services.includes('svc'+key),key)
  }
  const icons=Object.values(run('serviceIcons'))
  assert.equal(new Set(icons.map(i=>i[2])).size,icons.length)
})

test('手选插画、相册封面不会随图标改变，预览后取消保留原图，能改回自动匹配',()=>{
  const {click,get,run,change,state}=app()
  click('newBill');click('motif','svcBilibili')
  click('covers');click('scene','sea');click('applyCover')
  click('motif','svcNetflix')
  assert.equal(run('draft.scene'),'sea')
  assert.equal(run('draft.followCover'),false)
  run("useCover('photo','ab'.repeat(32))")
  click('motif','svcBandwagon')
  click('covers')
  assert.match(get('choices').innerHTML,/跟随服务图标/)
  click('scene','auto');click('cancelChoice')
  assert.equal(run('draft.scene'),'photo')
  assert.equal(run('draft.photo'),'ab'.repeat(32))
  click('covers');click('scene','auto');click('applyCover')
  assert.equal(run('draft.photo'),undefined)
  assert.equal(run('draft.scene'),'bandwagon')
  change('title','家庭订阅');change('billCurrency','CNY');change('billAmount','19');click('save')
  const row=state.saved.events[0]
  assert.equal(row.followCover,true)
  click('detail',row.id);click('edit');click('motif','svcVmiss')
  assert.equal(run('draft.scene'),'vmiss')
  assert.equal(state.saved.events[0].scene,'bandwagon')
})

test('旧版订阅只在重新选图标时替换默认图，备份中明确指定的插画和照片始终优先',()=>{
  for(const [scene,extra,want] of [['piggy',{},'svcSpotify'],['piggy',{followCover:false},'piggy'],
    ['photo',{photo:'be'.repeat(32)},'photo'],['bandwagon',{},'bandwagon'],['sea',{},'sea']]){
    const rec={...example,subscription,scene,...extra}
    const {click,run,state}=app({...empty,events:[rec]})
    click('detail',rec.id);click('edit')
    assert.equal(run('draft.scene'),scene)
    click('motif','svcSpotify')
    assert.equal(run('draft.scene'),want)
    assert.equal(state.saved.events[0].scene,scene)
  }
  const {run}=app()
  assert.equal(run("validCover({scene:'sea',motif:'svcVmiss',followCover:true})"),false)
  assert.equal(run("validCover({scene:'vmiss',motif:'svcVmiss',followCover:'true'})"),false)
})

test('新订阅的默认名称和封面一起切换，手写名称和已保存名称保留',()=>{
  const {click,get,change,run}=app()
  click('newBill')
  click('motif','svcBilibili');click('motif','svcBandwagon')
  assert.equal(get('title').value,'搬瓦工')
  change('title','我的服务器')
  click('motif','svcVmiss')
  assert.equal(get('title').value,'我的服务器')
  assert.equal(run('draft.scene'),'vmiss')
  const saved=app({...empty,events:[{...example,subscription,title:'搬瓦工',motif:'svcBandwagon',scene:'bandwagon',followCover:true}]})
  saved.click('detail',example.id);saved.click('edit')
  saved.get('title').value='搬瓦工'
  saved.click('motif','svcRacknerd')
  assert.equal(saved.run('draft.title'),'搬瓦工')
  assert.equal(saved.run('draft.scene'),'racknerd')
})

test('服务封面与选择方式可随备份和清单模板恢复，保留原编号、手选图和切换能力',()=>{
  const {click,run,preview,state}=app()
  const rows=[{...example,subscription,motif:'svc1password',scene:'svcOnepassword',followCover:true},
    {...example,id:'b'.repeat(24),subscription,motif:'svcBandwagon',scene:'sea',followCover:false}]
  const template={kind:'ListSmall',style:{mode:'image',scene:'svcOnepassword'},picks:rows.map(e=>e.id)}
  preview({...empty,events:rows,widgetTemplates:[template]})
  click('applyBackup')
  assert.deepEqual(state.saved.events,rows)
  assert.deepEqual(state.saved.widgetTemplates,[template])
  for(const row of rows){
    click('detail',row.id);click('edit');click('motif','svcNetflix')
    assert.equal(run('draft.scene'),row.followCover?'svcNetflix':'sea')
    run('dismiss(true)')
  }
})

test('UU加速器和UU远程在国内订阅中相邻，三种语言下切换名称、图标和对应封面',()=>{
  for(const [language,boost,remote] of [['zh-CN','UU加速器','UU远程'],['zh-TW','UU加速器','UU遠程'],['en','UU Game Booster','UU Remote']]){
    const {click,run,get,change,state}=app({...empty,language})
    const group=Array.from(run("serviceGroups['国内订阅']"))
    const at=group.indexOf('svcUuBooster')
    assert.ok(at>=0&&group[at+1]==='svcUuRemote')
    click('newBill')
    for(const [key,label,src] of [['svcUuBooster',boost,'uubooster'],['svcUuRemote',remote,'uuremote']]){
      click('motifs')
      assert.ok(get('choices').innerHTML.includes('<small>'+label+'</small>'))
      click('motif',key)
      assert.equal(get('title').value,label)
      assert.match(get('coverField').innerHTML,new RegExp('art/'+key+'[.]svg'))
      assert.ok(get('[data-do="motifs"]').innerHTML.includes('brands/'+src+'.svg'))
    }
    change('billAmount','12');change('billCurrency','CNY');click('save')
    const entry=state.saved.events[0]
    assert.equal(entry.scene,'svcUuRemote')
    assert.equal(entry.motif,'svcUuRemote')
    assert.equal(entry.followCover,true)
    assert.equal(app(state.saved).run('data.events[0].scene'),'svcUuRemote')
  }
})

test('设置和关于均显示安卓返回的实际版本号',()=>{
  for(const [language,label] of [['zh-CN','拾日'],['zh-TW','拾日'],['en','Shiri']]){
    const {click,get,run}=app({...empty,language})
    run("window.Native.versionName=()=> '7.8.91'")
    click('go','settings')
    assert.ok(get('page').innerHTML.includes('>7.8.91<'))
    click('info')
    assert.ok(get('sheet').innerHTML.includes(label+' 7.8.91'))
  }
})

test('联合国儿童基金会月捐与两个 UU 图标相邻，新建默认月付，自选名称和封面不被替换',()=>{
  for(const [language,name] of [['zh-CN','UNICEF 月捐'],['zh-TW','UNICEF 月捐'],['en','UNICEF Monthly']]){
    const {get,run,click,change}=app({...empty,language})
    assert.deepEqual(Array.from(run("serviceGroups['国内订阅'].slice(4,7)")),['svcUuBooster','svcUuRemote','svcUnicef'])
    click('newBill');click('motifs');click('motif','svcUnicef')
    assert.equal(get('title').value,name)
    assert.equal(run('draft.scene'),'svcUnicef')
    assert.equal(run('draft.repeat'),'month')
    change('title','自填名称')
    run("useCover('sea')")
    click('motif','svcUnicef')
    assert.equal(get('title').value,'自填名称')
    assert.equal(run('draft.scene'),'sea')
  }
})

const mixedPlans=[{...example,subscription:{...subscription,amount:1250},date:'2027-01-18'},
  {...example,id:'b'.repeat(24),subscription:{...subscription,amount:2100,currency:'USD'},date:'2027-01-19'}]
test('人民币合计为订阅管理默认项，原币筛选不改变记录，纯外币也可折算',()=>{
  const {get,click,state,run}=app({...empty,events:mixedPlans})
  run('activeTable=rateTable({...bundledRates,cny:{...bundledRates.cny,usd:.125}})')
  click('go','subscriptions')
  const card=()=>get('page').innerHTML
  assert.match(card(),/人民币合计/)
  assert.match(card(),/≈ ¥<\/small>180\.50/)
  assert.match(card(),/年均<b>2,166\.00/)
  assert.match(card(),/订阅数<b>2/)
  const initial=card(),picker=get('picker')
  assert.doesNotMatch(initial,/<select\b/)
  click('menu','currencySummary')
  assert.equal(picker.open,true)
  assert.match(picker.innerHTML,/人民币合计.*≈ ¥180\.50.*CNY.*12\.50.*USD.*21\.00/s)
  click('menuClose')
  assert.equal(picker.open,false)
  assert.equal(card(),initial)
  click('menu','currencySummary');click('menuPick',2)
  assert.match(card(),/<button[^>]*id="currencySummary"[^>]*value="USD"[^>]*><span>USD<\/span>/)
  assert.match(card(),/月均<b>21\.00/)
  assert.match(card(),/CNY 12\.50/)
  click('menu','currencySummary');click('menuPick',0)
  assert.equal(card(),initial)
  click('menu','currencySummary');click('menuPick',1)
  assert.match(card(),/月均<b>12\.50/)
  click('go','days');click('go','subscriptions')
  assert.match(card(),/≈ ¥<\/small>180\.50/)
  assert.equal(state.writes,0)
  const dollars=app({...empty,events:[mixedPlans[1]]})
  dollars.click('go','subscriptions')
  assert.match(dollars.get('page').innerHTML,/≈ ¥/)
  const yuan=app({...empty,events:[mixedPlans[0]]})
  yuan.click('go','subscriptions')
  assert.doesNotMatch(yuan.get('page').innerHTML,/≈|data-do="rates"|currencySummary/)
  assert.match(yuan.get('page').innerHTML,/¥<\/small>12\.50/)
})

test('离线汇率覆盖 23 种币种，手动更新仅写入完整且日期有效的本地汇率表',()=>{
  const {get,click,state,run}=app({...empty,events:mixedPlans})
  const sample=JSON.parse(run('JSON.stringify(bundledRates)'))
  assert.equal(Object.keys(sample.cny).length,23)
  assert.equal(run('Billing.currencies.every(c=>exchangeTable().rates[c]>0)'),true)
  run('let calls=0, stored="";host.refreshRates=(...args)=>{calls++;if(args.length)throw Error("private");return true};host.cacheRates=s=>{stored=s;return true};host.cachedRates=()=>stored')
  click('go','subscriptions');click('rates')
  assert.match(get('sheet').innerHTML,/1 USD/)
  assert.equal(run('calls'),0)
  click('refreshRates');click('refreshRates')
  assert.equal(run('calls'),1)
  const rec={date:'2027-01-17',cny:{...sample.cny,usd:.125,other:50},unknown:'ignored'}
  const respond=payload=>run('onRates('+JSON.stringify(JSON.stringify(payload))+')')
  respond(rec)
  assert.match(get('page').innerHTML,/180\.50/)
  assert.equal(run("activeTable=null;exchangeTable().rates.USD"),8)
  const prior=run('stored')
  assert.doesNotMatch(prior,/other|ignored|title|云盘/)
  for(const bad of ['bad',{...rec,date:'2026-01-01'},{...rec,date:'2027-02-01'},{...rec,cny:{cny:1}},
    ...[0,-1,null,'0.1',1e15].map(usd=>({...rec,cny:{...rec.cny,usd}}))]){
    click('refreshRates');respond(bad)
    assert.equal(run('stored'),prior)
    assert.equal(run('exchangeTable().rates.USD'),8)
    assert.equal(run('refreshingRates'),false)
  }
  run('host.cacheRates=()=>false')
  click('refreshRates');respond({...rec,cny:{...rec.cny,usd:.2}})
  assert.equal(run('exchangeTable().rates.USD'),8)
  assert.equal(state.writes,0)
  run('stored="broken";activeTable=null')
  assert.equal(run('exchangeTable().date'),sample.date)
})

test('选择日期先预览再确认，月末来回切换保留 31 日，闰年和首尾年份受限',()=>{
  const {get,click,run,state}=app()
  run("editor({...blank(),date:'2028-01-31'})")
  get('date').value='2028-01-31'
  click('dateOpen','date')
  click('dateMove',1)
  assert.equal(run('activeMenu.date'),'2028-02-29')
  assert.match(get('dateBody').innerHTML,/2028-02-29/)
  click('dateMove',1)
  assert.equal(run('activeMenu.date'),'2028-03-31')
  click('dateView','month');click('dateView','year')
  assert.equal((get('dateBody').innerHTML.match(/data-do="dateYear"/g)||[]).length,199)
  click('dateYear',1901);click('dateMonth','1901-01');click('dateMove',-1)
  assert.equal(run('activeMenu.date'),'1901-01-31')
  run('onBack()')
  assert.equal(run("!dirty&&sheet==='edit'&&draft.date==='2028-01-31'"),true)
  click('dateOpen','date');click('dateDay','2028-01-10');click('dateDone')
  assert.equal(run('draft.date'),'2028-01-10')
  click('dateOpen','date');click('dateYear',2099);click('dateMonth','2099-12');click('dateMove',1)
  click('dateDone')
  assert.equal(run('draft.date'),'2099-12-10')
  assert.equal(state.writes,0)
})

test('日历跳月、续费和日期计算器共用日期面板，各自只更新目标字段',()=>{
  const {get,click,run}=app()
  click('go','calendar')
  get('month').value='2027-01'
  click('dateOpen','month');click('dateYear',2028);click('dateMonth','2028-02')
  assert.equal(run('month'),'2027-01')
  click('dateDone')
  assert.equal(run('month'),'2028-02')
  assert.match(get('page').innerHTML,/2028-02-29/)
  click('newBill')
  get('date').value=run('draft.date')
  click('dateOpen','date');click('dateToday');click('dateDone')
  assert.equal(run('draft.date'),'2027-01-18')
  run('dismiss(true)')
  get('start').value='2027-01-18';get('end').value='2027-01-28'
  click('calc');click('dateOpen','end');click('dateDay','2027-01-21');click('dateDone')
  assert.equal(get('start').value,'2027-01-18')
  assert.match(get('answer').innerHTML,/相差 3 天/)
})

test('24 小时时间滚轮以完成时的分钟为准，取消无改动，保存后再次打开保留数值',()=>{
  const {get,click,run,state}=app()
  for(const [i,count] of [24,60].entries()){
    const row={offsetHeight:49,classList:{add(){},remove(){}}}
    Object.assign(get('wheel'+i),{firstElementChild:row,children:Array(count*3).fill(row),setAttribute(){}})
  }
  click('new');click('lead',0)
  get('title').value='提醒';get('time').value='09:00'
  click('dateOpen','time')
  assert.equal(run("wheelValue($('wheel0'))"),9)
  get('wheel0').scrollTop=23*49;get('wheel1').scrollTop=59*49
  click('menuClose')
  assert.equal(run('draft.time'),'09:00')
  click('dateOpen','time')
  get('wheel0').scrollTop=23*49;get('wheel1').scrollTop=58.75*49
  click('dateDone')
  assert.equal(run('draft.time'),'23:59')
  click('dateOpen','time')
  assert.equal(run("wheelValue($('wheel1'))"),59)
  run("setWheel($('wheel0'),0);setWheel($('wheel1'),0)")
  assert.equal(run("wheelValue($('wheel0'))+wheelValue($('wheel1'))"),0)
  click('menuClose');click('save')
  assert.equal(state.saved.events[0].time,'23:59')
})

test('更新面板显示进度时不可误关，取消和确认只回传一次且不会误关后来打开的表单',()=>{
  const {run,click,get,swipe}=app()
  run("const replies=[];host.replyUpdate=(...args)=>replies.push(args)")
  run("updateDialog({id:1,title:'检查更新',message:'正在检查',action:'',cancel:''})")
  swipe('picker');run('onBack()')
  assert.equal(get('picker').open,true)
  assert.equal(run('replies.length'),0)
  run("updateDialog({id:2,title:'新版本',message:'<测试>',action:'下载',cancel:'取消'})")
  assert.match(get('picker').innerHTML,/&lt;测试&gt;/)
  click('menuClose')
  run("updateDialog({id:3,title:'检查更新',message:'已是最新版',action:'知道了',cancel:''})")
  click('dialogAccept');run('updateDialog(null)')
  assert.equal(run('JSON.stringify(replies)'),'[[2,false],[3,true]]')
  click('new');get('date').value=run('today')
  click('dateOpen','date');run('updateDialog(null)')
  assert.equal(get('picker').open,true)
})

test('首页只汇集今天的个人日子和未归档的手动欠期，保留置顶与筛选顺序',()=>{
  const events=[
    {...example,title:'云盘<会员>',date:'2027-01-16',subscription},
    {...example,id:'b'.repeat(24),title:'出行',date:'2027-05-01',repeat:'none',pinned:true},
    {...example,id:'c'.repeat(24),title:'生日',date:'2027-01-18',lead:-1},
    {...example,id:'d'.repeat(24),title:'回忆',date:'2027-01-15',repeat:'none'},
    {...example,id:'e'.repeat(24),title:'已归档会员',date:'2027-01-10',subscription,archived:true},
    {...example,id:'f'.repeat(24),title:'自动续费会员',date:'2027-01-16',subscription:{...subscription,auto:true}}
  ]
  const {click,get,run,state}=app({...empty,events})
  const main=()=>get('results').innerHTML
  assert.match(main(),/已逾期 1.*今天 1.*云盘&lt;会员&gt;、生日/)
  assert.match(main(),/heroTitle.*出行.*count late.*已逾期.*2.*生日.*回忆/s)
  assert.equal(run('dueRows([{e:{festival:true},n:0}]).length'),0)
  click('due')
  assert.match(get('sheet').innerHTML,/已逾期 · 1.*云盘&lt;会员&gt;.*今天 · 1.*生日/s)
  assert.doesNotMatch(get('sheet').innerHTML,/已归档会员|自动续费会员|回忆|出行/)
  click('detail',events[0].id);click('paid');click('dialogAccept')
  assert.equal(state.saved.events[0].subscription.index,1)
  assert.doesNotMatch(main(),/已逾期/)
  assert.match(main(),/今天 1/)
  click('tab','past')
  assert.doesNotMatch(main(),/dueSummary/)
  click('go','archive')
  assert.doesNotMatch(main(),/dueSummary|已逾期/)
  click('go','days');click('due')
  run("D.today=()=> '2027-01-19';onResume()")
  assert.equal(run('sheet'),'')
  assert.doesNotMatch(main(),/dueSummary/)
})

test('逾期优先于未来事项，三种语言对应正确，普通旧日子不显示欠期',()=>{
  for(const [language,late] of [['zh-CN','已逾期'],['zh-TW','已逾期'],['en','Overdue']]){
    const {get,click}=app({...empty,language,events:[
      {...example,id:'b'.repeat(24),title:'Later',date:'2027-01-23'},
      {...example,title:'Rent',date:'2027-01-16',subscription}
    ]})
    assert.match(get('results').innerHTML,new RegExp('heroTitle.*Rent.*'+late+'.*Later','s'))
    click('due')
    assert.ok(get('sheet').innerHTML.includes(late))
    assert.doesNotMatch(get('sheet').innerHTML,/ago|天前/)
  }
})

test('通知自检区分权限、静默、渠道角标，允许关掉角标后正常测试通知且不写日子',()=>{
  const {run,get,click,state}=app()
  run(`let checks={allowed:false,importance:3,badges:true},sentTests=0
    window.Native.notificationStatus=()=>JSON.stringify(checks)
    window.Native.testNotification=()=>++sentTests`)
  click('go','settings');click('alerts')
  assert.match(get('sheet').innerHTML,/开启通知/)
  assert.doesNotMatch(get('sheet').innerHTML,/data-do="testAlert"/)
  run('checks.allowed=true;checks.importance=0;onResume()')
  assert.match(get('sheet').innerHTML,/日子提醒.*未开启/s)
  assert.doesNotMatch(get('sheet').innerHTML,/data-do="testAlert"/)
  run('checks.importance=2;checks.badges=false;onResume()')
  assert.match(get('sheet').innerHTML,/静默.*提醒渠道角标.*已关闭.*发送测试提醒/s)
  click('testAlert')
  assert.equal(run('sentTests'),1)
  assert.equal(state.writes,0)
  for(const language of ['zh-TW','en']){
    run("data.language='"+language+"';onResume()")
    assert.doesNotMatch(get('sheet').innerHTML,/提醒与角标|发送测试提醒|提醒渠道角标|通知权限/)
  }
})

test('华为开关仅更新本机组件，其他品牌没有入口，三语引导可读',()=>{
  const {click,get,change,run,state}=app()
  click('go','settings')
  click('widget')
  assert.doesNotMatch(get('sheet').innerHTML,/huaweiMode/)
  run('let deviceMode=1;host.huaweiMode=()=>deviceMode;host.setHuaweiMode=value=>{deviceMode=Number(value);return true}')
  for(const [language,label] of [['zh-CN','华为桌面适配'],['zh-TW','華為桌面適配'],['en','Huawei home screen']]){
    run("data.language='"+language+"';widgetSettings()")
    assert.ok(get('sheet').innerHTML.includes(label))
    assert.match(get('sheet').innerHTML,/id="huaweiMode" type="checkbox" checked/)
    change('huaweiMode',false)
    assert.equal(run('deviceMode'),0)
    change('huaweiMode',true)
    assert.equal(run('deviceMode'),1)
  }
  run('deviceMode=-1;widgetSettings()')
  assert.doesNotMatch(get('sheet').innerHTML,/huaweiMode/)
  assert.equal(state.writes,0)
})
