const {test}=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
const vm=require('node:vm')
const {webcrypto}=require('node:crypto')
const Dates=require('../web/dates.js')
const personal={id:'a'.repeat(24),title:'周末 · Sunday',group:'工作',date:'2030-11-10',scene:'sea',
  motif:'day',lead:1,time:'08:30',repeat:'year',lunar:true,archived:false,pinned:true,note:'节日与紀念日'}
const old={version:1,events:[personal],theme:'auto',order:'near',holidays:true}
const source=['i18n','icons','customize','widgets','widget-style','look','pickers','timeline','app'].map(name=>
  readFileSync(join(__dirname,'..','web',name+'.js'),'utf8')).join('\n')
function app(){
  const nodes={},handlers={},noop=()=>{}
  let stored=JSON.stringify(old)
  const document={getElementById:id=>nodes[id]??={querySelector:()=>({})},
    addEventListener:(key,fn)=>{handlers[key]=fn},body:{classList:{add:noop,remove:noop}},
    documentElement:{classList:{toggle:noop}}}
  const ctx=vm.createContext({Dates,document,window:{scrollTo:noop},crypto:webcrypto,
    setTimeout:noop,clearTimeout:noop,matchMedia:()=>({addEventListener:noop}),
    localStorage:{getItem:()=>stored,setItem:(key,value)=>{stored=value}}})
  const run=src=>vm.runInContext(src,ctx)
  run(source)
  return {nodes,run,stored:()=>JSON.parse(stored),language:value=>handlers.change({target:{id:'language',value}})}
}

test('旧记录切换英语时先选择节日，取消不写盘，四套节日及繁体共用原记录和提醒',()=>{
  const {nodes,run,stored,language}=app()
  run("go('settings')")
  language('en')
  assert.equal(nodes.sheet.innerHTML.match(/data-do="useCalendar"/g).length,4)
  run('dismiss()')
  assert.deepEqual(stored(),old)
  for(const [key,len] of Object.entries({cn:24,western:8,orthodox:8,islamic:6})){
    run("useLanguage('en','"+key+"')")
    assert.equal(run('holidays.length'),len)
    assert.equal(run('holidays.every(e=>e.festivalSet===data.festivalSet && e.title===e.titleEn)'),true)
    assert.deepEqual(stored().events,old.events)
    language('zh-TW')
    assert.equal(run("holidays.length===24 && holidays.every(e=>e.title===e.titleTw)"),true)
    assert.equal(run("tr('还有')"),'還有')
    assert.deepEqual(stored().events,old.events)
  }
  language('zh-CN')
  assert.equal(run("find('festival1').title"),'春节')
})
test('更改节日方案后，跨方案混选的桌面清单依旧有效且有序',()=>{
  const {run}=app()
  const picked=['festival1',personal.id,'festival205','festival304']
  for(const key of ['cn','western','orthodox','islamic']){
    run("useLanguage('en','"+key+"')")
    run('picks='+JSON.stringify(picked)+';widget={multi:true};automatic=false;ordering=false;widgetChoice()')
    assert.equal(run('picks.every(available)'),true)
    assert.equal(run('JSON.stringify(previewRows().map(r=>r.e.id))'),JSON.stringify(picked))
  }
  run("useLanguage('zh-TW')")
  assert.equal(run("find('festival304').title"),Dates.allFestivals.find(e=>e.id==='festival304').titleTw)
})
test('两套节日里的圣诞节加入个人日子后不会重复显示',()=>{
  const {run}=app()
  run("data.events[0].origin='festival23';useLanguage('en','western')")
  assert.equal(run("active().some(e=>e.id==='festival107')"),false)
})
test('中英繁历史数据覆盖闰年每一天，三类内容齐全，繁简记录对应',()=>{
  const cn=require('../web/history.js'),tw=require('../web/history-zh-TW.js'),en=require('../web/history-en.js')
  for(const table of [tw,en])assert.deepEqual(Object.keys(table).sort(),Object.keys(cn).sort())
  for(const key of Object.keys(cn)){
    assert.deepEqual(tw[key].map(([y,,t=1])=>[y,t]),cn[key].map(([y,,t=1])=>[y,t]))
    assert.deepEqual(new Set(en[key].map(([,,t=1])=>t)),new Set([1,2,3]))
    assert(en[key].every(([y,text])=>Number.isInteger(y)&&text.trim()))
  }
})

test('桌面简称随日子保存，主标题与搜索不变，旧记录和空简称保持兼容',()=>{
  const {run}=app()
  run("validate(data);data.events[0].alias=' VPS ';validate(data)")
  assert.equal(run("prepare(data.events[0]).alias"),'VPS')
  assert.equal(run("prepare(data.events[0]).title"),personal.title)
  run("data.events[0].alias='  '")
  assert.equal(run("prepare(data.events[0]).alias"),undefined)
  for(const alias of ['换行\n标题','a'.repeat(17),5]){
    assert.throws(()=>run("data.events[0].alias="+JSON.stringify(alias)+";validate(data)"))
  }
})
