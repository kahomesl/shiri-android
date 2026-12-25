const test=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
const vm=require('node:vm')
const read=name=>readFileSync(join(__dirname,'..','web',name),'utf8')
const api=vm.runInNewContext(read('icons.js')+'\n'+read('customize.js')+
  '\n;({scenes,sceneGroups,motifs,motifGroups,coverSrc,validCover,textColor})',{host:{},widgetColors:require('../web/widget-colors.js')})

test('内置封面全部可选且与旧版兼容，文字颜色和离线文件齐备',()=>{
  const keys=Object.values(api.sceneGroups).flat()
  assert.equal(keys.length,89)
  assert.deepEqual(keys.slice(0,3),['sea','dusk','mint'])
  assert.equal(new Set(keys).size,keys.length)
  for(const scene of keys){
    assert(api.validCover({scene}))
    const src=api.coverSrc({scene})
    assert.match(api.textColor(scene),/^#[0-9a-f]{3,6}$/)
    const svg=read(src)
    assert.match(svg,/viewBox="0 0 720 440"/)
    const local=svg.replace(/xlink:href="data:image\/png;base64,[a-zA-Z0-9+\/=]+"/g,'')
    assert.doesNotMatch(local,/<script|<foreignObject|href="(?!#)/i)
  }
})

test('60 枚图标均有分组，旧版图标标识继续可用',()=>{
  const keys=Object.values(api.motifGroups).flat()
  assert.equal(keys.length,60)
  assert.equal(new Set(keys).size,60)
  assert.deepEqual(keys.sort(),Object.keys(api.motifs).sort())
  for(const key of 'day cake heart plane book work leaf gift lantern moon star mountain'.split(' ')){
    assert(keys.includes(key))
  }
})

test('安卓相册封面只接受对应的本机图像标识',()=>{
  const id='bd'.repeat(32)
  const photo={scene:'photo',photo:id}
  assert(api.validCover(photo))
  assert.equal(api.coverSrc(photo),'covers/'+id+'.jpg')
  for(const value of ['','../../../x.jpg',id+'a','content://user/image','data:image/jpeg;base64,AAA=',undefined]){
    assert(!api.validCover({scene:'photo',photo:value}))
  }
  assert(!api.validCover({scene:'sea',photo:id}))
})

test('24 个节日使用不同的插画，旧版 8 个编号和场景保持兼容',()=>{
  const D=require('../web/dates.js')
  const scenes=['festNewYear','festSpring','festLantern','festLabor','festDragon','festQixi','festMoon','festNational']
  const titles=['元旦','春节','元宵节','劳动节','端午节','七夕节','中秋节','国庆节']
  assert.equal(D.festivals.length,24)
  assert.equal(new Set(D.festivals.map(f=>f.scene)).size,24)
  D.festivals.forEach((f,i)=>{
    assert.equal(f.id,'festival'+i)
    if(i<8){
      assert.equal(f.title,titles[i])
      assert.equal(f.scene,scenes[i])
    }
    assert(f.scene.startsWith('fest'))
    assert(api.sceneGroups['岁时节日'].includes(f.scene))
    assert(api.motifs[f.motif])
  })
})

test('四组节日封面、配色和三语名称齐备，每组内各有专属封面',()=>{
  const D=require('../web/dates.js')
  const groups=['cn','western','orthodox','islamic'].map(D.festivalsFor)
  assert.deepEqual(groups.map(items=>items.length),[24,8,8,6])
  assert.deepEqual(D.allFestivals,groups.flat())
  assert.equal(new Set(D.allFestivals.map(f=>f.id)).size,D.allFestivals.length)
  assert.equal(D.festivalsFor('unknown'),D.festivals)
  const colors=require('../web/widget-colors.js')
  for(const items of groups){
    assert.equal(new Set(items.map(f=>f.scene)).size,items.length)
    for(const f of items){
      assert.equal(D.festivalsFor(f.festivalSet),items)
      assert(f.title && f.titleTw && f.titleEn)
      assert(api.motifs[f.motif])
      assert(api.validCover(f))
      assert.equal(colors[f.scene].length,4)
      if(f.rule)assert(D.ruleText[f.rule] && D.ruleTextEn[f.rule])
    }
  }
})

test('三款 VPS 封面均有独立可保存的场景和配色',()=>{
  const colors=require('../web/widget-colors.js')
  assert.deepEqual(Array.from(api.sceneGroups['VPS 主机']),['bandwagon','racknerd','vmiss'])
  for(const key of api.sceneGroups['VPS 主机']){
    assert.match(key,/^[a-zA-Z]{1,30}$/)
    assert(api.validCover({scene:key}))
    assert.equal(colors[key].length,4)
  }
})

test('新增服务封面与绘图源一致，静态图、配色与桌面组件素材齐备',()=>{
  const generate=require('../tools/service-covers.cjs')
  const palette=require('../web/widget-colors.js')
  const seen=new Set()
  for(const {scene,svg,colors} of generate()){
    assert.equal(read('art/'+scene+'.svg'),svg)
    assert.match(svg,/viewBox="0 0 720 440"/)
    assert.doesNotMatch(svg,/undefined|NaN|<script|<image|<foreignObject|\bon\w+=|href=|url\((?!#)/i)
    assert.deepEqual(palette[scene],colors)
    seen.add(svg)
  }
  assert.equal(seen.size,182)
})
