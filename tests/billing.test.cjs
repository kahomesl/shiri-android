const test=require('node:test')
const assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const {mkdtempSync,rmSync}=require('node:fs')
const {tmpdir}=require('node:os')
const {join}=require('node:path')
const D=require('../web/dates.js')
const B=require('../web/billing.js')
const subscription=(date='2026-01-31',repeat='month',sub={})=>({
  date,repeat,lunar:false,subscription:{amount:1399,currency:'USD',auto:false,url:'',...sub}
})

test('金额按最小单位读写，拒绝无效金额、超精度金额和不支持的币种',()=>{
  assert.equal(B.parseAmount('1.15','CNY'),115)
  assert.equal(B.parseAmount(' 0.01 ','USD'),1)
  assert.equal(B.parseAmount('.5','HKD'),50)
  assert.equal(B.parseAmount('9.','TWD'),900)
  assert.equal(B.parseAmount('1290','JPY'),1290)
  assert.equal(B.parseAmount('1.10','KRW'),null)
  assert.equal(B.parseAmount('1','XXX'),null)
  for(const bad of ['0','-1','',null,'.','0.00','9.999','Infinity','1e3','1,01','10000000','0x10'])
    assert.equal(B.parseAmount(bad,'USD'),null)
  assert.equal(B.money(123450,'USD'),'USD 1,234.50')
  assert.equal(B.money(123450,'JPY'),'JPY 123,450')
  for(const currency of B.currencies)for(const amount of [1,7,12300,999999999])
    assert.equal(B.parseAmount(B.input(amount,currency),currency),amount)
})

test('订阅校验拒绝损坏的周期、金额、状态、已续期数和非网页链接',()=>{
  const e=subscription()
  assert(B.valid(e))
  for(const sub of [{amount:0},{amount:1.2},{amount:'137'},{amount:1e10},{currency:'xxx'},
    {index:null},{index:-1},{index:1.3},{index:99999999},{index:'1'},{auto:'false'},{url:null}])
    assert(!B.valid(subscription(undefined,undefined,sub)))
  for(const bad of [{repeat:'none'},{repeat:'toString'},{repeat:'__proto__'},{lunar:true},
    {rule:'eve'},{date:'2026-02-29'},{subscription:null}])
    assert(!B.valid({...e,...bad}))
  for(const url of ['https://example.net:8443/account?a=2#up','http://example.net',''])
    assert(B.validURL(url))
  for(const url of ['javascript:alert(1)','file:///local','https://me@site.io','https://site io',
    'https://','https:////site.io','https://user:password@example.com','https://x.io/'+'x'.repeat(2048)])
    assert(!B.validURL(url))
})

test('手动订阅保留逾期项，确认一次只推进一期，保持首次日期和后续提醒',()=>{
  const initial={...subscription(),lead:1,extraLeads:[7],onceOn:'2026-01-31'}
  const feb=B.renew(initial),mar=B.renew(feb)
  assert.equal(D.next(initial,'2026-03-01'),'2026-01-31')
  assert.equal(D.next(feb,'2026-03-01'),'2026-02-28')
  assert.equal(D.next(mar,'2026-03-01'),'2026-03-31')
  assert.equal(mar.date,initial.date)
  assert.equal(mar.subscription.index,2)
  assert.deepEqual(mar.extraLeads,[7])
  assert.equal(mar.onceOn,undefined)
  assert.equal(initial.subscription.index,undefined)
  assert.deepEqual(D.between(feb,'2026-01-01','2026-12-31'),['2026-02-28'])
  assert.equal(B.renew({...initial,archived:true}),null)
  assert.equal(B.renew(subscription('2099-12-31')),null)
})

test('七种周期从首次到期日推算，短月与闰年不改变锚点，自动转手动不回退',()=>{
  const next={week:'2024-02-07',month:'2024-02-29',quarter:'2024-04-30',half:'2024-07-31',
    year:'2025-01-31',twoYears:'2026-01-31',threeYears:'2027-01-31'}
  for(const [repeat,date] of Object.entries(next)){
    const e=subscription('2024-01-31',repeat,{auto:true})
    assert.equal(D.next(e,e.date),e.date)
    assert.equal(D.next(e,'2024-02-01'),date)
    assert.equal(B.renew(e),null)
    const index=D.cycleIndex({date:e.date,repeat},'2024-02-01')
    assert.equal(index,1)
    assert.equal(D.next(subscription(e.date,repeat,{index}),'2028-01-01'),date)
  }
  const annual=subscription('2024-02-29','year',{auto:true,index:1})
  assert.equal(D.next(annual,'2024-02-01'),'2025-02-28')
  assert.equal(D.next(annual,'2027-03-01'),'2028-02-29')
  assert.equal(D.next(annual,'2099-03-01'),null)
  const quarterly=subscription('2024-01-31','quarter',{auto:true})
  assert.deepEqual(D.between(quarterly,'2024-04-01','2024-12-31'),['2024-04-30','2024-07-31','2024-10-31'])
})

test('按币种汇总，不加总普通记录或归档项，周付按未来30天实际次数计费',()=>{
  const first=subscription('2026-01-01','week',{amount:100,auto:true})
  const second=subscription('2026-01-30','year',{amount:75,auto:true})
  const third=subscription('2026-01-31','quarter',{amount:120,currency:'CNY'})
  const late=subscription('2025-12-31','twoYears',{amount:300,currency:'CNY'})
  const result=B.summary([first,second,third,late,{...first,archived:true},{date:'2026-01-03'}],'2026-01-01')
  assert.deepEqual(result.overdue.map(row=>row.e),[late])
  assert.deepEqual(result.rows.map(row=>row.n),[-1,0,29,30])
  assert.deepEqual(result.soon.map(row=>row.n),[0,7,14,21,28,29])
  assert.deepEqual(result.totals,[
    {currency:'USD',monthly:440,yearly:5275,upcoming:575},
    {currency:'CNY',monthly:53,yearly:630,upcoming:0}
  ])
  const fractional=subscription('2026-01-01','threeYears',{amount:1})
  assert.deepEqual(B.summary([fractional,fractional,fractional],'2026-01-01').totals,
    [{currency:'USD',monthly:0,yearly:1,upcoming:3}])
})

test('人民币预测覆盖含今天的 30 天，保留原币分组并按日元、韩元、越南盾主单位换算',()=>{
  const day='2026-01-01'
  const events=[
    subscription(day,'week',{amount:100,auto:true}),
    subscription('2026-01-30','month',{currency:'CNY',amount:1200}),
    subscription(day,'month',{currency:'JPY',amount:1200}),
    subscription(day,'month',{currency:'KRW',amount:9000}),
    subscription(day,'month',{currency:'VND',amount:10000}),
    {...subscription(day,'year',{currency:'EUR'}),archived:true},
    subscription(day,'month',{currency:'GBP',amount:0}),{date:day}
  ]
  const result=B.summary(events,day,{USD:7.1234,CNY:99,JPY:0.04,KRW:0.005,VND:0.00028})
  assert.deepEqual(result.missing,[])
  assert.deepEqual(result.cny,{currency:'CNY',upcoming:14342,monthly:13867,yearly:166402})
  assert.deepEqual(result.totals,B.summary(events,day).totals)
  assert.equal(result.soon.length,9)
  assert.doesNotThrow(()=>JSON.stringify(result))
})

test('单币种也折人民币，半分向上取整，跨币种和跨期合计均只舍入一次',()=>{
  const day='2026-01-01'
  const single=subscription(day,'quarter',{amount:100})
  assert.deepEqual(B.summary([single],day,{USD:1.005}).cny,
    {currency:'CNY',upcoming:101,monthly:34,yearly:402})
  const tiny=subscription(day,'month',{amount:5000000})
  assert.deepEqual(B.summary([tiny],day,{USD:1e-7}).cny,
    {currency:'CNY',upcoming:1,monthly:1,yearly:6})
  const plans=['USD','EUR'].map(currency=>subscription(day,'month',{currency,amount:1}))
  assert.deepEqual(B.summary(plans,day,{USD:0.3,EUR:0.3}).cny,
    {currency:'CNY',upcoming:1,monthly:1,yearly:7})
  const local=subscription('2026-01-31','month',{currency:'CNY',amount:500})
  assert.deepEqual(B.summary([local],day).cny,{currency:'CNY',upcoming:0,monthly:500,yearly:6000})
})

test('汇率缺失或无效时列明去重后的币种，绝不返回部分人民币合计',()=>{
  const events=['CNY','USD','USD','JPY','EUR'].map(currency=>subscription('2026-01-01','year',{currency}))
  for(const USD of [undefined,null,0,-1,'7.5',NaN,Infinity]){
    const result=B.summary(events,'2026-01-02',{USD,EUR:8})
    assert.equal(result.cny,null)
    assert.deepEqual(result.missing,['USD','JPY'])
    assert.equal(result.totals.length,4)
    assert.equal(result.overdue.length,5)
  }
  assert.deepEqual(B.summary(events,'2026-01-01',null).missing,['USD','JPY','EUR'])
})

test('原生桌面与提醒的手动/自动订阅时间和 JS 一致',()=>{
  const lines=[]
  for(const repeat of B.cycles)for(const auto of [false,true])for(const index of [0,1,3]){
    const e=subscription(repeat==='year'?'2024-02-29':'2024-01-31',repeat,{auto,index})
    for(const day of ['2023-12-31','2024-01-31','2024-02-29','2024-03-01','2026-05-03',
      '2028-02-28','2028-02-29','2028-03-01','2099-12-31'])
      lines.push([e.date,repeat,index,!auto,day,String(D.next(e,day))].join(' '))
  }
  const dir=mkdtempSync(join(tmpdir(),'shiri-billing-'))
  try{
    execFileSync('javac',['--release','11','-d',dir,join(__dirname,'../android/src/cn/shiri/app/DayEvent.java'),join(__dirname,'BillingCheck.java')])
    execFileSync('java',['-ea','-cp',dir,'cn.shiri.app.BillingCheck'],{input:lines.join('\n'),timeout:10000})
  }finally{rmSync(dir,{recursive:true,force:true})}
})
