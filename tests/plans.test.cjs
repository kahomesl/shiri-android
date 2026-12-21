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

function app(initial=empty,widgetId=0){
  const nodes={},handlers={},noop=()=>{}
  const state={saved:initial,writes:0,finished:0,accept:true}
  const Native={load:()=>JSON.stringify(initial),isDark:()=>false,appearance:noop,notificationsEnabled:()=>true,
    configuring:()=>widgetId,
    widgets:()=>JSON.stringify([{id:widgetId,kind:'ListSmall',multi:true,configured:false,style:{},picks:[]}]),
    saveWidget:(id,picks,style)=>{state.widget={id,picks:JSON.parse(picks),style:JSON.parse(style)};return true},
    save:raw=>{state.saved=JSON.parse(raw);state.writes++;return true},finishImport:()=>state.finished++}
  const get=id=>nodes[id]??={id,value:'',focus:noop,scrollIntoView:noop,classList:{add:noop,remove:noop},
    querySelector:get,querySelectorAll:()=>[]}
  get('widgetSample').parentElement={clientWidth:0}
  const document={getElementById:get,querySelector:get,addEventListener:(type,fn)=>{handlers[type]=fn},
    body:get('body'),documentElement:{classList:{toggle:noop}}}
  const context=vm.createContext({document,URL,window:{Native,scrollTo:noop},crypto:webcrypto,setTimeout:noop,clearTimeout:noop,
    requestAnimationFrame:noop,matchMedia:()=>({addEventListener:noop}),confirm:msg=>{state.prompt=msg;return state.accept}})
  const run=code=>vm.runInContext(code,context)
  run(`const Clock=Date
    Date=class extends Clock{
      static now(){return new Clock('2027-01-18T08:30').getTime()}
      constructor(...args){super(...(args.length?args:[Date.now()]))}
    }`)
  for(const script of scripts)script.runInContext(context)
  assert.equal(run('readError'),false)
  const click=(action,value='')=>handlers.click({target:{closest:()=>({dataset:{do:action,value:String(value)}})}})
  const change=(id,value)=>{
    const target=get(id)
    if(typeof value==='boolean')target.checked=value
    else target.value=value
    handlers.change({target})
  }
  const preview=d=>context.onBackup(JSON.stringify(d))
  return {click,change,get,preview,state,run}
}

test('订阅从创建、改价到月底续费只更新同一条日子，取消及转回普通日子保留原记录',()=>{
  const {click,change,run,state,get}=app()
  click('go','subscriptions');click('newBill')
  change('title','会员');change('date','2027-01-31');change('billCurrency','USD')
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
  change('billAuto',true);change('billCurrency','JPY');click('close')
  assert.equal(run('data.events[0].subscription.currency'),'USD')
  assert.equal(run('data.events[0].subscription.auto'),false)
  click('detail',id);click('edit')
  change('title',first.title);change('billCurrency','USD');change('billAmount','2.29');click('save')
  assert.equal(state.saved.events[0].subscription.amount,229)
  click('detail',id)
  state.accept=false;click('paid')
  assert.equal(state.saved.events[0].subscription.index,0)
  state.accept=true;click('paid')
  assert.equal(state.saved.events[0].subscription.index,1)
  assert.equal(run('occurrence(data.events[0])'),'2027-02-28')
  click('goDays')
  assert.deepEqual(state.saved.events.map(e=>e.id),[id])
  assert.equal(get('results').innerHTML.split('data-value="'+id+'"').length,2)
  click('detail',id);click('detach')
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
  click('close')
  click('detail',due.id)
  const before=run('reminderPlan(find(current)).next')
  assert.ok(Number.isFinite(before))
  click('detach')
  assert.equal(run('reminderPlan(find(current)).next'),before)
})

test('普通月末日子转订阅，保留提醒、原始日期和小组件引用，归档后停止统计',()=>{
  const {click,change,state,run}=app({...empty,events:[example]})
  click('go','subscriptions');click('pickExisting');click('convert',example.id)
  change('title',example.title);change('billCurrency','CNY');change('billAmount','12');click('save')
  assert.equal(state.saved.events.length,1)
  assert.deepEqual(state.saved.events[0],{...example,subscription:{...subscription,amount:1200,index:12}})
  click('detail',example.id);click('paid')
  assert.equal(run('billDate(data.events[0])'),'2027-02-28')
  click('detail',example.id);click('paid')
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

test('新建桌面清单时应用模板，恢复点选顺序和样式后可直接保存',()=>{
  const picks=['festival1',example.id],style={mode:'rowCover',lines:6,artWidth:80,font:85}
  const record={...empty,events:[example],widgetTemplates:[{kind:'ListSmall',picks,style}]}
  const {get,change,click,state}=app(record,24)
  const save=get('[data-do=saveWidget]')
  assert.equal(save.disabled,true)
  change('widgetTemplate','0')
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
  state.accept=false;click('applyBackup')
  assert.equal(state.writes,1)
  assert.equal(run('sheet'),'restoreBackup')
  state.accept=true;click('applyBackup')
  assert.equal(state.writes,2)
  assert.equal(state.finished,3)
  assert.equal(state.saved.theme,'dark')
  assert.deepEqual(state.saved.events,[changed,add])
  assert.equal(state.saved.widgetTemplates.length,1)
  assert.equal(run("widgetTemplatePicker({kind:'HistorySmall'})"),'')
  assert.match(run("widgetTemplatePicker({kind:'ListSmall'})"),/域名 · 云盘 &lt;年费&gt;/)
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
