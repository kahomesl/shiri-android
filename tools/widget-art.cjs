// RemoteViews cannot load SVGs. Bake small local versions at packaging time.
const fs=require('node:fs'), path=require('node:path')
const sharp=require('sharp')
const colors=require('../web/widget-colors.js')
const dest=process.argv[2]
fs.mkdirSync(path.join(dest,'art'),{recursive:true})
fs.writeFileSync(path.join(dest,'colors.json'),JSON.stringify(colors))
// The launcher only needs today's entries, even if the app hasn't been opened.
for(const name of ['history','history-en','history-zh-TW']){
  fs.mkdirSync(path.join(dest,name),{recursive:true})
  for(const [key,rows] of Object.entries(require('../web/'+name+'.js'))){
    fs.writeFileSync(path.join(dest,name,key+'.json'),JSON.stringify(rows))
  }
}
async function generate(){
  await sharp('web/history-book.svg',{density:180}).resize(168).png().toFile(path.join(dest,'history-book.png'))
  for(const name of fs.readdirSync('web/art').filter(name=>name.endsWith('.svg'))){
    const scene=name.slice(0,-4)
    if(!colors[scene])throw new Error('Missing widget colors for '+scene)
    await sharp('web/art/'+name).resize(720,440).webp({quality:90}).toFile(path.join(dest,'art',scene+'.webp'))
  }
}
generate().catch(error=>{console.error(error);process.exitCode=1})
