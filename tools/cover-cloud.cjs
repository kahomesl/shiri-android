'use strict'

// Local coordinates are centered on the artwork, leaving the date area clear.
const white='#ffffff', navy='#091b44'
const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
const g=(transform,body,opacity=1)=>`<g transform="${transform}" opacity="${opacity}">${body}</g>`
const move=(x,y,body)=>g(`translate(${x} ${y})`,body)
const turn=(a,body)=>g(`rotate(${a})`,body)
const path=(d,color,opacity=1)=>`<path fill="${color}" opacity="${opacity}" d="${d}"/>`
const line=(d,color,w=2,opacity=1)=>`<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${opacity}"/>`
const dot=(x,y,r,color,opacity=1)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" opacity="${opacity}"/>`
const box=(x,y,w,h,r,fill,opacity=1)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" opacity="${opacity}"/>`
const ring=(rx,ry,color,w=2,opacity=.7)=>`<ellipse rx="${rx}" ry="${ry}" stroke="${color}" stroke-width="${w}" opacity="${opacity}" fill="none"/>`
const spark=(x,y,r,c)=>g(`translate(${x} ${y}) scale(${r/20})`,path('M0 -20Q1 -1 20 0Q1 1 0 20Q-1 1 -20 0Q-1 -1 0 -20',c))
const glints=c=>spark(-113,-115,17,c)+spark(132,-75,12,white)+spark(103,117,19,c)+
  dot(-126,105,4,c)+dot(89,-141,4,white)+dot(-133,-95,3,white)+dot(122,98,3,c)
const art=(paint,size=134,tilt=0)=>(badge,c,ink)=>{
  const [back,front='']=paint(c,ink)
  return `<defs><radialGradient id="clGlow"><stop stop-color="${c}" stop-opacity=".77"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>
    <linearGradient id="clSatin" x1="0" y1="0" x2=".95" y2="1"><stop stop-color="${white}"/><stop offset=".52" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity=".3"/></linearGradient></defs>`+
    move(552,218,dot(0,0,200,'url(#clGlow)')+back)+badge(552,218,size,tilt)+
    (front?move(552,218,front):'')
}
const satin='url(#clSatin)'
const petal=(count,shape,twist)=>art((c,ink)=>[
  ring(145,145,ink,1,.23)+repeat(count,i=>turn(i*360/count,
    path(shape,i%2?satin:c,.85)+line('M-31 -83Q6 -147 57 -111',white,1.5,.6)))+glints(c)
],132,twist)
const planet=(angle,moon)=>art(c=>[
  dot(0,0,116,moon,1)+dot(-12,-5,105,navy,.35)+ring(128,128,c,1,.5)+
  turn(angle,ring(181,52,c,3,.8)+ring(171,40,white,1,.5)+dot(167,20,8,white))+
  dot(-98,-127,15,satin)+glints(c),
  turn(angle,move(0,39,line('M-174 13C-140 70 140 70 174 13',white,4,.86)+dot(-119,40,6,c)))
],122)
const circuit=(chip,rot)=>art((c,ink)=>[
  turn(rot,repeat(4,i=>turn(90*i,
    line('M-60 -64V-108L-85 -133V-184M-32 -70V-149M0 -70V-123L38 -161V-192M32 -70V-114L53 -135M60 -60V-105L91 -136',c,3,.66)+
    dot(-32,-149,6,c)+dot(53,-135,4,white)+dot(91,-136,5,c)+
    repeat(5,j=>box(-61+j*28,-108,12,25,4,satin)) ))+
    box(-97,-97,194,194,29,satin)+box(-93,-93,186,186,26,chip)+
    repeat(4,i=>turn(i*90,dot(-74,-74,5,c)+line('M-53 -76H38L57 -62',ink,2,.52))))
],126,rot)
const ocean=feature=>art(c=>[
  dot(0,-20,134,satin,.55)+dot(-67,-81,30,white,.7)+glints(white)+feature(c)+
  path('M-161 86Q-97 31 -3 84T174 60V228Q-148 191 -161 86Z',c,.75)+
  path('M-162 99Q-105 135 -20 99T175 96V228Q-115 209 -162 99Z','#1169ad',.82),
  line('M-143 113Q-98 131 -12 99T155 88',white,4,.89)+
  path('M-155 140Q-98 102 -5 137T176 114V227Q-106 226 -155 140Z',navy,.49)+
  line('M-115 148Q-68 128 3 153M58 132l29 -5M-77 172l26 -4',c,3,.8)
],128,-5)
const knots=petal(6,'M-50 -35Q-100 -121 18 -141Q91 -137 96 -64Q51 -119 -15 -66Z',0)
const waves=(bars,angle)=>art(c=>[
  turn(angle,repeat(29,i=>{
    const h=bars[i%bars.length]
    return box(i*11-158,-h/2,8,h,4,i%3?c:white,.88)+box(i*11-158,h/2+9,8,8,4,c,.54)
  }))+glints(c)
],132,angle)
const stack=(side,lit)=>art(c=>[
  repeat(3,i=>move(0,36+i*39,
    path('M-136 -24V7L0 63L136 7V-24Z',side)+path('M-136 -24L0 -78L136 -24L0 32Z',satin)+
    path('M0 32L136 -24V7L0 63Z',navy,.55)+line('M-135 -22L0 33L135 -22',white,2,.76)+
    repeat(4,j=>dot(-111+j*13,-.5+j*5,3,j===0?lit:c))+
    repeat(7,j=>line(`M${32+j*12} ${29-j*5}v9`,c,4,.82))))+
  repeat(4,i=>move(i*76-115,-60-(i%2)*30,line('M0 66V-42',c,2,.6)+dot(0,-42,5,c)))+glints(white)
],140)
const cloud=(x,y,s,c)=>g(`translate(${x} ${y}) scale(${s})`,
  path('M-59 20a25 25 0 0 1 0 -50a40 40 0 0 1 76 -12a27 27 0 0 1 42 11a26 26 0 0 1 0 51Z',c)+
  line('M-59 -30a40 40 0 0 1 76 -12',white,3,.75))
const sky=(angle,colors)=>art(c=>[
  dot(41,-42,108,satin,.63)+ring(136,136,c,2,.72)+
  repeat(4,i=>turn(angle+i*90,line('M-110 -87Q-69 -144 -7 -141',colors[i],10)+dot(10,-141,5,colors[i])))+
  cloud(-101,-66,.7,white)+cloud(118,-79,.5,c),
  cloud(91,99,.8,satin)+cloud(-83,115,.5,white)+spark(119,-117,16,c)
],128,-4)
const globe=(angle,active)=>art((c,ink)=>[
  dot(0,0,135,c,.35)+turn(angle,ring(135,135,c,3)+ring(88,135,c,2)+ring(36,135,c,2)+
    line('M-134 0H134M-114 -70Q0 -40 114 -70M-114 70Q0 40 114 70M-85 -105Q0 -86 85 -105M-85 105Q0 86 85 105',ink,2,.45)+
    repeat(5,i=>turn(i*72,dot(0,-135,11,active)+dot(0,-135,4,white))))+glints(c)
],132)
const sunrise=art(c=>[
  repeat(15,i=>turn(i*12-84,box(-5,-166,10,34,5,satin)))+
  dot(0,0,119,'#ffab39')+dot(0,0,107,satin)+
  path('M-167 43Q-135 23 -95 35L13 102L174 20V105Q-7 170 -167 43',c,.76),
  cloud(54,139,1.23,'#ff862b')+cloud(-77,111,.88,satin)+
  line('M-115 152H52M-51 171H103',white,3,.7)
],127)
const sail=ocean(c=>
  path('M-129 40Q-55 -41 -38 -141Q-136 -94 -129 40Z',white,.87)+
  path('M-23 -154Q98 -110 125 25Q59 -10 -23 -5Z',white,.95)+
  path('M-9 -119Q117 -45 139 51L73 39Z',c,.75)+
  line('M-28 -165V81M-111 16L-34 -130',navy,3,.63)+
  path('M-146 49L-80 106L70 119L151 41Q6 82 -146 49Z',navy)+
  line('M-139 53Q0 89 149 44',white,4))
const bubbles=art(c=>[
  turn(12,path('M-91 -114H79Q138 -114 138 -54V42Q138 98 84 98H13L-70 151L-59 100H-86Q-141 100 -141 38V-61Q-141 -114 -91 -114Z',satin))+
  glints(c),
  box(55,76,105,53,26,'#493cbd')+
  repeat(3,i=>dot(83+i*24,102,6,white))
],142,-6)
const pixel=art(c=>[
  dot(32,-32,111,'#ffdc83')+repeat(8,i=>box(-79,9+i*12,222,3+i,0,'#f37737'))+
  path('M-153 14h31v26h21v19h24v23H98V42h26V15h28v114H83v22H-103v-23h-50Z','#d64719')+
  repeat(5,i=>box(-129+i*43,104,37,11,0,c,.6))+glints(white)
],134)
const flare=art(c=>[
  spark(0,0,184,satin)+turn(31,spark(0,0,164,'#6990ff'))+
  turn(65,spark(0,0,135,'#fa78b1'))+spark(110,-104,30,c)+glints(white)
],126,-7)
const ship=art(c=>[
  path('M-104 55L-153 88L-147 8L-77 -61H77L147 8L153 88L104 55Z',satin)+
  path('M-84 49L-53 169L-31 76M-37 51L0 186L41 51M42 58L56 158L86 51',c)+
  path('M-91 42V-28Q-45 -139 0 -159Q45 -139 91 -28V42L62 97H-62Z',white)+
  line('M-110 8V49M110 8V49M-55 -93L0 -82L55 -93',navy,5,.56)+glints(c)
],129)
const compass=art(c=>[
  ring(139,139,c,2)+repeat(36,i=>turn(i*10,line(i%3?'M0 -123V-131':'M0 -112V-131',c,i%3?2:5)))+
  turn(18,path('M0 -169L-65 0L0 169L65 0Z',satin)+path('M-156 0L0 48L156 0L0 -48Z',white))+
  glints(c)
],126)
const aws=art(c=>[
  cloud(12,-32,1.94,satin)+cloud(-109,-82,.49,white)+cloud(94,-113,.78,c)+
  path('M-124 76Q3 157 128 48Q9 202 -124 76',c)+
  path('M91 50Q117 31 149 39Q153 74 127 95L131 54Z',c)+glints(white)
],132)
const peaks=art(c=>[
  dot(38,-33,122,satin,.88)+
  path('M-157 99L-34 -159L113 104Z','#086bbe')+
  path('M-34 -159L-29 103L-157 99Z','#0b367e')+
  path('M-81 -61L-34 -159L18 -67L-26 -94L-41 -83Z',white)+
  path('M-12 101L102 -76L171 63L57 145Z',c)+
  path('M102 -76L69 117L-12 101Z','#1c62d5')+glints(white),
  cloud(-75,107,.73,satin)
],124)
const terminal=(angle,screen)=>art(c=>[
  turn(angle,box(-142,-110,284,214,22,navy,.32)+box(-142,-119,284,213,22,satin)+
    box(-134,-89,268,174,14,screen)+repeat(3,i=>dot(-118+i*16,-103,5,['#ff605a','#ffcf51','#39c68c'][i]))+
    line('M-117 -28L-94 -5L-117 18M85 21H115',c,8)+line('M-87 117H87M-60 132H60',c,5,.68))+glints(c)
],136)
const journal=(angle,tab)=>art(c=>[
  turn(angle,box(-105,-139,219,293,16,navy,.24)+box(-110,-149,218,292,16,c)+
    box(-99,-149,201,283,10,'#fffbee')+repeat(10,i=>box(-79,24*i-115,151,4,2,c,.37))+
    repeat(6,i=>box(-121,i*42-111,37,11,6,navy,.8))+path('M37 -150H71V-83L54 -99L37 -83Z',tab))+glints(white)
],138)
const viewfinder=(angle,sun)=>art(c=>[
  turn(angle,box(-134,-124,268,246,24,navy,.25)+box(-134,-134,268,246,24,white)+
    box(-123,-123,246,202,15,c)+dot(63,-76,32,sun)+path('M-123 42L-67 -71L19 47L80 -25L123 31V79H-123Z',navy,.58)+
    line('M-113 -78V-112H-79M78 67H112V35',white,6)+box(-113,91,101,8,4,c,.5))+glints(white)
],132)
const shield=(metal,angle)=>art(c=>[
  turn(angle,path('M0 -166Q60 -117 134 -113Q152 99 0 173Q-152 99 -134 -113Q-60 -117 0 -166Z',satin)+
    path('M0 -144Q60 -101 115 -96Q124 74 0 151Q-124 74 -115 -96Q-60 -101 0 -144Z',metal)+
    path('M0 -144Q60 -101 115 -96Q124 74 0 151Z',c,.29)+line('M-20 97L-6 111L24 85',white,9))+glints(c)
],135)
const archive=(angle,tab)=>art(c=>[
  cloud(-77,-63,.9,white)+cloud(69,-82,1,satin)+turn(angle,
    path('M-131 -88H-44L-23 -67H120V110H-131Z',tab)+box(-115,-53,219,145,9,white)+
    path('M-128 -23H134L119 112H-114Z',satin)+box(-89,84,87,7,3,white,.82))+glints(c)
],137)
module.exports={
  yuanbao:['#ddfff0','#61c8aa','#079970',planet(-25,'#43bb75')],
  wenxin:['#e2f6ff','#8087f5','#2374d5',journal(-11,'#ff8249')],
  spark:['#0a204f','#006cc6','#71e5ff',flare],
  coze:['#222054','#766ce1','#c6baff',bubbles],
  kling:['#072a2e','#087c7b','#60efd2',viewfinder(12,'#fff88c')],
  jimeng:['#feebff','#bea0ea','#ad4dc2',petal(8,'M-52 -52Q-122 -110 21 -165Q71 -92 11 -53Z',-5)],
  siliconcloud:['#20184b','#483abe','#bcb7ff',circuit('#231a6a',0)],
  trae:['#0d2e2b','#14664b','#63f6b6',terminal(-6,'#12362c')],
  manus:['#f8f1df','#b0afa8','#745733',journal(9,'#eb7842')],
  microsoftcopilot:['#eef4ff','#958cf0','#485fe5',sky(-31,['#fa6955','#29c6ae','#ffd672','#549ef2'])],
  notebooklm:['#1e203c','#464f97','#b8ccff',journal(-5,'#8478ec')],
  poe:['#311845','#ab6ec2','#ffb0f8',art(c=>[
    turn(-9,box(-142,-106,260,173,35,satin)+path('M-79 44V117L-8 60Z',c))+
    box(10,32,127,90,26,white)+path('M58 115L111 149V114Z',white)+repeat(3,i=>dot(72+i*20,85,6,'#633a96'))+glints(c)
  ],134)],
  deepl:['#0a2340','#185ea5','#63dcff',globe(-12,'#f8bd6d')],
  openrouter:['#e0f2ff','#83b8e2','#2063ad',circuit('#22476e',-9)],
  huggingface:['#4d251d','#cc751e','#ffdd63',sunrise],
  elevenlabs:['#1a1932','#706c9e','#b6baff',waves([83,42,107,189,143,251,81,134,173,226],0)],
  runway:['#211b28','#975766','#ffb689',viewfinder(-8,'#ff6a55')],
  ideogram:['#fff2db','#ffac97','#dd4e41',pixel],
  lovable:['#431438','#cd5277','#ffa18e',petal(5,'M0 -56C-160 -46 -88 -204 0 -126C88 -204 160 -46 0 -56Z',5)],
  replit:['#401b1b','#ad4220','#ffae62',terminal(7,'#55291e')],
  windsurf:['#0c2a36','#167e92','#75e6dc',sail],
  baiducloud:['#ecf3ff','#6b96fb','#1a74ee',sky(12,['#267af3','#f9494f','#6caaff','#0851be'])],
  mega:['#fff0f1','#ef8076','#ce242c',archive(-7,'#b5153b')],
  backblaze:['#490e1f','#b4382c','#ffb654',stack('#8c233a','#fff4a1')],
  hostinger:['#241552','#6830c5','#ceafff',stack('#442680','#8cfff7')],
  netcup:['#082b34','#126e79','#84f8dd',circuit('#003e4a',9)],
  contabo:['#0a244b','#1678ba','#7de9ff',stack('#14386e','#54ffe9')],
  ovh:['#e7f3ff','#668cda','#214e9e',globe(15,'#266de0')],
  godaddy:['#072832','#057677','#43e4c7',globe(-35,'#ffd884')],
  porkbun:['#fee6ee','#f892a7','#c64063',planet(22,'#d95173')],
  vercel:['#13172b','#464d74','#e4e7ff',peaks],
  netlify:['#0c3134','#00958e','#78f3dc',circuit('#0e465a',-18)],
  railway:['#211633','#68488e','#d9b4ff',planet(-14,'#c399ee')],
  supabase:['#092a25','#147755','#68eea5',stack('#14483f','#ffd776')],
  adguard:['#103729','#51a560','#a7f6a1',shield('#226441',-7)],
  nextdns:['#ebf5ff','#62aff7','#1657c2',shield('#1759b8',6)],
  linode:['#e4fbe8','#60cf90','#078748',stack('#02644b','#befb71')],
  dmit:['#0a1655','#1746b8','#90ccff',terminal(0,'#0a2252')],
  cloudcone:['#173821','#539648','#c2f98e',planet(-32,'#a3d644')],
  pikpak:['#e8efff','#79a4ff','#235ad6',archive(6,'#393fc1')],
  chatgpt:['#062e33','#137968','#66ffce',knots],
  claude:['#fff3e4','#f3ac75','#d8653d',art(c=>[
    repeat(24,i=>turn(i*15,box(-7,-156+i%3*9,14,106,7,i%3?c:white,.76)))+glints(white)
  ],136,-6)],
  gemini:['#191e60','#59399b','#78edff',flare],
  deepseek:['#e5f6ff','#509efa','#7aeaff',ocean(c=>
    path('M57 -43Q83 -142 155 -120Q137 -92 102 -73Q156 -80 162 -24Q99 -63 49 49Z','#1247b2')+
    line('M-136 38Q-97 -36 -43 8M-144 16Q-119 -32 -95 -33',white,5))],
  doubao:['#eeeaff','#849af9','#67e0ff',bubbles],
  kimi:['#101630','#2e417c','#81e4ff',planet(-21,'#69affa')],
  qwen:['#f5eaff','#a28af8','#7348fb',petal(3,'M-77 59L-100 -36L-21 -139L104 -94L126 -20L-7 -63Z',-9)],
  grok:['#080b19','#24324b','#e7ecff',planet(-36,'#050711')],
  perplexity:['#0a333e','#137378','#94ffeb',compass],
  cursor:['#202135','#5a5e78','#d6dfff',circuit('#222133',-9)],
  copilot:['#191840','#3e397f','#8cfff8',ship],
  midjourney:['#e1f3f9','#6eb2d1','#5ad6e6',sail],
  suno:['#390d3a','#bf3c7d','#ffaf56',waves([61,147,220,143,80,181,258,192,92],-9)],
  minimax:['#13123d','#7b347f','#ff6290',waves([96,173,92,219,143,319,146],7)],
  hunyuan:['#e6f7ff','#8ed7fa','#25a9ff',petal(4,'M-119 41Q-147 -89 -32 -131Q47 -161 114 -64Q-69 -108 -119 41Z',5)],
  mistral:['#fff3da','#ff9941','#ffce72',pixel],
  zhipu:['#152957','#4362b7','#a9e6ff',globe(21,'#4df5fb')],
  alibaba:['#fff2dd','#ffaf65','#ff9326',stack('#cb541b','#ffeb96')],
  tencent:['#ebf8ff','#6cb9f5','#4bffe4',sky(30,['#00a2ff','#004dc9','#02debe','#157ce0'])],
  huawei:['#410d29','#a91f41','#ff9a95',circuit('#621333',7)],
  googlecloud:['#e7f2ff','#7eacf8','#77ccff',sky(0,['#ff403a','#2785fb','#24b267','#ffbd1b'])],
  azure:['#dff6ff','#4ebcff','#49d9ff',peaks],
  aws:['#102138','#2d5676','#ffb940',aws],
  digitalocean:['#082959','#046be5','#4de9ff',ocean(c=>
    repeat(5,i=>move(i%2?-109:108,i*44-92,ring(10+i,10+i,white,3))))],
  vultr:['#071e55','#1476ce','#62efff',stack('#093d91','#86ffbf')],
  hetzner:['#460f1f','#a62640','#ff8c8e',stack('#801625','#fff3bc')],
  cloudflare:['#fff4de','#ffad4e','#ffd453',sunrise],
  namecheap:['#492034','#be5428','#ffbd76',globe(-30,'#ff6428')]
}
