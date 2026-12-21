;(() => {
  'use strict'
  const commonJS = typeof module !== 'undefined' && module.exports
  const D = commonJS ? require('./dates.js') : globalThis.Dates
  const cycles = ['week', ...Object.keys(D.cycleMonths)]
  const currencies = ['CNY','USD','HKD','TWD','JPY','EUR','GBP','SGD','CAD','AUD','KRW','INR',
    'MYR','THB','VND','CHF','TRY','RUB','KZT','NZD','BRL','PHP','MXN']
  const digits = currency => ['JPY','KRW','VND'].includes(currency) ? 0 : 2

  // Store integer minor units. Parsing the fraction as digits avoids floating
  // point errors for prices such as 1.15, and never silently rounds an input.
  const validAmount = amount => Number.isSafeInteger(amount) && amount > 0 && amount <= 999999999
  function parseAmount(text,currency) {
    if (typeof text !== 'string' || !currencies.includes(currency)) return null
    text = text.trim()
    if (!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(text)) return null
    const [whole,part=''] = text.split('.')
    if (!digits(currency) && text.includes('.')) return null
    const amount = Number(whole + part.padEnd(digits(currency),'0'))
    return validAmount(amount) ? amount : null
  }

  function input(amount,currency) {
    if (!Number.isSafeInteger(amount) || amount < 0) return ''
    if (!digits(currency)) return String(amount)
    return Math.floor(amount/100)+'.'+String(amount%100).padStart(2,'0')
  }

  function money(amount,currency) {
    const [whole,fraction] = input(amount,currency).split('.')
    return currency+' '+Number(whole).toLocaleString('en-US')+(fraction ? '.'+fraction : '')
  }

  function validURL(url) {
    if (url === '') return true
    if (typeof url !== 'string' || url.length > 2048 || /[\s\u0000-\u001f\u007f\\]/.test(url) ||
        !/^https?:\/\/[^/?#@]+(?:[/?#]|$)/i.test(url)) return false
    try {
      const link = new URL(url)
      return !!link.hostname && !link.username && !link.password
    } catch { return false }
  }

  function valid(e) {
    const sub = e?.subscription
    return !!sub && !e.lunar && !e.rule && !e.festival && cycles.includes(e.repeat) &&
      typeof sub.auto === 'boolean' && currencies.includes(sub.currency) &&
      validAmount(sub.amount) && validURL(sub.url) && !!D.cycleDate(e,sub.index)
  }

  // Manual renewal records exactly one payment, including when multiple
  // terms are overdue. It must never mark other installments paid by itself.
  function renew(e) {
    if (!valid(e) || e.archived || e.subscription.auto) return null
    const index = (e.subscription.index ?? 0)+1
    if (!D.cycleDate(e,index)) return null
    const updated = {...e, subscription:{...e.subscription,index}}
    delete updated.onceOn
    return updated
  }

  function total(currency,upcoming,sixYears,scale=1n) {
    const round=(value,unit)=>Number((value+unit/2n)/unit)
    return {currency,upcoming:round(upcoming,scale),monthly:round(sixYears,72n*scale),yearly:round(sixYears,6n*scale)}
  }

  function yuan(totals,rates) {
    const missing=[], parts=[]
    let precision=0
    for (const {currency,upcoming,sixYears} of totals.values()) {
      const rate=currency==='CNY'?1:rates?.[currency]
      if (!Number.isFinite(rate)||rate<=0) { missing.push(currency); continue }
      // Convert one minor unit to fen at the quoted decimal precision, including
      // scientific notation. Keep fractional fen until all currencies are added.
      const [base,exponent=0]=String(rate).split('e')
      const [whole,fraction='']=base.split('.')
      const places=fraction.length-Number(exponent)+digits(currency)-2
      precision=Math.max(precision,places)
      parts.push({upcoming,sixYears,places,coefficient:BigInt(whole+fraction)})
    }
    if (missing.length) return {missing,cny:null}
    let due=0n, cost=0n
    for (const part of parts) {
      const factor=part.coefficient*10n**BigInt(precision-part.places)
      due+=part.upcoming*factor
      cost+=part.sixYears*factor
    }
    const cny=total('CNY',due,cost,10n**BigInt(precision))
    if (![cny.upcoming,cny.monthly,cny.yearly].every(Number.isSafeInteger))
      return {missing:[...totals.keys()].filter(code=>code!=='CNY'),cny:null}
    return {missing,cny}
  }

  function summary(events,day = D.today(),rates) {
    const rows = [], soon = [], totals = new Map()
    const end = D.add(day,29)
    for (const e of events) {
      if (e.archived || !valid(e)) continue
      const date = D.next(e,day)
      if (!date) continue
      rows.push({e,date,n:D.diff(day,date)})
      const {amount,currency} = e.subscription
      if (!totals.has(currency)) totals.set(currency,{currency,sixYears:0n,upcoming:0n})
      const group = totals.get(currency)
      // Six years is divisible by both two- and three-year terms. Sum before
      // rounding, using 52 weeks per year only for the annualized rates.
      group.sixYears += BigInt(amount*(e.repeat === 'week' ? 312 : 72/D.cycleMonths[e.repeat]))
      for (const due of D.between(e,day,end)) {
        group.upcoming += BigInt(amount)
        soon.push({e,date:due,n:D.diff(day,due)})
      }
    }
    const byDate = (a,b) => a.n-b.n
    rows.sort(byDate)
    soon.sort(byDate)
    return {rows,overdue:rows.filter(r=>r.n<0),soon,...yuan(totals,rates),
      totals:Array.from(totals.values(), ({currency,sixYears,upcoming}) =>
        total(currency,upcoming,sixYears))}
  }

  const Billing = {cycles,currencies,digits,parseAmount,input,money,validURL,valid,renew,summary}
  if (commonJS) module.exports = Billing
  else globalThis.Billing = Billing
})()
