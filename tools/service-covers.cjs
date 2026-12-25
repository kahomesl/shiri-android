'use strict'
// Regenerate the checked-in gallery with node tools/service-covers.cjs.
// Keep SVGs self-contained so the browser, posters and the Android rasterizer agree.
const fs=require('node:fs'),path=require('node:path')
const {serviceIcons,serviceCovers}=require('../web/brands.js')
const art={...require('./cover-media.cjs'),...require('./cover-studio.cjs'),...require('./cover-cloud.cjs'),...require('./cover-local.cjs')}
const root=path.join(__dirname,'../web')
const channels=h=>h.slice(1).match(/../g).map(s=>parseInt(s,16))
function luminance(color){
  const c=channels(color).map(v=>v<11?v/3294.6:((v/255+.055)/1.055)**2.4)
  return .2126*c[0]+.7152*c[1]+.0722*c[2]
}
function blend(a,b,amount){
  const end=channels(b)
  return '#'+channels(a).map((n,i)=>Math.round(n+(end[i]-n)*amount).toString(16).padStart(2,'0')).join('')
}
function badgeFor([,bg,src,scale]){
  const logo=fs.readFileSync(path.join(root,src),'utf8').trim()
    .replace(/^<svg\b[^>]*>/,tag=>tag.replace(/\s+(width|height)="[^"]*"/g,'')).replace(/<title>.*?<\/title>/g,'')
  const pad=(100-scale)/2
  return (x,y,side,angle=0)=>`<g transform="translate(${x} ${y}) rotate(${angle}) scale(${side/100}) translate(-50 -50)">
    <rect y="5" width="100" height="100" rx="25" fill="#061531" opacity=".18"/>
    <rect width="100" height="100" rx="25" fill="${bg}" stroke="white" stroke-opacity=".32" stroke-width="1.4"/>
    ${logo.replace('<svg',`<svg x="${pad}" y="${pad}" width="${scale}" height="${scale}"`)}
  </g>`
}
function* covers(){
  for(const [key,scene] of Object.entries(serviceCovers)){
    if(!scene.startsWith('svc'))continue
    const info=serviceIcons[key]
    const [base,end,accent,draw]=art[path.basename(info[2],'.svg')]
    const dark=luminance(base)<.18,ink=dark?'#ffffff':'#111d35'
    let digits=accent
    for(let i=0;i<=10;i++){
      digits=blend(accent,ink,i/10)
      const ratio=(luminance(digits)+.05)/(luminance(base)+.05)
      if(Math.max(ratio,1/ratio)>=5)break
    }
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="720" height="440" viewBox="0 0 720 440" preserveAspectRatio="none">
  <defs><linearGradient id="backdrop" x1=".32" y1="0" x2=".98" y2=".15"><stop stop-color="${base}"/><stop offset=".32" stop-color="${blend(base,end,.14)}"/><stop offset="1" stop-color="${end}"/></linearGradient></defs>
  <path fill="url(#backdrop)" d="M0 0h720v440H0z"/>
  ${draw(badgeFor(info),accent,ink)}
</svg>\n`
    yield {scene,svg,colors:[base,accent,ink,digits].map(c=>c.toLowerCase())}
  }
}
if(require.main===module){
  const out=[]
  for(const {scene,svg,colors} of covers()){
    fs.writeFileSync(path.join(root,'art',scene+'.svg'),svg)
    out.push('  '+scene+':'+JSON.stringify(colors)+',')
  }
  const f=path.join(root,'widget-colors.js')
  const text=fs.readFileSync(f,'utf8').replace(/^  svc\w+:.*\n/gm,'')
  fs.writeFileSync(f,text.replace('  photo:[',out.join('\n')+'\n  photo:['))
}
module.exports=covers
