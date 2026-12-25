'use strict'

// Keep the focal point inside the narrow crop used by the six-row list.
const snow='#ffffff', dusk='#15223f', gold='#ffcb58'
const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
const box=(x,y,w,h,r,c,o=1)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" opacity="${o}"/>`
const disk=(x,y,r,c,o=1)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" opacity="${o}"/>`
const fill=(d,c,o=1)=>`<path d="${d}" fill="${c}" opacity="${o}"/>`
const line=(d,c,w,o=1)=>`<path d="${d}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" fill="none" opacity="${o}"/>`
const tilt=(v,s,x=550,y=216)=>`<g transform="rotate(${v} ${x} ${y})">${s}</g>`
const glint=(x,y,r,c=snow)=>`<path transform="translate(${x} ${y}) scale(${r/20})" d="M0-20Q2-2 20 0Q2 2 0 20Q-2 2-20 0Q-2-2 0-20" fill="${c}"/>`
const ring=(x,y,r,c,w,o=1)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-width="${w}" opacity="${o}"/>`
const gleam='url(#mediaPearl)', shade='url(#mediaTint)'
const art=(left,right,a,paint)=>[left,right,a,(badge,accent,ink)=>
  `<defs><linearGradient id="mediaPearl" x2=".28" y2="1"><stop stop-color="#ffffff"/><stop offset="1" stop-color="#ffffff" stop-opacity=".55"/></linearGradient>
  <linearGradient id="mediaTint" x2=".25" y2="1"><stop stop-color="${accent}"/><stop offset="1" stop-color="${right}"/></linearGradient></defs>`+
  `<ellipse cx="560" cy="218" rx="156" ry="157" fill="${accent}" opacity=".09"/>`+
  paint(badge,accent,ink)+glint(420,94,16)+glint(683,334,17)+disk(398,118,4,accent)+disk(670,365,4,accent)]
const feet=line('M458 306l-9 29M640 308l11 27',dusk,14)
const music=(x,y,t,c)=>tilt(t,`<g transform="translate(${x} ${y})">`+fill('M0 0V-46l42-8v44h-7v-28l-28 6V0Z',c)+disk(-4,0,11,c)+disk(31,-9,11,c)+'</g>',x,y)
const bars=(a,x=392,y=213)=>repeat(23,i=>{
  const h=[46,79,147,111,58,216,153,92,167,126,271,146,198,92,174,88,205,123,80,174,129,65,30][i]
  return box(x+i*14,y-h/2,8,h,4,i%3?a:snow,.65)
})
const strip=(a,angle)=>tilt(angle,box(364,116,418,202,12,a)+[126,296].map(y=>repeat(16,i=>box(374+25*i,y,14,12,3,snow,.7))).join('')+repeat(4,i=>box(329+i*148,148,137,137,6,snow,.12)))
const track=a=>box(442,295,220,6,3,snow,.48)+box(442,295,137,6,3,a)+disk(579,298,9,snow)
const cloud=(x,y,s,c)=>`<path transform="translate(${x} ${y}) scale(${s})" d="M-83 42a39 39 0 0 1 2-78a56 56 0 0 1 107-9a39 39 0 0 1 60 13a37 37 0 0 1 0 74Z" fill="${c}"/>`
const planet=(badge,a,style)=>{
  const orbit=(y,r)=>tilt(-24,`<ellipse cx="550" cy="216" rx="${r}" ry="${y}" fill="none" stroke="${a}" stroke-width="3" opacity=".58"/>`)
  return orbit(114,163)+orbit(155,192)+disk(550,216,101,shade)+disk(535,196,78,snow,.14)+
    (style===1?line('M400 237C350 380 731 185 703 162',snow,8):line('M441 126l53-57 135 13 57 100-39 158',snow,2,.57)+glint(494,69,17,gold)+glint(647,340,21,gold))+
    disk(628,81,22,style===1?gold:a)+disk(425,317,13,a)+disk(439,126,6,snow)+badge(550,216,134)
}
const phone=(badge,a,t,body)=>tilt(t,box(464,51,174,337,34,dusk,.25)+box(462,42,174,336,35,body)+box(472,52,154,316,28,a,.18)+box(517,61,64,12,6,dusk)+box(524,353,50,5,3,snow,.8)+badge(549,200,128)+line('M491 301h114',snow,4,.63)+disk(515,301,6,a)+fill('M538 318v25l24-13Z',snow))
const book=(badge,a,bookmark)=>tilt(-6,
  box(401,119,301,226,12,a)+box(412,108,280,227,13,snow,.82)+
  fill('M418 102Q493 83 551 122Q619 85 684 103V314Q613 292 551 332Q489 291 418 314Z','#fff9e9')+
  line('M551 125v192',dusk,3,.1)+repeat(7,i=>line(`M434 ${137+i*25}q45-10 95 11M570 ${148+i*25}q49-22 96-10`,dusk,4,.12))+
  fill('M614 94l29-3v77l-14-13-15 13Z',bookmark)+badge(549,218,134,6))
const reel=(x,y,r,a)=>disk(x,y,r,a)+ring(x,y,r-7,snow,2,.54)+repeat(5,i=>tilt(i*72,disk(x,y-r*.56,r*.245,dusk,.7),x,y))+disk(x,y,6,snow)
const cans=(a)=>line('M428 240V196a122 122 0 1 1 244 0v44',dusk,25)+line('M428 202a122 122 0 1 1 244 0',a,12)+[413,642].map(x=>box(x,205,46,103,22,dusk)+box(x+8,212,30,86,15,a)+box(x+13,219,5,45,2,snow,.6)).join('')
const envelope=(badge,a,t)=>tilt(t,box(411,155,278,183,18,dusk,.18)+box(411,145,278,183,18,a)+fill('M414 151L533 60q17-13 34 0l119 91-136 102Z',shade)+box(440,106,219,186,12,snow)+fill('M411 154l139 93 139-93v158q0 16-18 16H429q-18 0-18-16Z',gleam)+line('M424 317l88-71m75 0 89 71',a,3,.5)+badge(550,207,126,-t))
const halo=(a,n)=>repeat(n,i=>ring(550,216,93+i*24,a,4,.58-i*.12))

// Children's giving day. Each pair of hands shares the balloon strings.
const heartKite=(x,y,size,angle,c)=>tilt(angle,`<g transform="translate(${x} ${y}) scale(${size})">`+
  fill('M0 40C-9 31-46 10-46-14C-46-40-16-50 0-28C16-50 46-40 46-14C46 10 9 31 0 40Z',c)+
  fill('M-3 38Q43 0 34-31C63-5 28 20 0 40L5 46H-6Z',dusk,.13)+
  line('M-34-11Q-35-25-22-28',snow,6,.78)+'</g>',x,y)
const child=(x,y,mirror,skin,hair,shirt)=>`<g transform="translate(${x} ${y}) scale(${mirror} 1)">`+
  line('M-11 44l-5 30M11 44l6 30',skin,11)+line('M-16 73h-7M17 73h7',dusk,10)+
  line('M-13 23Q-32 24-43-1M13 23Q33 17 40-11',skin,10)+
  line('M-43-1l-3-7M-43-1l-7-3M40-11l2-6',skin,4)+
  (mirror===1?box(-17,37,34,22,5,'#2876ba'):'')+
  fill(mirror===1?'M-15 14L-31 13L-35 29L-19 32L-18 46H18L19 30L35 21L27 7Q6 13-15 14Z':
    'M-16 13L-35 11L-31 30L-16 29L-26 57Q0 66 26 57L16 28L32 22L26 7Z',shirt)+
  line(mirror===1?'M-15 36H15':'M-18 52Q1 59 18 52',snow,4,.9)+
  tilt(-11,(mirror===1?repeat(4,i=>disk(-22+i*14,-22-Math.sin(i)*7,12,hair)):
    disk(-28,-14,14,hair)+disk(28,-14,14,hair)+disk(-23,-23,6,gold)+disk(23,-23,6,gold))+
    disk(0,-9,29,hair)+disk(-25,1,6,skin)+disk(25,1,6,skin)+disk(0,-3,25,skin)+
    fill('M-26-2Q-29-34 0-35Q29-34 26-3Q16-4 8-22Q-6-6-26-2Z',hair)+
    disk(-10,-1,2.8,dusk)+disk(10,-1,2.8,dusk)+disk(-17,6,4,'#f57c67',.65)+disk(17,6,4,'#f57c67',.65)+
    line('M-4 7Q0 12 4 7',dusk,2.4),0,0)+'</g>'

module.exports={
  hbomax:art('#110f26','#653869','#fbd481',(b,a)=>
    fill('M418 65L661 335H586ZM684 66L432 335H513Z',a,.25)+
    box(401,107,298,225,27,'#57233a')+box(409,115,282,205,21,'#201726')+
    repeat(2,i=>tilt(180*i,repeat(10,j=>disk(432+26*j,124,5,a))+repeat(6,j=>disk(416,143+26*j,5,a))))+
    fill('M424 135Q425 224 473 231L456 299H424ZM676 135Q675 224 627 231L644 299H676Z','#d8395a')+
    line('M425 236L461 230M639 230L675 236',a,6)+b(550,216,146)+
    repeat(6,i=>box(414+46*i,340,42,35,14,i%2?'#e44b69':'#ae253f'))),
  hulu:art('#072929','#129560','#6fffa3',(b,a)=>
    halo(a,3)+tilt(-7,feet+box(404,112,292,203,23,dusk)+box(413,121,274,185,16,'#10a671')+
      repeat(5,i=>line('M419 '+(166+20*i)+'q69 -76 131 -2t131 -2',a,7,.72))+
      box(432,274,236,19,9,dusk,.84)+line('M448 283H618',a,4)+disk(655,283,5,snow))+
    b(550,207,136)+glint(654,103,21)),
  paramountplus:art('#0d275d','#708bda','#ffe599',(b,a)=>
    disk(550,218,131,'#f3a379')+disk(585,142,38,a)+cloud(649,215,.55,gleam)+
    fill('M385 324L457 207L480 226L548 102L592 164L608 159L710 324Z','#2a4f96')+
    fill('M494 201L548 102L592 164L608 159L661 245L593 188L607 228L550 173L531 223L526 178Z',snow)+
    repeat(13,i=>tilt(-90+i*15,glint(550,62,10,a)))+cloud(456,325,.72,snow)+cloud(607,338,.91,gleam)+
    b(550,226,137)),
  crunchyroll:art('#fff3de','#ffb149','#ea4e22',(b,a)=>
    disk(550,213,140,'#ff7545')+repeat(14,i=>tilt(i*360/14,fill('M550 184L535 81H565Z',gold,.77)))+
    fill('M382 318L508 119L633 318Z','#845273')+fill('M459 196L508 119L555 195L516 171L496 194L494 166Z','#fff5da')+
    line('M641 257V85',dusk,6)+repeat(3,i=>box(623,141+43*i,37,44,1,a)+
      fill('M641 '+(98+43*i)+'q32 45 65 37q-11 13 -65 10q-54 3 -65 -10q33 8 65 -37',dusk))+
    fill('M384 311Q569 254 704 318L670 355Q545 307 402 346Z',dusk)+b(550,217,139,-4)+cloud(465,319,.5,gleam)),
  deezer:art('#210f3f','#7439bf','#fca4fa',(b,a)=>
    bars(a)+disk(550,216,120,'#160e39')+ring(550,216,112,'#7b4ad1',8)+
    repeat(28,i=>tilt(i*360/28,box(547,90,6,22,3,i%2?a:snow)))+
    b(550,216,134)+music(620,111,16,a)+music(414,323,-10,snow)),
  soundcloud:art('#fff4ec','#ffa163','#e44712',(b,a)=>
    disk(570,156,103,'#ffd36b')+cloud(543,241,1.34,snow)+
    repeat(5,i=>line('M396 '+(271+i*17)+'q39 -43 78 0t78 0t78 0t78 0',i%2?snow:a,9,.84))+
    b(550,210,140,-6)+music(621,142,17,a)),
  kindle:art('#132a42','#cc805a','#ffd985',(b,a)=>
    disk(550,196,131,a)+disk(593,135,47,'#fff4dc')+
    fill('M396 237Q479 117 576 222L663 154L710 230L659 300H440Z','#bb6447')+
    tilt(-5,box(434,62,232,315,25,'#1b2840')+box(448,78,204,269,15,'#fff5da')+
      repeat(9,i=>line('M468 '+(105+26*i)+'h'+(i%3===0?136:164),dusk,4,.26))+disk(550,361,6,a)+
      fill('M589 78H625V135L607 120L589 135Z','#e56335'))+b(550,214,137)),
  nintendo:art('#ffebed','#f88087','#cd112d',(b,a)=>
    halo(snow,4)+tilt(-8,box(390,132,320,180,41,dusk,.3)+box(390,123,320,180,41,'#10c1dc')+
      box(602,123,108,180,41,'#ff484d')+box(445,123,210,180,3,dusk)+box(454,132,192,162,4,'#344969')+
      disk(420,181,18,dusk)+disk(680,248,18,dusk)+repeat(4,i=>tilt(90*i,disk(420,219,6,dusk),420,234)+
        tilt(90*i,disk(680,167,6,dusk),680,182))+line('M416 143H431M667 143H681M674 136V150',dusk,5))+
    b(550,214,134)+glint(637,347,25,a)),
  eaplay:art('#092c3e','#167779','#f9ed67',(b,a)=>
    tilt(-10,box(417,69,266,294,12,'#187a59')+repeat(4,i=>box(427+i*66,75,32,282,1,'#25a06f'))+
      line('M432 86H668V346H432ZM432 216H668M482 86V130H618V86M482 346V302H618V346',snow,4,.74)+
      ring(550,216,48,snow,4,.74))+b(550,216,141,5)+
    disk(653,309,43,snow)+repeat(5,i=>tilt(72*i,line('M653 296V267',dusk,3)+fill('M639 270L653 289L667 270Z',dusk),653,309))+
    fill('M653 292L669 304L663 323H643L637 304Z',dusk)+glint(432,278,18,a)),
  ubisoft:art('#11244a','#4167b8','#94ebff',(b,a)=>
    disk(550,216,138,'#172f5a')+ring(550,216,132,a,4)+ring(550,216,112,gold,2)+
    repeat(32,i=>tilt(11.25*i,line('M550 90v'+(i%4?7:14),a,3)))+
    repeat(8,i=>tilt(45*i-16,fill('M520 208L550 '+(i%2?113:53)+'V210Z',i%2?a:gold)+
      fill('M580 208L550 '+(i%2?113:53)+'V210Z',snow)))+b(550,216,132)),
  googleplay:art('#effaf6','#75d9c8','#067d72',(b,a)=>
    tilt(8,box(425,80,252,281,42,'#28b47b')+box(425,74,252,277,42,'#163451')+
      box(439,90,224,206,26,'#30527b')+fill('M458 276L510 198L615 276Z','#34a853')+
      disk(613,130,24,'#fbbc04')+line('M461 322H500M480 303V341',snow,10)+
      disk(601,328,10,'#4285f4')+disk(635,314,10,'#ea4335'))+b(550,207,137)+glint(407,278,22,a)),
  applearcade:art('#340d43','#ae376a','#ffdf60',(b,a)=>
    box(433,67,234,313,17,'#611658')+box(440,61,220,264,11,'#ff5670')+
    box(453,111,194,194,16,dusk)+repeat(7,i=>box(466+i*25,78,19,15,3,i%2?a:snow))+
    fill('M440 310H660L690 353H410Z','#ff9394')+box(410,350,280,20,8,'#ea305a')+
    line('M467 334V293',dusk,11)+disk(467,292,17,a)+disk(590,331,12,'#28d9ce')+disk(626,331,12,a)+
    b(550,208,144)),
  qqmusic:art('#063835','#00ae82','#ffdf3e',(b,a)=>
    disk(550,216,139,snow,.12)+cans(a)+music(445,152,-14,snow)+music(644,306,12,a)+
    b(550,211,146,-6)+repeat(7,i=>box(494+i*16,327-[12,22,31,15,27,19,9][i],9,[24,44,62,30,54,38,18][i],5,i%2?a:snow))),
  weread:art('#e5f3ff','#7ebcf9','#216edd',(b,a)=>
    disk(548,183,144,'#fff6c9')+cloud(473,127,.59,snow)+cloud(638,104,.55,gleam)+
    book(b,a,'#fa7151')+tilt(-17,fill('M423 243Q379 219 403 159Q440 184 423 243','#15b7a0')+
      line('M417 276L410 198',snow,3),418,251)),
  mgtv:art('#fff2df','#ffb151','#dd5300',(b,a)=>
    line('M526 122L487 65M562 132L604 69',dusk,9)+disk(487,65,9,a)+disk(604,69,9,a)+feet+
    box(400,108,300,214,40,'#b84822')+box(402,100,296,209,38,'#fa7138')+
    box(416,115,229,178,28,'#602340')+box(426,124,209,159,22,shade)+
    disk(670,145,13,snow)+disk(670,183,13,gold)+repeat(5,i=>box(659,227+i*11,23,5,3,dusk,.55))+b(532,205,135)),
  xunlei:art('#102954','#297fee','#81efff',(b,a)=>
    tilt(-26,repeat(5,i=>line('M'+(363+12*i)+' '+(151+36*i)+'h'+(240-19*i),i%2?snow:a,7,.54))+
      fill('M421 214L638 84L581 204L689 213L490 348L543 221Z',a,.63))+
    ring(560,216,111,snow,3,.54)+b(555,216,148,-8)+glint(649,147,19)),
  jianying:art('#191c33','#614d92','#62fae5',(b,a)=>
    tilt(-5,box(413,124,280,188,16,'#171625')+box(413,124,280,35,5,snow)+
      repeat(5,i=>fill('M'+(444+i*53)+' 124h24l-19 35h-24Z',dusk))+
      tilt(-15,box(413,86,280,33,5,snow)+repeat(5,i=>fill('M'+(425+i*53)+' 86h24l19 33h-24Z',dusk)),413,119)+
      repeat(5,i=>box(426+i*52,278,47,21,4,i%2?'#dc82ff':a,.8)))+
    b(549,207,133)+line('M624 264V334',a,3)+fill('M614 260h20l-10 12Z',a)),
  disneyplus:art('#08163d','#066e93','#62f8ef',(b,a)=>
    disk(549,199,141,'#0f5185')+disk(566,181,104,'#3796bb',.57)+
    line('M387 262Q477 18 671 119',a,5)+glint(671,119,26)+
    repeat(5,i=>{
      const x=421+i*52,y=[243,191,125,192,251][i]
      return box(x,y,48,346-y,2,'#13285b')+fill('M'+(x-5)+' '+y+'l29 -59 29 59Z','#062041')+
        repeat(3,j=>box(x+19,267+j*24,8,13,4,gold,.8))
    })+fill('M363 351Q559 292 740 357V400Q552 346 363 384Z','#102457')+b(550,209,130)+
    repeat(4,i=>glint(414+i*83,[182,75,86,197][i],9))),
  primevideo:art('#071d37','#126098','#64cfff',(b,a)=>
    tilt(11,box(399,124,302,193,12,a)+box(409,135,282,170,9,'#112848')+
      repeat(13,i=>box(423+i*21,143,10,8,1,a)+box(423+i*21,289,10,8,1,a)))+
    reel(627,113,70,a)+reel(463,110,46,snow)+track(a)+b(546,211,141,-4)+glint(658,303,18)),
  xbox:art('#102e29','#1c8536','#99f756',(b,a)=>
    halo(a,4)+fill('M411 178Q425 136 480 154H619Q672 136 689 178L715 287Q713 346 665 312L614 269H484L436 312Q390 346 385 287Z',snow)+
    line('M417 214H461M439 192V236',dusk,13)+disk(638,216,9,'#388cfb')+disk(684,216,9,'#ec4f56')+
    disk(661,193,9,gold)+disk(661,239,9,'#329d48')+b(550,215,132)),
  playstation:art('#0c164c','#3838a5','#a7cbff',(b,a)=>
    tilt(-12,box(440,109,218,218,46,'#194acc')+box(451,118,196,196,37,'#143491'))+
    line('M435 93L465 144H405Z','#65ebc1',8)+ring(661,124,24,'#ff7282',8)+
    line('M631 294L672 335M672 294L631 335',a,9)+tilt(12,line('M423 292H467V336H423Z','#ff8bc7',8),445,314)+
    b(550,217,148,5)),
  unicef:art('#e8f7ff','#85d9f6','#008dc7',(b,a)=>
    disk(547,227,147,'#fff7d1')+
    repeat(4,i=>line(`M${403+i*9} 226a${144-i*9} ${144-i*9} 0 0 1 ${288-i*18} 0`,['#ff8d88',gold,'#7ed7bf',snow][i],10))+
    cloud(423,201,.43,gleam)+cloud(663,163,.43,gleam)+
    '<ellipse cx="549" cy="364" rx="148" ry="30" fill="#67c9b4"/>'+
    '<ellipse cx="549" cy="359" rx="147" ry="26" fill="#b7edb1"/>'+
    line('M483 272Q499 237 457 171M483 272Q572 183 548 113M612 272Q581 236 644 157',a,2.3,.78)+
    heartKite(452,145,.75,-16,'#ff6b74')+heartKite(546,78,1.04,8,'#ff5c6f')+heartKite(646,129,.76,14,gold)+
    glint(488,62,13,gold)+glint(614,76,11)+glint(546,322,12)+
    child(443,283,1,'#cf8656','#47313a',gold)+child(652,283,-1,'#ffcb9d','#714137','#ff7285')+
    repeat(5,i=>disk(499+i*24,356+(i%2)*14,4,i%2?gold:snow))+
    b(546,215,132)),
  bilibili:art('#ffeaf3','#ffa4bf','#f76593',(b,a)=>tilt(-5,feet+
    line('M549 118l-41-56m41 56 51-60',dusk,9)+disk(508,62,10,a)+disk(600,58,10,a)+
    box(406,109,292,207,36,dusk)+box(406,102,292,202,36,snow)+box(418,114,225,177,27,shade)+
    box(429,126,203,153,23,'#ffeaf3')+disk(669,155,17,dusk)+disk(669,152,12,a)+disk(669,201,12,a)+repeat(4,i=>line(`M660 ${232+i*11}h19`,dusk,5,.75))+b(533,201,132,5))),
  iqiyi:art('#092d23','#128356','#8aff68',(b,a)=>tilt(6,
    box(419,147,272,184,13,dusk)+box(419,137,272,38,5,'#071f26')+repeat(7,i=>fill(`M${428+i*38} 141h23l-17 30h-23Z`,a))+
    tilt(-18,box(419,98,272,38,6,dusk)+repeat(7,i=>fill(`M${421+i*38} 102h22l17 30h-22Z`,snow)),419,136)+
    disk(434,154,9,snow)+line('M439 212h228m-228 49h228m-228 44h228',snow,3,.4)+b(552,227,136,-6))),
  tencentvideo:art('#083673','#14a8ed','#ffbd36',(b,a)=>
    fill('M718 125L416 43v331l302-131Z',snow,.15)+reel(479,126,64,a)+reel(602,105,54,'#64effe')+
    fill('M634 204l65-32v112l-65-33Z',dusk)+box(427,159,227,150,26,dusk)+line('M501 310l-39 61m136-61 42 61',snow,13,.76)+disk(452,185,7,a)+b(547,222,133,-6)),
  youku:art('#e6faff','#4dcfff','#ff456f',(b,a)=>tilt(-10,box(419,110,274,216,38,a)+box(405,93,275,219,38,snow)+box(415,103,255,199,32,'#00a9f5')+fill('M459 118v169l182-86Z',gleam,.62)+b(544,205,137,10))+glint(658,92,29,a)),
  uubooster:art('#12162f','#196584','#00edcf',(b,a)=>
    // A luminous speedometer sits above the controller.
    repeat(6,i=>line(`M${341+i*15} ${201+i*23}l${110+i*9} -36`,i%2?snow:a,i%2?3:6,.17+i*.055))+
    disk(550,209,126,'#151b38')+ring(550,209,121,a,2,.32)+
    line('M442 271a125 125 0 1 1 216 0',a,6,.52)+
    repeat(25,i=>tilt(i*10-120,line(i%3?'M550 98v7':'M550 98v15',i>19?gold:i%3?'#87b7d5':snow,i%3?2.5:5),550,209))+
    line('M468 254a94 94 0 1 1 167-85',a,7)+
    fill('M603 187l84-38-65 57Z',gold)+b(550,210,140)+
    '<g transform="translate(0 9)">'+tilt(-6,fill('M503 279Q463 254 449 290L431 348Q426 378 451 373Q461 372 484 344H550Q572 373 585 373Q608 376 603 351L585 291Q573 258 539 279Z','#112446')+
      fill('M501 271Q463 249 450 283L432 340Q427 370 451 365Q461 363 484 336H550Q572 365 585 365Q608 368 602 341L585 284Q573 252 538 271Z',gleam)+
      line('M462 302h28M476 288v28',dusk,8)+disk(551,306,7,'#3554a2')+disk(566,291,7,'#009d96')+
      line('M512 289h12',dusk,5),517,316)+'</g>'+
    line('M628 311l13-14-13-14M649 311l13-14-13-14',a,7)),
  uuremote:art('#e7f4ff','#548cfa','#008bff',(b,a)=>
    // Linked displays, with a folded blue pointer on the foreground device.
    disk(546,213,158,snow,.15)+ring(546,213,154,snow,2,.42)+
    box(406,117,276,190,22,shade)+box(406,105,276,190,22,'#173878')+
    box(415,114,258,172,15,'#96e8ff')+
    fill('M415 246Q460 174 540 232T673 161V262Q673 286 653 286H430Q415 286 415 271Z',shade)+
    fill('M392 295h302q0 17-16 17H408q-16 0-16-17Z',gleam)+box(515,295,58,5,2,'#79a7dd')+
    b(544,199,132)+
    line('M447 270C354 372 572 394 623 331',snow,4,.96)+
    disk(447,270,9,snow)+disk(447,270,5,a)+
    tilt(11,box(597,216,88,150,16,'#1a3e84')+box(603,222,76,138,11,snow)+
      box(627,226,28,6,3,dusk)+box(624,350,34,4,2,'#97abdf')+
      fill('M619 265l45 25-18 4-9 19Z',a)+line('M641 292l14 21',a,8),641,291)+
    line('M618 91q17-15 33 0M609 80q25-23 51 0',snow,5)+disk(635,99,3.6,snow)),
  neteasecloudmusic:art('#350e23','#d63b4d','#ff715b',(b,a)=>disk(546,220,146,dusk)+repeat(10,i=>ring(546,220,86+i*5.5,snow,1.3,.15))+fill('M546 220L445 121Q488 77 545 75ZM546 220l82 120q-42 26-87 25Z',snow,.17)+disk(546,220,82,a)+b(546,220,134)+line('M675 109v101l-36 66',snow,10)+disk(675,109,24,gleam)+tilt(30,box(626,258,22,48,5,gold),637,275)),
  baidupan:art('#edf6ff','#7ab3ff','#3482ff',(b,a)=>cloud(559,143,1.04,gleam)+tilt(-5,
    fill('M410 305V149q0-15 15-15h73l27 28h145q16 0 16 15v128Z',a)+box(433,152,230,126,12,snow)+fill('M399 188h303l-14 127q-2 16-17 16H430q-15 0-17-16Z',shade)+b(550,214,139,5))),
  quark:art('#07234d','#1e7bec','#60fcef',(b,a)=>halo(a,3)+tilt(-7,line('M607 275l64 65',dusk,32)+line('M616 282l53 55',a,18)+disk(543,203,105,gleam)+ring(543,203,99,a,10)+b(543,203,133,7))+glint(639,106,24,gold)),
  alipan:art('#f1ebff','#9d8bff','#6554fc',(b,a)=>repeat(3,i=>fill(`M419 ${246+i*35}l131-60 131 60-131 60Z`,i===0?snow:a,1-i*.21))+cloud(546,179,1.12,gleam)+b(550,213,145,-7)),
  zhihu:art('#e5f3ff','#73b9ff','#1476d6',(b,a)=>book(b,a,gold)+glint(452,68,20,gold)),
  taobao:art('#fff0dc','#ff9225','#fa4d13',(b,a)=>tilt(-8,
    line('M488 165V130a63 63 0 1 1 126 0v35',a,17)+fill('M438 136H664l26 204H413Z',a)+fill('M453 136h191l16 204H438Z',gleam)+disk(487,159,10,a)+disk(613,159,10,a)+b(549,229,137,8))+glint(682,99,27,gold)),
  wechat:art('#e3fff2','#70e7a5','#0fba76',(b,a)=>tilt(-11,box(404,91,204,161,70,a)+fill('M437 200l-26 77 86-52Z',a))+box(473,171,222,143,61,snow)+fill('M590 304l87 32-26-64Z',snow)+disk(658,236,9,a)+b(546,207,138,-5)),
  qq:art('#dff7ff','#4fb9f9','#ff4f45',(b,a)=>envelope(b,a,-7)+glint(647,89,26,gold)),
  douyin:art('#0c1126','#302850','#36f3ef',(b,a)=>bars('#ff2864')+phone(b,a,10,dusk)+music(411,155,-15,a)+music(668,339,16,'#ff2864')),
  xiaohongshu:art('#ffe7eb','#ff8093','#ff2b4c',(b,a)=>tilt(-17,box(432,107,205,236,6,a))+tilt(8,box(447,94,219,250,6,snow)+box(458,106,197,185,3,shade)+box(489,81,123,38,1,gold,.84)+b(554,202,133,-8)+line('M495 314h107',a,6,.51))),
  weibo:art('#fff3df','#ffac52','#ff4834',(b,a)=>halo(a,3)+tilt(-15,line('M480 243l13 87',dusk,33)+box(426,171,123,95,28,dusk)+fill('M477 179l161-75v230l-161-74Z',a)+box(626,96,22,244,10,snow)+line('M670 181l19-12m-16 51h23m-26 39 19 12',snow,10)+b(540,217,130,15))),
  douban:art('#fff6d9','#aed486','#37a557',(b,a)=>strip('#164f3b',14)+book(b,a,'#e06547')),
  keep:art('#211c43','#8163cd','#d4ff62',(b,a)=>tilt(14,disk(550,219,125,dusk)+ring(550,219,119,a,7)+box(535,53,30,49,6,dusk)+box(519,41,62,22,7,a)+repeat(24,i=>tilt(15*i,line('M550 110v11',snow,4,.72)))+b(550,218,137,-14))),
  ximalaya:art('#fff0da','#ff994e','#f84927',(b,a)=>bars(a)+box(470,71,160,222,78,dusk)+line('M450 207v11a100 100 0 1 0 200 0v-11M550 318v49m-62 0h124',dusk,16)+repeat(3,i=>line(`M515 ${102+i*13}h70`,snow,5,.5))+b(550,210,130)),
  xiaoyuzhou:art('#0f1a48','#1c5186','#51dcff',(b,a)=>planet(b,a,1)),
  zsxq:art('#083d40','#07a591','#77ffda',(b,a)=>planet(b,a,2)),
  dingtalk:art('#e7f6ff','#4aafff','#1970db',(b,a)=>cloud(610,317,.9,gleam)+fill('M390 198L690 56 584 349 519 261 455 282Z',snow)+fill('M390 198L690 56 516 256 455 282Z',a,.44)+fill('M455 282L690 56 519 261Z',a)+b(543,209,128,-13)),
  feishu:art('#e0fff8','#73d7fc','#265cff',(b,a)=>envelope(b,a,7)+fill('M571 116l84-61-59 78 98-34-54 57Z','#1ccebb')),
  caiyun:art('#e0f7ff','#5ba1fb','#307ae3',(b,a)=>repeat(4,i=>ring(553,235,129-i*13,['#ff7676',gold,'#56dba9',a][i],14))+disk(636,128,69,gold)+cloud(550,252,1.25,gleam)+b(549,217,135)+glint(439,304,21,gold)),
  netflix:art('#120e18','#841420','#ff2534',(b,a)=>strip('#130e1d',-13)+reel(633,105,70,a)+reel(439,324,41,'#914954')+b(548,218,149,-8)),
  youtube:art('#fff1ec','#ff6359','#ff142e',(b,a)=>box(407,99,286,229,23,dusk)+box(419,111,262,173,13,'#53223b')+track(a)+b(550,197,140)+glint(658,89,24,gold)),
  spotify:art('#092823','#168044','#2dec82',(b,a)=>disk(550,213,111,dusk)+repeat(6,i=>ring(550,216,83+i*5,a,1.5,.5))+cans(a)+b(550,212,136)+music(592,363,13,snow)),
  icloud:art('#eef9ff','#64baff','#2a8cf8',(b,a)=>cloud(608,128,.76,gleam)+cloud(534,257,1.19,snow)+cloud(645,320,.54,gleam)+b(546,215,144)+line('M467 191v-78m-18 20 18-20 18 20M644 191v78m-18-20 18 20 18-20',a,9)),
  applemusic:art('#ffe5ec','#e581d0','#ff2861',(b,a)=>bars(a)+phone(b,a,-8,'#fff9fd')+music(654,173,16,a)+music(425,319,-14,snow)),
  appletv:art('#111726','#4d617f','#c6ddff',(b,a)=>box(523,296,57,50,6,a)+box(464,338,171,10,5,snow)+box(395,102,310,202,17,'#101322')+box(404,111,292,184,10,shade)+fill('M404 112h165L425 295h-21Z',snow,.2)+b(550,204,141)),
  youtubemusic:art('#271022','#972439','#ff404b',(b,a)=>bars(a)+cans(a)+ring(550,213,91,snow,4,.48)+b(550,214,131)+line('M436 286q-4 94 122 54t103 38',a,7))
}
