'use strict'

// Subscriptions use the date's existing ID so a renewal updates every selected widget.
const billingNames={week:'每周',month:'每月',quarter:'每季度',half:'每半年',year:'每年',twoYears:'每两年',threeYears:'每三年'}
let billFilter='all', billScope='', billCurrency='', manualIndex=0
const isManual=e=>e.subscription&&!e.subscription.auto
const billDate=e=>D.next(e,today)||e.date
const chargeText=s=>Billing.money(s.amount,s.currency)

function billRow({e,date,n}){
  const s=e.subscription, late=n<0
  const art=e.scene==='photo'||['vmiss','bandwagon','racknerd'].includes(e.scene)?`<span class="serviceIcon"><img alt="" src="${coverSrc(e)}" class="${e.scene==='photo'?'own':''}"></span>`:badge(e.motif)
  const span=Math.abs(n)+(english()?' ':'')+dayUnit(n)
  const timing=n===0?tr("今天"):late?tr("已逾期")+' '+span:span+tr('后')
  return btn('detail',`${e.motif.startsWith('svc')?badge(e.motif):art}
    <span class="billName"><strong>${esc(e.title)}</strong><small>${date.replaceAll('-','.')} · ${tr(billingNames[e.repeat])}</small></span>
    <span class="billMoney"><strong>${chargeText(s)}</strong><small class="${late?'late':n<=7?'near':''}">${timing}</small></span>`,
    'billRow','',e.id+'@'+date)
}
function subscriptions(){
  const fx=exchangeTable()
  const {rows,soon,overdue,totals,cny,missing}=Billing.summary(data.events,today,fx.rates)
  const header=`<header class="billHead"><div class="tools">${tool('left',tr("返回"),'goDays')}</div>
    <h1>${tr("订阅管理")}</h1>${btn('newBill',icon('plus',23),'billPlus',tr("添加订阅"))}</header>`
  const convert=data.events.some(canConvert)?btn('pickExisting',icon('repeat',18)+tr("将已有倒数日转为订阅"),'convert link'):''
  if(!rows.length){
    $('page').innerHTML=header+`<div class="billIntro">
      <div class="serviceStack">${['vinyl','racknerd','piggy'].map(key=>`<i class="serviceIcon"><img src="art/${key}.svg" alt=""></i>`).join('')}</div>
      <h2>${tr("记下下一次续费")}</h2><p>${tr("会员、服务器和域名统一管理。订阅会同步显示在倒数日里。")}</p>
      ${btn('newBill',icon('plus',18)+tr("添加订阅"),'primary')}</div>`+convert
    return
  }
  const foreign=totals.some(t=>t.currency!=='CNY')
  const single=totals.find(t=>t.currency===billScope)
  const chosen=single||cny
  const estimate=foreign&&!single
  const money=n=>Billing.money(n,chosen.currency).slice(4)
  const actual=billFilter==='soon'?soon:billFilter==='late'?overdue:billFilter==='manual'?rows.filter(r=>isManual(r.e)):rows
  const filters={all:tr("全部")+' '+rows.length,soon:tr("近 30 天"),late:tr("已逾期"),manual:tr("手动续费")}
  const count=single?rows.filter(({e})=>e.subscription.currency===single.currency).length:rows.length
  const curLabel=foreign?menuField('currencySummary',tr("统计币种"),[
    ['',tr("人民币合计"),cny?'≈ ¥'+Billing.money(cny.upcoming,'CNY').slice(4):'—'],
    ...totals.map(t=>[t.currency,t.currency,Billing.money(t.upcoming,t.currency).slice(4)])
  ],single?.currency||''):`<span>${tr("人民币合计")}</span>`
  const ratesLink=foreign?btn('rates',icon('globe',14)+tr("汇率")+' '+fx.date+icon('right',14),'billRates',tr("参考汇率")):''
  const prefix=single?'':estimate?'≈ ¥':'¥'
  $('page').innerHTML=header+`<div class="billOverview">
    <div class="billTop"><span>${tr("未来 30 天预计续费")}</span>${curLabel}</div>
    ${chosen?`<div class="billAmount"><small>${prefix}</small>${money(chosen.upcoming)}</div>
    <div class="billStats"><div>${tr("月均")}<b>${money(chosen.monthly)}</b></div><div>${tr("年均")}<b>${money(chosen.yearly)}</b></div><div>${tr("订阅数")}<b>${count}</b></div></div>`:
      `<p class="billMissing">${tr("缺少有效汇率")} · ${missing.join(' / ')}</p>`}
    </div>
    <div class="billExplain"><span>${tr("手动续费仅计下一期。")}</span>${ratesLink}</div>
    <div class="billFilter">${Object.entries(filters).map(([key,title])=>btn('billFilter',title+(key==='late'&&overdue.length?` <b>${overdue.length}</b>`:''),key===billFilter?'selected':'','',key)).join('')}</div>
    <div class="card billRows">${actual.length?actual.map(billRow).join(''):`<p>${tr("没有匹配的订阅")}</p>`}</div>
    ${convert}`
}
function canConvert(e){
  return !e.archived&&!e.subscription&&!e.lunar&&!e.festival&&!e.rule
}
function chooseExisting(){
  show('pickExisting',sheetTop(tr("选择已有日子"))+
    `<p class="help">${tr("直接转为订阅，保留封面、提醒和桌面位置。仅支持公历日子。")}</p>`+
    data.events.filter(canConvert).map(e=>btn('convert',badge(e.motif)+`<span class="itemText"><strong>${esc(e.title)}</strong><small>${pretty(occurrence(e))}</small></span>`+icon('right',17),'item','',e.id)).join(''))
}
function startSubscription(e){
  if(e&&!canConvert(e))return
  const item=e?{...e}:{...blank(),group:'订阅',motif:'wallet',scene:'piggy',date:D.add(today,7),lead:1,extraLeads:[3,7],repeat:'month'}
  // If a recurring day has already rolled over, retain the original month-end anchor.
  const index=e&&item.repeat!=='none'?D.cycleIndex(item,today):0
  if(item.repeat==='none')item.repeat='year'
  item.subscription={amount:0,currency:billCurrency||'CNY',auto:false,url:'',index}
  editor(item)
}
function subscriptionFields(e){
  const s=e.subscription
  const amount=s.amount?Billing.input(s.amount,s.currency):''
  return `<div class="formBox billForm">
    <div class="line"><label for="billAmount">${tr("每期费用")}</label>
      <input type="text" inputmode="decimal" id="billAmount" placeholder="0.00" maxlength="14" value="${amount}" autocomplete="off">
      ${menuField('billCurrency',tr("币种"),Billing.currencies.map(c=>[c,c]),s.currency)}</div>
    <label class="line">${tr("自动续费")}<input id="billAuto" type="checkbox" ${s.auto?'checked':''}></label>
    <p id="autoHint">${autoHelp(s.auto)}</p>
    <label class="line">${tr("管理网址")}<input id="billURL" maxlength="2048" type="url" inputmode="url" placeholder="https://" value="${esc(s.url)}"></label>
    </div>`
}
function autoHelp(auto){
  return auto?tr("到期后自动显示下一期。拾日不会代扣或付款。"):tr("到期后保留待续费状态，确认已续费后再顺延。")
}
function subscriptionDates(){
  return `<label class="line">${tr("续费日期")}${dateInput('date',billDate(draft))}</label>
    <label class="line">${tr("计费周期")}${menuField('repeat',tr("计费周期"),menuPairs(billingNames),draft.repeat)}</label>`
}
function chargeInput(t){
  const s=draft.subscription
  if(t.id==='billAuto'){
    if(!t.checked&&s.auto)s.index=manualIndex
    s.auto=t.checked
    $('autoHint').textContent=autoHelp(s.auto)
    skipOnce='';dateFields()
  }else if(t.id==='billCurrency')s.currency=t.value
  else if(t.id==='billURL')s.url=t.value.trim()
}
function readCharge(){
  const s=draft.subscription
  s.currency=$('billCurrency').value
  s.amount=Billing.parseAmount($('billAmount').value.trim(),s.currency)
  if(s.amount===null){
    toast(Billing.digits(s.currency)===0?tr("请输入大于零的整数金额"):tr("请输入有效金额，最多两位小数"))
    $('billAmount').focus();return false
  }
  s.url=$('billURL').value.trim()
  if(s.url&&!s.url.includes('://'))s.url='https://'+s.url
  if(!Billing.validURL(s.url)){
    toast(tr("请输入有效的网页地址"));$('billURL').focus();return false
  }
  if(!Billing.valid(draft)){toast(tr("请检查金额、日期和计费周期"));return false}
  return true
}
function chargeDetails(e){
  const s=e.subscription
  const due=billDate(e)
  const late=isManual(e)&&due<today
  const url=s.url?btn('website',icon('globe',17)+esc(new URL(s.url).hostname)+icon('right',15),'link website'):''
  return `<div class="chargeDetails">
    <div><strong>${chargeText(s)}</strong><small>${tr(billingNames[e.repeat])} · ${s.auto?tr("自动续费"):tr("手动续费")}</small></div>
    <div><p class="${late?'late':''}">${late?tr("已逾期"):tr("续费日期")} · ${pretty(due)}</p>
    ${!e.archived&&isManual(e)?btn('paid',tr("已续费"),'save'):''}</div>${url}</div>`
}
function markRenewed(e){
  if(!e||e.archived||!isManual(e))return
  const renewed=Billing.renew(e)
  if(!renewed){toast(tr("下一期超出支持的日期范围"));return}
  const due=billDate(renewed)
  const message=`${e.title} · ${chargeText(e.subscription)}\n${tr("下次续费")} · ${pretty(due)}\n${tr("仅更新日期，不会付款。")}`
  ask(tr("确认已自行续费一期？"),message,tr("确认续费"),()=>{
    if(find(e.id)===e&&update(renewed)){dismiss(true);render();toast(tr("下次续费")+' · '+pretty(due))}
  })
}
function detachBill(e){
  if(!e?.subscription)return
  ask(tr("转回普通倒数日？"),tr("保留当前续费日期和提醒，移除订阅信息和后续计费周期。"),tr("转为普通倒数日"),()=>{
    if(find(e.id)!==e)return
    const day={...e,date:billDate(e),repeat:'none'}
    delete day.subscription
    if(reminderPlan(e).once){day.lead=0;delete day.extraLeads}
    delete day.onceOn
    changeEvent(day,tr("已转为普通倒数日"))
  },true)
}
