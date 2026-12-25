'use strict'

// Leave the left side for the countdown and keep the mark inside the widget crop.
const white='#fff', ink='#142846', gold='#ffc541', coral='#ff675d'
const path=(d,c,o=1)=>'<path d="'+d+'" fill="'+c+'" opacity="'+o+'"/>'
const stroke=(d,c,w=4,o=1)=>'<path d="'+d+'" stroke="'+c+'" fill="none" stroke-width="'+w+'" opacity="'+o+'" stroke-linejoin="round" stroke-linecap="round"/>'
const dot=(x,y,r,c,o=1)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'" opacity="'+o+'"/>'
const rect=(x,y,w,h,r,c,o=1)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'" opacity="'+o+'"/>'
const group=(t,s)=>'<g transform="'+t+'">'+s+'</g>'
const turn=(a,s)=>group('rotate('+a+' 550 216)',s)
const at=(x,y,k,s)=>group('translate('+x+' '+y+') scale('+k+')',s)
const repeat=(n,paint)=>Array.from({length:n},(_,i)=>paint(i)).join('')
const star=(x,y,k,c=white)=>at(x,y,k,path('M0-18Q1-2 17 0Q2 2 0 18Q-2 2-17 0Q-2-2 0-18',c))
const cloud=(x,y,k,c=white)=>at(x,y,k,path('M-52 0a22 22 0 1 1 0-44a36 36 0 0 1 69-11a25 25 0 0 1 40 15a20 20 0 1 1 0 40Z',c))
const shadow='<ellipse cx="550" cy="370" rx="122" ry="12" fill="#19244a" opacity=".13"/>'
const scene=(base,end,accent,paint,angle=0)=>[base,end,accent,badge=>
  dot(550,216,157,accent,.11)+paint(accent)+badge(550,216,142,angle)+
  star(401,115,.78)+star(677,335,.82)+dot(684,304,4,white)+dot(395,137,3,white)]
const page=(a,c)=>turn(a,rect(450,88,203,270,14,ink,.16)+rect(450,79,203,270,14,c))
const leaf=(x,y,k,a,c)=>at(x,y,k,group('rotate('+a+')',path('M0 0Q-65-37-26-90Q25-63 0 0Z',c)+stroke('M0 0L-20-63',white,3,.5)))
const music=(x,y,k,c)=>at(x,y,k,stroke('M0 0V-40L37-47V-7',c,8)+dot(-6,0,10,c)+dot(31,-7,10,c))
const wheel=(x,y,r)=>dot(x,y,r,ink)+dot(x,y,r*.64,white)+dot(x,y,r*.3,ink)
const book=c=>rect(414,134,272,198,12,c)+path('M421 115Q487 91 550 122Q610 91 679 115V319Q610 294 550 328Q487 294 421 319Z','#fff9e9')+
  stroke('M550 124V317',ink,4,.14)+repeat(7,i=>stroke('M439 '+(139+i*24)+'q43-12 92 5m39 0q49-17 92-5',ink,4,.13))+
  path('M610 104h27v68l-14-14-13 14Z',c)
const sheet=(x,y,c)=>rect(x,y,46,52,8,c)+stroke('M'+(x+11)+' '+(y+14)+'h22m-22 10h15',white,4,.85)
const panel=(x,y,c)=>rect(x,y,89,60,17,c)+path('M'+(x+13)+' '+(y+55)+'v20l24-20Z',c)+repeat(3,i=>dot(x+26+i*18,y+30,5,white))

module.exports={
  pan115:scene('#131e43','#4466ac','#8ab3ff',a=>
    shadow+cloud(531,211,1.84,'#d8f3ff')+sheet(417,149,'#5689e9')+sheet(633,153,'#38cdb6')+
    repeat(3,i=>at(435,202+i*48,1,rect(0,5,230,44,12,ink,.46)+rect(0,0,230,44,12,i===1?a:white)+
      rect(13,18,54,8,4,ink,.55)+dot(211,22,6,i===1?white:'#22c7b0')))),
  tianyi:scene('#e0f7ff','#84b7fc','#1283ef',a=>
    dot(578,152,102,'#fff4bc')+cloud(576,285,1.65)+cloud(460,317,1,'#a7dcff')+
    stroke('M422 349C629 412 766 211 648 105',white,3,.9)+
    path('M601 106L699 59L676 144L652 120L632 132L633 114Z',white)+
    path('M633 114L699 59L652 120L632 132Z',a,.54)+star(454,132,1.3,gold),-5),
  cmcc:scene('#dfedff','#5394ff','#1759cf',a=>
    shadow+cloud(564,197,1.62)+turn(-6,
      path('M421 293V130Q421 112 437 112H498L520 138H655Q673 138 673 155V298Z',a)+
      rect(439,148,216,160,14,'#a7efff')+rect(433,162,234,165,12,white)+
      path('M407 183H688L670 318Q668 338 649 338H445Q428 338 425 318Z','#42bafa')+
      stroke('M431 201H664',white,6,.55))+cloud(649,343,.74),-6),
  wenku:scene('#def7ec','#65d8bb','#008a70',a=>
    shadow+page(-12,a)+page(9,'#aaf2da')+page(0,white)+
    repeat(8,i=>stroke('M469 '+(118+27*i)+'h155',ink,5,.16))+rect(472,95,105,8,4,a)+
    turn(14,rect(666,94,19,173,4,gold)+rect(666,94,19,18,4,coral)+
      path('M666 267L675 293L685 267Z','#ffdfc6')+path('M672 283H679L675 293Z',ink))),
  tencentmeeting:scene('#123067','#3979d4','#74ccff',a=>
    shadow+rect(418,116,264,192,16,ink)+rect(427,126,246,172,12,'#a4dbff')+
    dot(550,121,3,white)+path('M418 308H682L706 334H394Z','#c5e4ff')+rect(395,333,310,9,5,a)+
    panel(433,78,'#27bfac')+panel(595,62,'#f49745')+dot(650,276,14,'#14b68a')+
    stroke('M644 276L648 280L656 272',white,3)),
  kugou:scene('#112344','#225ca8','#50cdff',a=>
    dot(550,216,131,ink)+repeat(5,i=>dot(550,216,121-i*9,i%2?ink:'#294366'))+
    stroke('M411 226V198a139 139 0 0 1 278 0v28',ink,24)+stroke('M411 212V198a139 139 0 0 1 278 0v14',a,8)+
    [400,656].map(x=>rect(x,191,44,102,19,ink)+rect(x+6,197,32,90,14,a)).join('')+music(441,345,.84,white)),
  kuwo:scene('#fff6c9','#ffb93d','#ca5316',a=>
    shadow+stroke('M456 186V119Q456 99 475 99H626Q645 99 645 119V186',ink,17)+
    rect(400,142,300,184,25,a)+rect(400,134,300,184,25,'#ff8350')+
    [461,639].map(x=>dot(x,229,54,ink)+dot(x,229,40,'#334667')+dot(x,229,19,gold)).join('')+
    music(439,125,.86,'#09a6e3')+music(625,99,.78,a)),
  neteasegame:scene('#122c3a','#25685c','#60edb4',a=>
    cloud(550,233,1.97,'#90f9d7')+shadow+
    path('M475 158Q434 151 424 206L397 310C391 350 418 365 444 337L488 290H612L656 337C682 365 709 350 703 310L676 206Q666 151 625 158Z',ink)+
    stroke('M425 233H466M445 212V254',white,11)+
    [a,coral,gold,white].map((c,i)=>dot(653+[0,19,0,-19][i],230+[-19,0,19,0][i],8,c)).join('')+
    star(472,91,.9,a)+star(627,76,1.3,gold)),
  qidian:scene('#ffeddd','#fd9869','#cf2d38',a=>
    shadow+turn(-9,book(a))+turn(-12,rect(440,70,27,96,13,a)+dot(453,88,7,gold))+
    path('M613 123Q619 33 683 48Q683 96 613 123Z',white)+stroke('M606 137L665 63',a,4),-9),
  qqreader:scene('#102043','#374699','#91c9ff',a=>
    dot(550,179,120,'#f7df90')+dot(511,139,107,'#303d83')+
    star(456,107,1.34,gold)+star(550,64,.74)+star(656,165,1.1)+
    turn(5,rect(438,83,224,279,27,ink)+rect(448,93,204,259,18,'#e7f8ff')+
      repeat(7,i=>stroke('M467 '+(118+i*31)+'h166',a,7,.5))+dot(550,341,6,ink)),5),
  fanqie:scene('#fff2db','#ffad63','#da4619',a=>
    leaf(554,136,1.15,-37,'#42935b')+leaf(560,139,.97,59,'#76ba50')+
    dot(511,207,102,'#ef5c37')+dot(596,207,102,'#ff7544')+
    at(550,246,.91,at(-550,-185,1,book(a)))+star(668,120,1.2,gold)),
  bilimanga:scene('#dff9ff','#59d3e3','#0877a9',a=>
    repeat(8,j=>repeat(8,i=>dot(431+i*34,97+j*34,4,a,.34)))+
    path('M410 191L459 176L419 80L513 125L562 42L596 128L677 86L646 175L708 202L644 236L696 327L589 295L560 392L521 308L429 348L458 255L387 240Z',ink)+
    path('M427 196L473 183L441 105L516 140L559 68L590 144L658 109L631 178L685 203L630 233L671 309L586 283L558 358L527 291L450 327L472 248L412 237Z',gold)+
    star(647,125,1.5)+star(451,294,1.4),-7),
  meituan:scene('#fff8ca','#ffc842','#9e5400',a=>
    shadow+wheel(451,324,44)+wheel(648,324,44)+
    path('M396 312Q396 256 461 253H518L537 302H587L618 192L653 193L624 318Z','#f49e10')+
    rect(423,246,103,18,9,ink)+stroke('M633 227L645 145H612',ink,11)+
    dot(650,162,21,a)+dot(656,162,15,white)+stroke('M399 175H454M421 201H447M397 226H435',white,9)),
  hema:scene('#e2faff','#62d5ea','#016495',a=>
    shadow+leaf(479,205,.97,-14,'#29936e')+leaf(466,200,1.12,19,'#72cc62')+
    turn(23,rect(557,41,47,182,23,'#f69d45')+stroke('M565 78L585 67M565 104L585 93',white,6,.8))+
    dot(634,172,44,coral)+leaf(631,137,.48,51,'#3ba16b')+
    path('M409 183H691L663 327Q660 342 643 342H458Q442 342 439 327Z',a)+
    rect(398,177,304,23,11,'#219ddb')+repeat(9,i=>rect(447+i*24,218,13,101,7,'#7cd9f7'))),
  pinduoduo:scene('#ffede4','#fe9486','#cc2640',a=>
    shadow+turn(-6,rect(431,141,238,200,13,'#ffce77')+rect(417,125,266,55,10,'#ffdc91')+
      rect(527,125,46,216,3,a)+rect(431,180,238,8,0,ink,.09)+
      stroke('M550 125C372 114 509-15 550 125C591-15 728 114 550 125',a,17)+
      dot(550,120,21,coral))+star(429,326,1.2),-6),
  maoyan:scene('#360f27','#aa303e','#ffc075',a=>
    shadow+turn(8,rect(413,115,272,187,8,ink)+[128,281].map(y=>repeat(13,i=>rect(420+20*i,y,12,9,1,white))).join('')+
      rect(420,148,258,120,3,'#8a4453'))+
    turn(-8,rect(427,142,250,160,7,a)+stroke('M446 154V291M654 154V291',coral,4)+
      repeat(6,i=>dot(653,167+i*20,4,ink)))+star(618,75,1.1,gold),-8),
  meitu:scene('#ffe6f0','#fa89b1','#cb2369',a=>
    shadow+rect(472,97,156,81,17,a)+rect(420,115,45,25,9,coral)+rect(401,133,298,189,28,a)+
    rect(401,127,298,185,28,white)+rect(401,173,298,96,3,'#ff8bb1')+
    dot(550,216,102,a)+dot(550,216,95,ink)+dot(550,216,89,'#59678b')+
    rect(647,141,36,17,6,'#ffd075')+star(654,231,1.47)),
  xingtu:scene('#101b20','#305749','#c2ff37',a=>
    turn(7,rect(426,91,258,290,6,ink,.23)+rect(421,82,258,290,6,white)+
      rect(434,95,232,215,4,'#264742')+dot(608,142,37,a)+
      path('M434 234L486 174L551 237L602 198L666 258V310H434Z','#68bd80')+
      path('M434 282L490 260L534 288L626 237L666 275V310H434Z','#1b795e')+
      stroke('M457 340H642',ink,4)+dot(559,340,10,'#59973f'))+star(466,86,1.08,a),7)
}
