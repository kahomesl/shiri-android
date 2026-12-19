const test = require('node:test')
const assert = require('node:assert/strict')
const D = require('../web/dates.js')

test('只接受支持年限内真实存在的 YYYY-MM-DD 日期', () => {
  for (const d of ['1901-01-01', '2000-02-29', '2099-12-31']) assert.ok(D.valid(d))
  for (const d of ['1900-12-31', '2100-01-01', '2023-02-29', '2024-04-31',
    '2024-2-01', '2024-13-01', '2024-12-00', '2024-01-01T00:00:00Z', null, 1]) {
    assert.equal(D.valid(d), false)
  }
})

test('今天按本地年月日，跨夏令时、跨年度仍按自然日计算', () => {
  const now = new Date()
  assert.equal(D.today(), new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())).toISOString().slice(0, 10))
  assert.equal(D.diff('2024-03-10', '2024-03-11'), 1)
  assert.equal(D.diff('2024-11-04', '2024-11-03'), -1)
  assert.equal(D.diff('2024-12-31', '2024-12-31'), 0)
  assert.equal(D.add('2024-12-31', 1), '2025-01-01')
  assert.equal(D.add('2024-03-01', -1), '2024-02-29')
})

test('不重复事件保留过去日期，不出现在范围外', () => {
  const e = { date: '2026-05-01', repeat: 'none' }
  assert.equal(D.next(e, '2026-05-02'), e.date)
  assert.deepEqual(D.between(e, '2026-05-02', '2026-05-31'), [])
  assert.deepEqual(D.between(e, '2026-04-01', '2026-05-01'), [e.date])
})

test('每周重复包含首尾两天，且从原日期开始', () => {
  const e = { date: '2024-12-29', repeat: 'week' }
  assert.equal(D.next(e, '2024-12-01'), e.date)
  assert.equal(D.next(e, '2024-12-30'), '2025-01-05')
  assert.deepEqual(D.between(e, '2024-12-29', '2025-01-12'), [e.date, '2025-01-05', '2025-01-12'])
  assert.deepEqual(D.between(e, '2025-01-12', '2025-01-01'), [])
})

test('每月 31 日跨过短月仍回到 31 日', () => {
  const e = { date: '2023-12-31', repeat: 'month' }
  assert.deepEqual(D.between(e, '2023-01-01', '2024-04-30'),
    [e.date, '2024-01-31', '2024-02-29', '2024-03-31', '2024-04-30'])
  assert.equal(D.next(e, '2025-02-28'), '2025-02-28')
  assert.equal(D.next({ ...e, date: '2023-12-01' }, '2024-12-31'), '2025-01-01')
})

test('闰日生日到平年取 2 月底，闰年恢复 29 日', () => {
  const e = { date: '2020-02-29', repeat: 'year' }
  assert.deepEqual(D.between(e, '2022-02-28', '2024-03-01'), ['2022-02-28', '2023-02-28', '2024-02-29'])
})

test('农历转换和闰月列表', () => {
  assert.deepEqual(D.lunar('2024-02-10'), { year: 2024, month: 1, day: 1, text: '正月初一' })
  assert.deepEqual(D.months(2023)[2], { month: -2, name: '闰二月', days: 29 })
  assert.equal(D.months(2024).length, 12)
  for (const d of ['1901-01-01', '2023-03-22', '2024-02-10', '2099-12-31']) {
    const {year, month, day} = D.lunar(d)
    assert.equal(D.solar(year, month, day), d)
  }
})

test('闰二月生日在无闰二月时回退普通二月，恢复闰月后仅出现一次', () => {
  const e = { date: '2023-03-22', repeat: 'year', lunar: true }
  assert.equal(D.next(e, '2023-03-23'), '2024-03-10')
  assert.deepEqual(D.between(e, '2042-01-01', '2042-12-31'), ['2042-03-22'])
})

test('农历年末按农历年份和真实月长计算', () => {
  const e = { date: '2024-02-09', repeat: 'year', lunar: true }
  assert.equal(D.next(e, '2025-01-01'), '2025-01-28')
  assert.equal(D.next(e, '2025-01-29'), '2026-02-16')
  assert.equal(D.next({ ...e, date: '2024-02-10' }, '2026-02-17'), '2026-02-17')
})

test('超过有效日期范围时返回 null', () => {
  for (const repeat of ['week', 'month', 'year']) {
    assert.equal(D.next({date: '2099-12-30', repeat}, '2099-12-31'), null)
  }
  assert.equal(D.next({date: '2099-12-30', repeat: 'year', lunar: true}, '2099-12-31'), null)
})

test('桌面小组件使用的节日日期表与应用内年度重复计算一致', () => {
  for (const festival of D.festivals) {
    const days = D.between(festival, festival.date, '2099-12-31')
    assert.equal(days.length, 199)
    for (const from of ['1902-07-01', '2026-12-18', '2027-02-06', '2027-09-16', '2099-11-30']) {
      assert.equal(days.find(d => d >= from) || null, D.next(festival, from))
    }
  }
})

// https://www.usccb.org/resources/2026cal.pdf • https://www.oca.org/fs/paschal-cycle
test('西方基督教与东正教老历按各自历法计算，包括同日和相差五周的年份',()=>{
  const western=D.festivalsFor('western'), orthodox=D.festivalsFor('orthodox')
  const dates=events=>events.map(f=>D.next(f,'2026-01-01').slice(5))
  assert.deepEqual(dates(western),['01-06','02-18','03-29','04-03','04-05','05-14','05-24','12-25'])
  assert.deepEqual(dates(orthodox),['01-07','01-19','02-23','04-05','04-10','04-12','05-21','05-31'])
  for(const [f,expected] of [
    [western[4],['2026-04-05','2027-03-28','2028-04-16','2029-04-01','2030-04-21']],
    [orthodox[5],['2026-04-12','2027-05-02','2028-04-16','2029-04-08','2030-04-28']]
  ]){
    assert.deepEqual(D.between(f,'2026-01-01','2030-12-31'),expected)
    const all=D.between(f,'1901-01-01','2099-12-31')
    assert.equal(all.length,199)
    assert(all.every(d=>new Date(d).getUTCDay()===0))
    assert.equal(D.next(f,'2099-12-31'),null)
  }
})

test('伊斯兰民用历逐项匹配 ICU 的日期，加入个人日子后仍能在公历同年出现两次',()=>{
  const fmt=new Intl.DateTimeFormat('en-US-u-ca-islamic-civil',{timeZone:'UTC',month:'numeric',day:'numeric'})
  const islamic=D.festivalsFor('islamic')
  const expected=['1/1','1/10','9/1','10/1','12/9','12/10']
  islamic.forEach((f,i)=>{
    const days=D.between(f,'1901-01-01','2099-12-31')
    assert.equal(days.length,i===3 ? 206 : 205)
    for(const date of days)assert.equal(fmt.format(new Date(date)),expected[i],date)
    assert.equal(D.next(f,'2099-12-31'),null)
  })
  const anchor={date:'2030-01-06',repeat:'year',rule:'ramadan'}
  assert.deepEqual(D.between(anchor,'2029-01-01','2030-12-31'),['2030-01-06','2030-12-26'])
  assert.equal(D.next(anchor,'2030-01-07'),'2030-12-26')
})

test('节日与节气跨年按各自规则计算，除夕不固定为腊月三十', () => {
  const get=title=>D.festivals.find(e=>e.title===title)
  for(const [year,expected] of [
    [2025,['01-28','04-04','12-21','05-11','06-15']],
    [2026,['02-16','04-05','12-22','05-10','06-21']],
    [2027,['02-05','04-05','12-22','05-09','06-20']],
    [2028,['01-25','04-04','12-21','05-14','06-18']]
  ]){
    const given=['除夕','清明节','冬至','母亲节','父亲节'].map(title=>D.next(get(title),year+'-01-01').slice(5))
    assert.deepEqual(given,expected)
  }
  assert.equal(D.next(get('北方小年'),'2026-12-19'),'2027-01-30')
  assert.equal(D.next(get('南方小年'),'2026-12-19'),'2027-01-31')
  assert.equal(D.next(get('重阳节'),'2027-01-01'),'2027-10-08')
  for(let year=1901;year<=2099;year++){
    const eve=D.next(get('除夕'),year+'-01-01')
    assert.equal(D.add(eve,1),D.solar(year,1,1))
  }
})

test('新节日加入个人日子后，保存、导出和合并备份都保留年度规则',()=>{
  const vm=require('node:vm')
  const read=file=>require('node:fs').readFileSync(require.resolve('../web/'+file+'.js'),'utf8')
  const prefix=read('app').split('function commit(')[0]
  const api=vm.runInNewContext(read('icons')+'\n'+read('customize')+'\n'+prefix+'\n;({holidays,prepare,validate,defaults})',{
    Dates:D,window:{Native:{load:()=>''}},crypto:require('node:crypto').webcrypto,matchMedia:()=>({})
  })
  const saved=api.holidays.slice(8).map(h=>api.prepare({...h,festival:false,origin:h.id,id:require('crypto').randomBytes(12).toString('hex'),date:D.next(h,'2026-01-01')}))
  const backup=JSON.parse(JSON.stringify({...api.defaults,events:saved}))
  api.validate(backup)
  for (const e of backup.events){
    const original=D.festivals.find(f=>f.id===e.origin)
    const copy=api.prepare(e)
    const first=D.next(original,'2027-01-01')
    assert.equal(D.next(copy,'2027-01-01'),first)
    if(e.lunar||e.rule)assert(copy.lunarDates.includes(first))
  }
  backup.events[0].origin='festival24'
  assert.throws(()=>api.validate(backup))
})
