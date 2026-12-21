;(() => {
  'use strict'
  const commonJS = typeof module !== 'undefined' && module.exports
  const { Solar, Lunar, LunarYear, LunarUtil } = commonJS ? require('./vendor/lunar.js') : globalThis
  const dayMs = 86400000
  const iso = ms => new Date(ms).toISOString().slice(0, 10)

  function today() {
    const now = new Date()
    return iso(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()))
  }

  function valid(date) {
    return typeof date === 'string' && /^\d{4}-\d\d-\d\d$/.test(date) &&
      date >= '1901-01-01' && date <= '2099-12-31' &&
      Number.isFinite(Date.parse(date)) && iso(Date.parse(date)) === date
  }

  // Date-only ISO strings represent UTC midnight. Using them as day numbers
  // avoids 23- and 25-hour local days at daylight saving transitions.
  const diff = (a, b) => (Date.parse(b) - Date.parse(a)) / dayMs
  const add = (date, n) => iso(Date.parse(date) + n * dayMs)

  function lunar(date) {
    const l = Solar.fromYmd(...date.split('-').map(Number)).getLunar()
    return {
      year: l.getYear(), month: l.getMonth(), day: l.getDay(),
      text: l.getMonthInChinese() + '月' + l.getDayInChinese()
    }
  }

  function months(year) {
    return LunarYear.fromYear(year).getMonthsInYear().map(m => {
      const month = m.getMonth()
      const name = (month < 0 ? '闰' : '') + LunarUtil.MONTH[Math.abs(month)] + '月'
      return { month, name, days: m.getDayCount() }
    })
  }

  const solar = (year, month, day) => Lunar.fromYmd(year, month, day).getSolar().toYmd()

  function lunarAnniversary(year, anchor) {
    const y = LunarYear.fromYear(year)
    const m = y.getMonth(anchor.month) || y.getMonth(Math.abs(anchor.month))
    return solar(year, m.getMonth(), Math.min(anchor.day, m.getDayCount()))
  }

  // Use the original day on each recurrence, even after a shorter month.
  function clamped(year, month, day) {
    const last = new Date(Date.UTC(year, month, 0)).getUTCDate()
    return iso(Date.UTC(year, month - 1, Math.min(last, day)))
  }

  const cycleMonths = Object.freeze({month:1, quarter:3, half:6, year:12, twoYears:24, threeYears:36})

  // Count paid terms from the original day. Advancing Feb 28 must not turn a
  // Jan 31 subscription into a permanent 28th-of-the-month subscription.
  function cycleDate({date,repeat}, index = 0) {
    if (!valid(date) || !Number.isInteger(index) || index < 0 || index > diff(date,'2099-12-31')) return null
    if (repeat === 'week') {
      const target = add(date,index*7)
      return valid(target) ? target : null
    }
    const step = cycleMonths[repeat]
    if (!Number.isInteger(step)) return null
    const [y,m,d] = date.split('-').map(Number)
    const target = clamped(y,m+step*index,d)
    return valid(target) ? target : null
  }

  function cycleIndex(event, from = today()) {
    const {date,repeat} = event
    const paid = event.subscription?.index ?? 0
    if (date >= from) return paid
    if (repeat === 'week') return Math.max(paid,Math.ceil(diff(date,from)/7))
    const [y,m] = date.split('-').map(Number)
    const [year,month] = from.split('-').map(Number)
    const index = Math.max(paid,Math.floor(((year-y)*12+month-m)/cycleMonths[repeat]))
    const candidate = cycleDate(event,index)
    return candidate && candidate < from ? index+1 : index
  }

  const ruleText = {eve:'春节前一天',qingming:'清明节气',winter:'冬至节气',
    mother:'五月第二个星期日',father:'六月第三个星期日'}
  const ruleTextEn = {eve:'the day before Chinese New Year',qingming:'Qingming solar term',winter:'winter solstice',
    mother:'second Sunday in May',father:'third Sunday in June'}

  // For 1901–2099 the Gregorian epact correction is constant, and Julian
  // dates in March/April are 13 days behind. Use the Sunday strictly after
  // the ecclesiastical full moon (see https://aa.usno.navy.mil/faq/easter).
  function easter(year, orthodox) {
    const cycle = year % 19
    let offset = (19 * cycle + (orthodox ? 15 : 24)) % 30
    if (!orthodox && (offset === 29 || (offset === 28 && cycle >= 11))) offset--
    const moon = Date.UTC(year, 2, 21 + offset + (orthodox ? 13 : 0))
    return iso(moon + (7 - new Date(moon).getUTCDay()) * dayMs)
  }

  const paschal = {
    ashes:-46, palm:-7, goodFriday:-2, easter:0, ascension:39, pentecost:49,
    orthodoxLent:-48, orthodoxPalm:-7, orthodoxFriday:-2, orthodoxPascha:0,
    orthodoxAscension:39, orthodoxPentecost:49
  }
  const hijri = {hijriYear:[1,1],ashura:[1,10],ramadan:[9,1],fitr:[10,1],arafah:[12,9],adha:[12,10]}
  // Islamic civil calendar (ICU islamic-civil), Friday epoch, 30-year
  // cycles. Regional moon sightings may differ. A Gregorian year may
  // contain two occurrences, so advance by Hijri year instead.
  function nextHijri(rule, from) {
    const [month, day] = hijri[rule]
    const epoch = '0622-07-19'
    const elapsed = diff(epoch, from)
    let year = Math.floor(elapsed * 30 / 10631)
    const withinYear = Math.ceil((month - 1) * 29.5) + day - 1
    for (;; year++) {
      const days = 354 * (year - 1) + Math.floor((11 * year + 3) / 30) + withinYear
      if (days >= elapsed) return add(epoch, days)
    }
  }

  function annual(rule, year) {
    if (rule in paschal) return add(easter(year, rule.startsWith('orthodox')), paschal[rule])
    if (rule === 'eve') return add(solar(year,1,1), -1)
    if (rule === 'mother' || rule === 'father') {
      const may = rule === 'mother'
      const first = new Date(Date.UTC(year,may ? 4 : 5,1))
      return iso(first.getTime() + ((7-first.getUTCDay())%7 + (may ? 7 : 14))*dayMs)
    }
    // In the July table “冬至” is last December, DONG_ZHI is this December.
    const terms = Solar.fromYmd(year,7,1).getLunar().getJieQiTable()
    return terms[rule === 'winter' ? 'DONG_ZHI' : '清明'].toYmd()
  }

  function next(event, from = today()) {
    const { date, repeat } = event
    if (!valid(date)) return null
    if (event.subscription) {
      return cycleDate(event,event.subscription.auto ? cycleIndex(event,from) : event.subscription.index)
    }
    if (!repeat || repeat === 'none' || date >= from) return date
    if (from > '2099-12-31') return null

    let candidate
    if (repeat === 'year' && Object.prototype.hasOwnProperty.call(hijri,event.rule)) {
      candidate = nextHijri(event.rule,from)
    } else if (repeat === 'year' && Object.prototype.hasOwnProperty.call(ruleText,event.rule)) {
      const year = Number(from.slice(0,4))
      candidate = annual(event.rule,year)
      if (candidate < from) candidate = year < 2099 ? annual(event.rule,year+1) : null
    } else if (repeat === 'year' && event.lunar) {
      const anchor = lunar(date)
      const year = lunar(from).year
      candidate = lunarAnniversary(year, anchor)
      if (candidate < from) candidate = lunarAnniversary(year + 1, anchor)
    } else return cycleDate(event,cycleIndex(event,from))
    return valid(candidate) ? candidate : null
  }

  function between(event, start, end) {
    const result = []
    let date = next(event, start)
    while (date && date >= start && date <= end) {
      result.push(date)
      if (!event.repeat || event.repeat === 'none' || (event.subscription && !event.subscription.auto) || date === end) break
      date = next(event, add(date, 1))
    }
    return result
  }

  // IDs are shared with backups and widgets. Append to each block only.
  const festivals = [
    ['元旦','元旦',"New Year's Day",'01-01',false,'gift','festNewYear'],
    ['春节','春節','Chinese New Year','01-01',true,'lantern','festSpring'],
    ['元宵节','元宵節','Lantern Festival','01-15',true,'moon','festLantern'],
    ['劳动节','勞動節','Labour Day','05-01',false,'work','festLabor'],
    ['端午节','端午節','Dragon Boat Festival','05-05',true,'leaf','festDragon'],
    ['七夕节','七夕節','Qixi Festival','07-07',true,'heart','festQixi'],
    ['中秋节','中秋節','Mid-Autumn Festival','08-15',true,'moon','festMoon'],
    ['国庆节','國慶節','National Day of China','10-01',false,'star','festNational'],
    ['除夕','除夕',"Chinese New Year's Eve",'eve',true,'firework','festEve'],
    ['腊八节','臘八節','Laba Festival','12-08',true,'meal','festLaba'],
    ['北方小年','北方小年','Little New Year (North)','12-23',true,'lantern','festLittle'],
    ['南方小年','南方小年','Little New Year (South)','12-24',true,'lantern','festSouth'],
    ['龙抬头','龍抬頭','Dragon Head-Raising Day','02-02',true,'sun','festLongtaitou'],
    ['清明节','清明節','Qingming Festival','qingming',false,'umbrella','festQingming'],
    ['重阳节','重陽節','Double Ninth Festival','09-09',true,'mountain','festChongyang'],
    ['冬至','冬至','Winter Solstice','winter',false,'meal','festWinter'],
    ['情人节','情人節',"Valentine's Day",'02-14',false,'heart','festValentine'],
    ['妇女节','婦女節',"Women's Day",'03-08',false,'flower','festWomen'],
    ['植树节','植樹節','Arbor Day','03-12',false,'leaf','festTree'],
    ['母亲节','母親節',"Mother's Day",'mother',false,'flower','festMother'],
    ['儿童节','兒童節',"Children's Day",'06-01',false,'balloon','festKids'],
    ['父亲节','父親節',"Father's Day",'father',false,'gift','festFather'],
    ['教师节','教師節',"Teachers' Day",'09-10',false,'book','festTeacher'],
    ['圣诞节','聖誕節','Christmas','12-25',false,'gift','festChristmas']
  ].map(([title, titleTw, titleEn, md, lunar, motif, scene], i) => {
    const base = {id:'festival'+i, festivalSet:'cn', title, titleTw, titleEn, lunar, motif, scene, repeat:'year'}
    if (Object.prototype.hasOwnProperty.call(ruleText,md)) return {...base,rule:md,date:annual(md,1901)}
    const date = lunar ? solar(md.startsWith('12-') ? 1900 : 1901, ...md.split('-').map(Number)) : '1901-' + md
    return {...base,date}
  })

  function group(festivalSet, start, rows) {
    return rows.map(([title, titleTw, titleEn, md, motif, scene], i) => {
      const base = {id:'festival'+(start+i), festivalSet, title, titleTw, titleEn, lunar:false, motif, scene, repeat:'year'}
      if (!(md in paschal || md in hijri)) return {...base,date:'1901-'+md}
      ruleText[md] = title
      ruleTextEn[md] = titleEn
      const date = md in hijri ? nextHijri(md,'1901-01-01') : annual(md,1901)
      return {...base,rule:md,date}
    })
  }

  const western = group('western',100,[
    ['主显节','主顯節','Epiphany','01-06','star','festStar'],
    ['圣灰星期三','聖灰星期三','Ash Wednesday','ashes','leaf','festAshes'],
    ['棕枝主日','棕枝主日','Palm Sunday','palm','leaf','festPalms'],
    ['耶稣受难日','耶穌受難日','Good Friday','goodFriday','heart','festCross'],
    ['复活节','復活節','Easter Sunday','easter','sun','festEaster'],
    ['升天节','升天節','Ascension Day','ascension','sun','festAscension'],
    ['五旬节','五旬節','Pentecost','pentecost','flower','festPentecost'],
    ['圣诞节','聖誕節','Christmas','12-25','gift','festChristmas']
  ])
  // Old Calendar tradition. Julian Dec 25 and Jan 6 map to Jan 7 and
  // Jan 19 of the civil calendar throughout the supported period.
  const orthodox = group('orthodox',200,[
    ['东正教圣诞节','東正教聖誕節','Orthodox Christmas','01-07','star','festDomes'],
    ['神显节','神顯節','Theophany','01-19','swim','festTheophany'],
    ['净周一','淨週一','Clean Monday','orthodoxLent','leaf','festCleanMonday'],
    ['圣枝主日','聖枝主日','Palm Sunday','orthodoxPalm','leaf','festPalms'],
    ['圣大星期五','聖大星期五','Great Friday','orthodoxFriday','heart','festCross'],
    ['东正教复活节','東正教復活節','Pascha','orthodoxPascha','sun','festPascha'],
    ['东正教升天节','東正教升天節','Ascension Day','orthodoxAscension','sun','festAscension'],
    ['圣灵降临节','聖靈降臨節','Pentecost','orthodoxPentecost','flower','festPentecost']
  ])
  const islamic = group('islamic',300,[
    ['伊历新年','伊曆新年','Islamic New Year','hijriYear','moon','festHijri'],
    ['阿舒拉日','阿舒拉日','Ashura','ashura','day','festAshura'],
    ['斋月首日','齋月首日','Start of Ramadan','ramadan','lantern','festRamadan'],
    ['开斋节','開齋節','Eid al-Fitr','fitr','gift','festFitr'],
    ['阿拉法特日','阿拉法特日','Day of Arafah','arafah','mountain','festArafah'],
    ['宰牲节','宰牲節','Eid al-Adha','adha','moon','festAdha']
  ])
  const sets = {cn:festivals, western, orthodox, islamic}
  const festivalsFor = key => Object.prototype.hasOwnProperty.call(sets,key) ? sets[key] : festivals
  const allFestivals = Object.values(sets).flat()
  // Only substitute these names in narrow widgets. Details and accessibility use the full title.
  const compact={0:'New Year',1:'Lunar NY',2:'Lantern',4:'Dragon Boat',5:'Qixi',6:'Mid-Autumn',7:'National Day',
    8:'Lunar NY Eve',9:'Laba',10:'Little NY (N)',11:'Little NY (S)',12:'Longtaitou',13:'Qingming',14:'Double Ninth',
    15:'Solstice',16:"Valentine’s",17:"Women’s",19:"Mother’s",20:"Children’s",21:"Father’s",22:"Teachers’",
    101:'Ash Wed',104:'Easter',105:'Ascension',200:'Christmas',206:'Ascension',300:'Hijri NY',302:'Ramadan',304:'Arafah'}
  for(const f of allFestivals)if(compact[f.id.slice(8)])f.shortEn=compact[f.id.slice(8)]
  const Dates = { festivals, festivalsFor, allFestivals, ruleText, ruleTextEn, today, valid, diff, add, lunar, months, solar, next, between,
    cycleMonths, cycleDate, cycleIndex }
  if (commonJS) module.exports = Dates
  else globalThis.Dates = Dates
})()
