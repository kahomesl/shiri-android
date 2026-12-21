const {test}=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
const {mkdtempSync,readFileSync,rmSync}=require('node:fs')
const {execFileSync}=require('node:child_process')
const {join}=require('node:path')
const {tmpdir}=require('node:os')
const {webcrypto}=require('node:crypto')
const Dates=require('../web/dates.js')
const src=['i18n','widget-colors','icons','customize','look','pickers','timeline','app'].map(name=>
  readFileSync(join(__dirname,'..','web',name+'.js'),'utf8')).join('\n')
const day='2026-12-21'
const at=d=>new Date(d+'T09:00').getTime()
function editor(){
  const nodes={},handlers={},noop=()=>{}
  let stored
  const document={getElementById:id=>nodes[id]??={querySelector:()=>({}),scrollIntoView:noop,classList:{add:noop,remove:noop},value:''},
    addEventListener:(key,fn)=>{handlers[key]=fn},body:{classList:{add:noop,remove:noop}},
    documentElement:{classList:{toggle:noop}}}
  const context=vm.createContext({widgetId:0,Dates:{...Dates,today:()=>day},document,window:{scrollTo:noop},crypto:webcrypto,
    setTimeout:noop,clearTimeout:noop,matchMedia:()=>({addEventListener:noop}),
    localStorage:{getItem:()=>'',setItem:(key,value)=>{stored=JSON.parse(value)}}})
  const run=code=>vm.runInContext(code,context)
  run(src)
  run("Date.now=()=>new Date('2026-12-21T08:30').getTime();editor({...blank(),date:'2026-12-24',repeat:'year'});$('title').value='Renewal'")
  const click=(action,value)=>handlers.click({target:{closest:()=>({dataset:{do:action,value:String(value)}})}})
  return {run,click,nodes,stored:()=>stored?.events[0]}
}

test('多选提醒按提前天数保存，支持旧版、备份校验和三语预览',()=>{
  const {run,click,nodes,stored}=editor()
  for(const n of [30,0,7,1])click('lead',n)
  assert.equal(run('reminderPlan(draft).next'),at('2026-12-23'))
  assert.equal(run('reminderPlan(draft).missed'),false)
  for(const [lang,text] of [['zh-CN','下次提醒'],['zh-TW','下次提醒'],['en','Next alert']]){
    run('data.language="'+lang+'";notifyFields()')
    assert(nodes.notify.innerHTML.includes(text))
  }
  click('save')
  assert.equal(stored().lead,0)
  assert.deepEqual(stored().extraLeads,[1,7,30])
  run('validate(data);validate({...data,events:[{...draft,extraLeads:undefined,lead:7}]})')
  for(const extras of [[0],[7,7],[3,1],[4],[0,7],['7']])
    assert.throws(()=>run('validate({...data,events:[{...draft,extraLeads:'+JSON.stringify(extras)+'}]})'))
  assert.throws(()=>run("validate({...data,events:[{...draft,lead:7,extraLeads:undefined,onceOn:'2026-12-23'}]})"))
})

test('已错过提前提醒时，选择仅本次当天或跳过本次，保留次年提醒',()=>{
  for(const action of ['once','skip']){
    const {run,click,stored}=editor()
    click('lead',7)
    assert.equal(run('reminderPlan(draft).next'),at('2027-12-17'))
    click('save')
    assert.equal(stored(),undefined)
    click('extraAlert',action)
    click('save')
    assert.equal(stored().lead,7)
    assert.equal(stored().onceOn,action==='once'?'2026-12-24':undefined)
    assert.equal(run('reminderPlan(draft).next'),at(action==='once'?'2026-12-24':'2027-12-17'))
    assert.equal(run("reminderPlan(draft,'2026-12-25',new Date('2026-12-25T08:30').getTime()).next"),at('2027-12-17'))
    run("editor(data.events[0]);$('title').value='Renamed'")
    click('save')
    assert.equal(stored().title,'Renamed')
    assert.equal(stored().onceOn,action==='once'?'2026-12-24':undefined)
  }
})

test('取消提醒清除额外提醒，短月与当周重叠按最近实际时间计算',()=>{
  const {run,click,stored}=editor()
  click('lead',7);click('lead',30);click('extraAlert','once');click('lead',-1);click('save')
  assert.equal(stored().lead,-1)
  assert.equal(stored().extraLeads,undefined)
  assert.equal(stored().onceOn,undefined)
  assert.equal(run("reminderPlan({...draft,repeat:'week',lead:0,extraLeads:[7,14]}).next"),at('2026-12-24'))
  assert.equal(run("reminderPlan({...draft,date:'2026-01-31',repeat:'month',lead:1},'2027-02-22',new Date('2027-02-22').getTime()).next"),at('2027-02-27'))
})

test('原生提醒排期兼容 2.1.1，补发、重叠合并和七次提醒均不重复',()=>{
  const dir=mkdtempSync(join(tmpdir(),'shiri-reminders-'))
  try{
    execFileSync('javac',['--release','11','-d',dir,join(__dirname,'../android/src/cn/shiri/app/DayEvent.java'),join(__dirname,'ReminderCheck.java')])
    execFileSync('java',['-ea','-cp',dir,'cn.shiri.app.ReminderCheck'])
  }finally{rmSync(dir,{recursive:true,force:true})}
})
