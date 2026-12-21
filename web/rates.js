'use strict'

// CC0 exchange-api snapshot. One CNY in each supported currency.
const bundledRates={"date":"2026-12-20","cny":{"cny":1,"usd":0.14914425,"hkd":1.16861871,"twd":4.93958673,"jpy":24.12624462,"eur":0.13976629,"gbp":0.11677841,"sgd":0.19424151,"cad":0.21516747,"aud":0.23083913,"krw":200.70830995,"inr":13.77511141,"myr":0.62435819,"thb":5.09672587,"vnd":3885.53274874,"chf":0.1296968,"try":7.66363594,"rub":12.45777278,"kzt":69.13761899,"nzd":0.2787177,"brl":0.84575795,"php":9.56930846,"mxn":3.00081681}}

let activeTable, refreshingRates=false

// Never accept a mixed-date table. Keep only the currencies Shiri actually supports.
function rateTable({date,cny}){
  if(typeof date!=='string'||!D.valid(date)||cny?.cny!==1)throw Error('invalid table')
  const rates={},quotes={}
  for(const code of Billing.currencies){
    const key=code.toLowerCase(),quote=cny[key]
    if(!Number.isFinite(quote)||quote<.00001||quote>1000000)throw Error('invalid rate')
    quotes[key]=quote
    rates[code]=Number((1/quote).toFixed(10))
  }
  return {date,rates,source:{date,cny:quotes}}
}

function exchangeTable(){
  if(activeTable)return activeTable
  activeTable=rateTable(bundledRates)
  try{
    const raw=host?.cachedRates?.()
    if(raw){
      const cached=rateTable(JSON.parse(raw))
      if(cached.date>=activeTable.date&&cached.date<=D.add(today,1))activeTable=cached
    }
  }catch{} // A broken cache must never block access to subscriptions.
  return activeTable
}

function showRates(){
  const {date,rates}=exchangeTable()
  const used=Billing.summary(data.events,today,rates).totals.filter(t=>t.currency!=='CNY')
  show('rates',sheetTop(tr("参考汇率"))+`<div class="fxTable">
    <div class="fxTop"><span>${tr("汇率日期")} · ${date}</span>
    <button data-do="refreshRates" ${refreshingRates?'disabled':''}>${icon('repeat',16)}${tr(refreshingRates?'正在更新汇率…':'更新汇率')}</button></div>
    ${used.map(({currency})=>{
      const scale=rates[currency]<.01?1000:rates[currency]<.1?100:1
      return `<div class="fxRow"><b>${scale} ${currency}</b><span>≈ ¥${Number((rates[currency]*scale).toFixed(6))}</span></div>`
    }).join('')}
    </div><div class="help fxNotes"><p>${tr("按计费周期估算月均和年均，未来 30 天包含今天。")}${english()?' ':''}${tr("估算仅供参考，以实际扣款为准。")}</p>
    <p>${tr("来源")} · fawazahmed0/exchange-api<br>${tr("点更新时只下载公开汇率表，不会发送订阅名称或金额。")}</p></div>`)
}

function refreshRates(){
  if(refreshingRates||sheet!=='rates')return
  refreshingRates=true
  try{if(host?.refreshRates?.()){showRates();return}}catch{}
  onRates('')
}

function onRates(raw){
  if(!refreshingRates)return
  refreshingRates=false
  let message='更新失败，已保留原汇率'
  try{
    const next=rateTable(JSON.parse(raw)), current=exchangeTable()
    if(next.date>D.add(today,1)||next.date<current.date)throw Error('out of date')
    if(next.date===current.date&&Billing.currencies.every(c=>next.rates[c]===current.rates[c])){
      message='暂无更新的汇率'
    }else if(host.cacheRates(JSON.stringify(next.source))){
      activeTable=next
      message='已更新汇率'
    }
  }catch{}
  if(section!=='subscriptions')return
  subscriptions()
  if(sheet==='rates')showRates()
  toast(tr(message))
}
