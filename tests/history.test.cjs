const {test}=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
const vm=require('node:vm')
const read=file=>readFileSync(join(__dirname,'..','web',file),'utf8')
const days=vm.runInNewContext(read('history.js')+'\nhistoryDays')

test('366 天都包含三类内容，所有条目的年份、类型和正文完整',()=>{
  assert.equal(Object.keys(days).length,366)
  for(let i=1;i<=366;i++){
    const key=new Date(Date.UTC(2024,0,i)).toISOString().slice(5,10)
    const entries=days[key]
    assert(entries.length>3,key)
    assert.equal(new Set(entries.map(([,,type=1])=>type)).size,3,key)
    const records=new Set()
    for(const [year,text,type=1] of entries){
      assert(Number.isInteger(year)&&year>0,key)
      assert.equal(new Date(String(year).padStart(4,'0')+'-'+key).toISOString().slice(5,10),key)
      assert([1,2,3].includes(type),key)
      assert.match(text,/^[^<>\n]+。$/)
      assert.doesNotMatch(text,/检测到错误|来源请求|\$\{\{delimiter/)
      records.add(JSON.stringify([year,text,type]))
    }
    assert.equal(records.size,entries.length,key)
  }
})

test('闰日、原始库缺日和相邻日期的历史条目',()=>{
  for(const [key,year,part] of [['02-29',2012,'晴空塔'],['05-04',1919,'五四运动'],
    ['06-06',1944,'诺曼底'],['07-20',1969,'登月舱'],['07-21',1969,'阿姆斯特朗'],
    ['10-01',1949,'开国大典'],['12-20',1999,'澳门回归']]){
    assert(days[key].some(([y,t])=>year===y&&t.includes(part)),key)
  }
  assert(!days['12-19'].some(([,t])=>t.includes('澳门回归')))
  assert(days['09-25'].some(([year,text,type])=>year===1881&&type===2&&text.includes('鲁迅')))
  assert(days['10-19'].some(([year,text,type])=>year===1936&&type===3&&text.includes('鲁迅')))
  assert(days['01-08'].some(([year,text,type])=>year===1976&&type===3&&text.includes('周恩来')))
  assert(days['10-27'].some(([year,text,type])=>year===1858&&type===2&&text.includes('罗斯福')))
})

// Run the calendar's own event handlers with no personal data or holiday entries.
function calendar(today,overrides={}){
  const nodes={},handlers={},noop=()=>{}
  const document={
    getElementById:id=>nodes[id]??={},
    addEventListener:(name,fn)=>{handlers[name]=fn},
    body:{classList:{add:noop,remove:noop}},documentElement:{classList:{toggle:noop}}
  }
  const context={historyDays:{...days,...overrides},Dates:{...require('../web/dates.js'),today:()=>today,festivals:[]},
    document,widgetId:0,choice:'',setTimeout:noop,clearTimeout:noop,localStorage:{getItem:()=>null},
    window:{scrollTo:noop},matchMedia:()=>({addEventListener:noop})}
  vm.runInNewContext(['i18n.js','icons.js','look.js','pickers.js','timeline.js','app.js'].map(read).join('\n'),context)
  const click=(action,value)=>handlers.click({target:{closest:()=>({dataset:{do:action,value}})}})
  click('go','calendar')
  return {nodes,click,resume:d=>{today=d;handlers.visibilitychange()},openWidget:context.openHistoryToday}
}

test('从历史小组件进入当天日历与时间线，不沿用之前翻看的日期',()=>{
  const {nodes,click,openWidget}=calendar('2024-10-01')
  click('month','1')
  click('selectDate','2024-11-20')
  openWidget()
  assert.match(nodes.page.innerHTML,/2024年10月/)
  assert.match(nodes.sheet.innerHTML,/10月1日/)
  assert.match(nodes.sheet.innerHTML,/开国大典/)
  assert.equal((nodes.sheet.innerHTML.match(/<li>/g)||[]).length,days['10-01'].length)
})

test('Android 桌面打包使用的月日数据与日历完全一致',()=>{
  assert.equal(JSON.stringify(require('../web/history.js')),JSON.stringify(days))
})

test('条目最多的一天可查看完整时间线，各分类数与原始数据一致',()=>{
  const [key,entries]=Object.entries(days).sort((a,b)=>b[1].length-a[1].length)[0]
  const {nodes,click}=calendar('2024-'+key)
  assert(nodes.page.innerHTML.includes('查看全部 '+entries.length+' 条'))
  click('history','2024-'+key)
  for(let type=0;type<=3;type++){
    if(type)click('historyFilter',String(type))
    const filtered=entries.filter(([,,kind=1])=>!type||kind===type)
    const years=Array.from(nodes.sheet.innerHTML.matchAll(/<li><strong>(\d+) 年/g),m=>Number(m[1]))
    assert.deepEqual(years,Array.from(filtered,entry=>entry[0]).sort((a,b)=>a-b))
    assert(nodes.sheet.innerHTML.includes('aria-pressed="true">'+['全部','事件','诞辰','逝世'][type]+'<span>'+filtered.length+'</span>'))
    assert.match(nodes.sheet.innerHTML,/中文维基百科贡献者.*\n.*PrintNow.*\n.*creativecommons/)
  }
})

test('允许同年同类和不同类别的记录，切换分类回到顶部并保留精选摘要',()=>{
  const entries=[[1949,'精选甲。'],[1964,'精选乙。'],[1958,'精选丙。'],
    [1949,'补充事件。',1],[1949,'甲出生。',2],[1949,'乙逝世。',3],[95,'早年事件。',1]]
  const {nodes,click,resume}=calendar('2024-10-02',{'10-01':entries})
  click('selectDate','2024-10-01')
  assert.match(nodes.page.innerHTML,/精选甲。/)
  click('history','2024-10-01')
  assert.match(nodes.sheet.innerHTML,/早年事件。.*精选甲。.*补充事件。.*诞辰.*甲出生。.*逝世.*乙逝世。.*精选乙。/)
  nodes.sheet.scrollTop=250
  click('historyFilter','1')
  assert.equal(nodes.sheet.scrollTop,0)
  assert.match(nodes.sheet.innerHTML,/精选甲。.*补充事件。/)
  assert.doesNotMatch(nodes.sheet.innerHTML,/甲出生|乙逝世/)
  click('historyFilter','2')
  assert.match(nodes.sheet.innerHTML,/甲出生。/)
  assert.doesNotMatch(nodes.sheet.innerHTML,/精选甲|乙逝世/)
  nodes.sheet.scrollTop=120
  resume('2024-10-03')
  assert.equal(nodes.sheet.scrollTop,120)
  assert.match(nodes.sheet.innerHTML,/10月1日/)
  assert.match(nodes.sheet.innerHTML,/aria-pressed="true">诞辰/)
  click('historyFilter','3')
  assert.match(nodes.sheet.innerHTML,/乙逝世。/)
  assert.doesNotMatch(nodes.sheet.innerHTML,/甲出生|精选甲/)
  click('historyFilter','0')
  assert.equal(nodes.sheet.innerHTML.match(/<li>/g).length,entries.length)
  click('close')
  click('history','2024-10-01')
  assert.match(nodes.sheet.innerHTML,/aria-pressed="true">全部/)
  assert.equal(entries[0][1],'精选甲。')
})

test('无该类条目时可返回全部，跨年刷新到当天的完整时间线',()=>{
  const {nodes,click,resume}=calendar('2026-12-31',{'12-31':days['12-31'].slice(0,3)})
  click('history','2026-12-31')
  click('historyFilter','3')
  assert.match(nodes.sheet.innerHTML,/当天暂无逝世记录/)
  click('historyFilter','0')
  assert.doesNotMatch(nodes.sheet.innerHTML,/暂无逝世记录/)
  click('historyFilter','2')
  resume('2027-01-01')
  assert.match(nodes.sheet.innerHTML,/aria-pressed="true">全部/)
  assert.equal(nodes.sheet.innerHTML.match(/<li>/g).length,days['01-01'].length)
})

test('组件按排序前的序号定位同年条目，滚动时为吸顶标题留空，错误序号回到顶部',()=>{
  const entries=[[1950,'甲。'],[1952,'乙。'],[1940,'丙。'],[1950,'丁出生。',2]]
  const {nodes,click,openWidget}=calendar('2024-03-12',{'03-12':entries})
  click('history','2024-03-12')
  click('historyFilter','1')
  const focused=[]
  const children=entries.map((_,i)=>({
    classList:{add:name=>{if(name==='historyFocus')focused.push(i)}},
    getBoundingClientRect:()=>({top:180+i*100})
  }))
  nodes.sheet.querySelector=selector=>selector==='.historyList'?{children}:{getBoundingClientRect:()=>({bottom:170})}
  openWidget(3)
  assert.deepEqual(focused,[2])
  assert.equal(nodes.sheet.scrollTop,200)
  assert.match(nodes.sheet.innerHTML,/aria-pressed="true">全部/)
  openWidget(0)
  assert.deepEqual(focused,[2,1])
  for(const invalid of [-1,4,1.8,'invalid',undefined]){
    openWidget(invalid)
    assert.equal(nodes.sheet.scrollTop,0)
  }
  assert.deepEqual(focused,[2,1])
})

test('历史摘要跟随选择，时间线升序，切换月份和返回今天不改变日子列表',()=>{
  const {nodes,click}=calendar('2024-02-28')
  assert.match(nodes.page.innerHTML,/历史上的今天.*2月28日/)
  click('selectDate','2024-02-29')
  assert.match(nodes.page.innerHTML,/首都国际机场/)
  assert.doesNotMatch(nodes.page.innerHTML,/class="[^"]*marked/)
  click('history','2024-02-29')
  assert.match(nodes.sheet.innerHTML,/1940 年.*2008 年.*2012 年/)
  assert.match(nodes.sheet.innerHTML,/资料来源/)
  click('close')
  click('month','1')
  assert.match(nodes.page.innerHTML,/历史上的今天.*3月1日/)
  click('today')
  assert.match(nodes.page.innerHTML,/历史上的今天.*2月28日/)
  assert.match(nodes.page.innerHTML,/还没有日子/)
})

test('跨年自动更新浏览中的当天，保留手动选定的日期',()=>{
  const {nodes,click,resume}=calendar('2026-12-31')
  click('history','2026-12-31')
  resume('2027-01-01')
  assert.match(nodes.sheet.innerHTML,/1月1日/)
  assert.match(nodes.page.innerHTML,/2027年1月/)
  click('close')
  click('selectDate','2027-01-03')
  resume('2027-01-02')
  assert.match(nodes.page.innerHTML,/历史上的今天.*1月3日/)
})
