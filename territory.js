/* ===== قلمرو، نقشه‌ی جنگ، قبیله و رتبه‌بندی =====
   همه‌ی نتیجه‌ها را سرور حساب می‌کند؛ این فایل فقط نمایش می‌دهد. */
(()=>{
const NM={hq:'ستاد فرماندهی',mine:'معدن طلا',barracks:'پادگان',launcher:'کارخانه و پرتابگر موشک',wall:'دیوار',tower:'برج پدافند',dock:'اسکله'};
const DESC={hq:'سطح بقیه‌ی ساختمان‌ها از سطح ستاد بالاتر نمی‌رود. گنجایش طلا را بیشتر می‌کند.',mine:'خودکار طلا تولید می‌کند.',barracks:'سرباز تربیت می‌کند. سطح بالاتر = سریع‌تر و جای بیشتر.',launcher:'موشک می‌سازد. سطح بالاتر = سریع‌تر و جای بیشتر.',wall:'دفاع سربازها را قوی‌تر می‌کند. موشک دیوار را ضعیف می‌کند.',tower:'موشک دشمن را رهگیری می‌کند و کشتی‌هایش را غرق می‌کند.',dock:'کشتی می‌سازد. هر کشتی ۱۵ سرباز بیشتر می‌برد.'};
const UN={s:'سرباز',m:'موشک',sh:'کشتی'},UI={s:'/i-soldier.webp',m:'/i-missile.webp',sh:''};
const IMG={},img=n=>{let i=IMG[n];if(!i){i=IMG[n]=new Image();i.src='/'+n+'.webp'}return i.complete&&i.naturalWidth?i:null};
const BI={hq:'b-hq',mine:'b-mine',barracks:'b-barracks',launcher:'b-launcher',wall:'b-wall',tower:'b-tower'};
const W={k:null,cfg:null,at:0,off:0,sub:'base',sel:null,place:null,move:null,map:null,mapAt:0,tgt:null,clan:null,rank:null,season:null,loop:0,asked:0,pending:null};

const css=document.createElement('style');css.textContent=`
.wallet img{height:20px;width:20px;object-fit:contain;vertical-align:-4px;margin-left:4px}
.wallet{padding:3px 10px;font-size:14px;white-space:nowrap;display:inline-block}
header h1{font-size:18px;white-space:nowrap}
#wtabs button{font-size:12.5px;padding:7px 2px;white-space:nowrap}
.prof{display:flex;align-items:center;gap:10px}
.prof .av{width:62px;height:62px;border-radius:50%;background:var(--p2);object-fit:contain;border:3px solid var(--gold)}
.prof b{font-size:17px}.prof small{display:block;color:var(--mute);font-size:12px}
.cr{display:inline-flex;align-items:center;gap:4px;color:var(--gold);font-weight:800}.cr img{height:18px}
.cv{border-radius:16px;overflow:hidden;border:1px solid var(--line);margin-bottom:10px;background:#0b3a63}
.cv canvas{height:auto;touch-action:manipulation;cursor:pointer}
.ic{width:52px;height:52px;flex:none;object-fit:contain;background:rgba(120,90,255,.14);border-radius:12px}
.pb{height:8px;border-radius:5px;background:var(--p2);overflow:hidden;margin:4px 0}.pb i{display:block;height:100%;background:linear-gradient(90deg,#b45cff,#2fe0a0)}
.army{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center}
.army div{background:var(--p2);border-radius:12px;padding:8px 4px}.army img,.army span{height:48px;width:48px;object-fit:contain;display:block;margin:0 auto;font-size:34px;line-height:48px}
.army small{display:block;color:var(--mute);font-size:11px}
.flags{display:flex;gap:8px;flex-wrap:wrap}.flags button{width:40px;height:40px;border-radius:10px;border:3px solid transparent;cursor:pointer;font-weight:800;color:#000}
.flags button.on{border-color:#fff}
.alarm{background:#5a0f2e;border:1px solid var(--hot);border-radius:12px;padding:8px 12px;margin-bottom:10px;font-weight:800;text-align:center;animation:al 1s infinite alternate}
@keyframes al{to{background:#8a1540}}
input[type=range]{padding:0;background:none;border:0;accent-color:#b45cff}
#rp{position:fixed;inset:0;z-index:35;background:#06030f;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:10px}
#rp canvas{width:min(100%,560px);height:auto;border-radius:16px}
#rp .btn{max-width:560px;margin-top:10px}
@media(prefers-reduced-motion:reduce){.alarm{animation:none}}`;
document.head.appendChild(css);

$('war').innerHTML=`
<div class="subtabs" id="wtabs"><button data-w="base" class="on">قلمرو من</button><button data-w="map">نقشه‌ی جنگ <i class="bd hide" id="wbd"></i></button><button data-w="clan">قبیله</button><button data-w="rank">رتبه‌ها</button></div>
<div id="walarm" class="alarm hide"></div>
<div id="w-base">
  <div class="card" id="wprof"></div>
  <div class="cv"><canvas id="bc" width="720" height="520"></canvas></div>
  <p class="sub" id="bhint" style="text-align:center"></p>
  <div class="card hide" id="bsel"></div>
  <div class="card"><h2>🎖️ ارتش من</h2><div class="army" id="army"></div></div>
  <div class="card"><h2>🏗️ ساخت ساختمان</h2><div id="bmenu"></div></div>
  <div class="card"><h2>🎯 مأموریت‌های امروز</h2><div id="quests"></div></div>
  <div class="card"><h2>💱 صرافی</h2><p class="sub" id="cvinfo"></p><input id="cva" type="number" value="500" min="10">
    <div class="row"><button class="btn ok" id="c2g">سکه ← طلا</button><button class="btn g" id="g2c">طلا ← سکه</button></div></div>
  <div class="card"><h2>🚩 رنگ پرچم</h2><p class="sub">فقط ظاهر است. هر رنگ تازه ۳۰۰ سکه.</p><div class="flags" id="flags"></div></div>
  <details class="card"><summary><b>❓ چطور بازی کنم؟</b></summary><p class="sub" style="margin-top:8px">۱) معدن طلا بساز و ارتقا بده. ۲) در پادگان سرباز و در کارخانه موشک بساز. ۳) از «نقشه‌ی جنگ» اول به اردوگاه‌های راهزن حمله کن (سپرت حفظ می‌شود). ۴) بعد سراغ بازیکن‌ها برو و تاج بگیر. ۵) سربازها بدون کشتی فقط ۱۰ نفر جا دارند؛ اسکله بساز. ۶) فقط طلا دزدیده می‌شود، سکه هرگز.</p></details>
</div>
<div id="w-map" class="hide">
  <div class="cv"><canvas id="mc" width="720" height="660"></canvas></div>
  <p class="sub" style="text-align:center">روی یک جزیره بزن. 🏕️ اردوگاه‌ها تمرینی‌اند.</p>
  <div class="card hide" id="mtgt"></div>
  <div class="card"><h2>⏱️ لشکرهای من</h2><div class="list" id="marches"></div></div>
  <div class="card"><h2>📜 گزارش نبردها</h2><div id="reports"></div></div>
</div>
<div id="w-clan" class="hide"></div>
<div id="w-rank" class="hide"></div>`;

const left=end=>Math.max(0,end-Date.now());
const dur=ms=>{let s=Math.ceil(ms/1000);const h=Math.floor(s/3600),m=Math.floor(s%3600/60);s%=60;return h?fa(h)+' ساعت و '+fa(m)+' دقیقه':m?fa(m)+':'+(s<10?'۰':'')+fa(s):fa(s)+' ثانیه'};
const T=end=>`<span data-end="${end}">${dur(left(end))}</span>`;
const srv=ts=>ts+W.off;
const title=c=>c<50?'سرباز':c<150?'ستوان':c<400?'سرگرد':c<900?'سرهنگ':'ژنرال';
const upCost=(t,l)=>Math.round(W.cfg.BLD[t].c*Math.pow(1.8,l));
const upSec=(t,l)=>Math.min(8*3600,Math.round(W.cfg.BLD[t].s*Math.pow(1.9,l)));
const lv=t=>W.k.b.reduce((a,b)=>b.t===t?Math.max(a,b.l):a,0);
const goldNow=()=>{const k=W.k;return k.gold<k.cap?Math.min(k.cap,k.gold+k.rate*(Date.now()-W.at)/36e5):k.gold};
const speedPrice=ms=>Math.max(1,Math.ceil(ms/3e4));
const get=()=>tx({t:'k_get',cfg:W.cfg?0:1},1);
const active=()=>tab==='war'&&!document.hidden;

/* ---------- صدا ---------- */
let AC;function boom(v=.25){try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();const n=AC.sampleRate*.5,b=AC.createBuffer(1,n,AC.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,3);const s=AC.createBufferSource(),f=AC.createBiquadFilter(),g=AC.createGain();s.buffer=b;f.type='lowpass';f.frequency.value=500;g.gain.value=v;s.connect(f);f.connect(g);g.connect(AC.destination);s.start()}catch(e){}}

/* ---------- رسم ---------- */
function poly(x,pts,fill){x.beginPath();pts.forEach((p,i)=>i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));x.closePath();x.fillStyle=fill;x.fill()}
function sea(x,w,h,t){const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#12598f');g.addColorStop(1,'#07243f');x.fillStyle=g;x.fillRect(0,0,w,h);
  x.lineWidth=2;for(let r=0;r<h/44;r++){x.strokeStyle='rgba(255,255,255,'+(.05+.02*(r%3))+')';x.beginPath();for(let px=0;px<=w;px+=18){const py=r*44+20+Math.sin(px/55+t*1.1+r*1.7)*5;px?x.lineTo(px,py):x.moveTo(px,py)}x.stroke()}}
function ship(x,px,py,s,color,ang=0){x.save();x.translate(px,py);x.rotate(ang);x.scale(s,s);
  poly(x,[[-40,0],[40,0],[30,16],[-28,16]],'#3b3f58');x.fillStyle=color;x.fillRect(-38,0,76,4);x.fillStyle='#8a8fa6';x.fillRect(-18,-13,30,13);x.fillStyle='#59b7ff';x.fillRect(-13,-9,20,4);
  x.fillStyle='#3b3f58';x.fillRect(12,-7,22,4);x.fillStyle='#cfd5e6';x.fillRect(-6,-28,3,15);poly(x,[[-3,-28],[14,-24],[-3,-19]],color);x.restore()}
function flag(x,px,py,c,t){x.strokeStyle='#ddd';x.lineWidth=3;x.beginPath();x.moveTo(px,py);x.lineTo(px,py-34);x.stroke();const w=Math.sin(t*4)*3;poly(x,[[px,py-34],[px+26,py-29+w],[px,py-20]],c)}
function dockArt(x,cx,cy,s,t){x.save();x.translate(cx,cy);x.scale(s,s);poly(x,[[-50,0],[0,-26],[50,0],[0,26]],'#1b76b5');
  x.strokeStyle='#8a5a2b';x.lineWidth=12;x.beginPath();x.moveTo(-34,-4);x.lineTo(10,19);x.stroke();x.lineWidth=2;x.strokeStyle='#5a3a1a';for(let i=0;i<6;i++){x.beginPath();x.moveTo(-32+i*8,-10+i*4.2);x.lineTo(-38+i*8,2+i*4.2);x.stroke()}
  x.fillStyle='#b9874f';x.fillRect(-38,-30,20,22);poly(x,[[-42,-30],[-28,-42],[-14,-30]],'#7a3b22');ship(x,16,-8+Math.sin(t*2)*2,.65,'#e0443a',-.12);x.restore()}
function building(x,t,cx,cy,w,time,fc){
  if(t==='dock')return dockArt(x,cx,cy,w/120,time);
  const i=img(BI[t]);if(i){const h=w*i.height/i.width;x.drawImage(i,cx-w/2,cy+w*.28-h,w,h)}else{poly(x,[[cx-w/3,cy],[cx,cy-w/3],[cx+w/3,cy],[cx,cy+w/6]],'#8a8fa6')}
  if(t==='hq'&&fc)flag(x,cx-w*.36,cy-w*.18,fc,time)}
function label(x,s,px,py,size=20,col='#fff'){x.font='800 '+size+'px Vazirmatn,Tahoma';x.textAlign='center';x.direction='rtl';x.lineWidth=5;x.strokeStyle='rgba(0,0,0,.75)';x.strokeText(s,px,py);x.fillStyle=col;x.fillText(s,px,py)}

/* شبکه‌ی ایزومتریک */
const iso=(ox,oy,tw,th)=>({c:(x,y)=>[ox+(x-y)*tw/2,oy+(x+y+1)*th/2],at:(px,py)=>{const u=(px-ox)/(tw/2),v=(py-oy)/(th/2);return[Math.floor((v+u)/2),Math.floor((v-u)/2)]},tw,th,ox,oy});
function island(x,g,n){const{ox,oy,tw,th}=g,W2=n*tw/2,H=n*th;
  poly(x,[[ox,oy-18],[ox+W2+30,oy+H/2],[ox,oy+H+22],[ox-W2-30,oy+H/2]],'#e8cf8f');
  poly(x,[[ox-W2-30,oy+H/2],[ox,oy+H+22],[ox,oy+H+46],[ox-W2-30,oy+H/2+22]],'#a8844a');
  poly(x,[[ox,oy+H+22],[ox+W2+30,oy+H/2],[ox+W2+30,oy+H/2+22],[ox,oy+H+46]],'#8a6a38');
  for(let a=0;a<n;a++)for(let b=0;b<n;b++){const[cx,cy]=g.c(a,b);poly(x,[[cx,cy-th/2],[cx+tw/2,cy],[cx,cy+th/2],[cx-tw/2,cy]],(a+b)%2?'#5f9e48':'#69aa50')}}

const BG=iso(360,120,104,56);
function drawBase(t){
  const x=$('bc').getContext('2d'),k=W.k;sea(x,720,520,t);if(!k)return;const n=W.cfg.GRID;island(x,BG,n);
  const free=(a,b)=>!k.b.some(o=>o.x===a&&o.y===b);
  if(W.place||W.move)for(let a=0;a<n;a++)for(let b=0;b<n;b++)if(free(a,b)){const[cx,cy]=BG.c(a,b);poly(x,[[cx,cy-22],[cx+44,cy],[cx,cy+22],[cx-44,cy]],'rgba(255,255,255,'+(.22+.12*Math.sin(t*5))+')')}
  for(const b of [...k.b].sort((a,c)=>a.x+a.y-c.x-c.y)){
    const[cx,cy]=BG.c(b.x,b.y);
    if(W.sel===b.id)poly(x,[[cx,cy-32],[cx+60,cy],[cx,cy+32],[cx-60,cy]],'rgba(255,183,3,'+(.55+.25*Math.sin(t*5))+')');
    x.globalAlpha=b.l?1:.45;building(x,b.t,cx,cy,118,t,W.cfg.FLAGS[k.flag]);x.globalAlpha=1;
    if(b.done){const tot=upSec(b.t,b.l)*1000,p=1-Math.min(1,left(srv(b.done))/tot);
      x.fillStyle='#000a';x.fillRect(cx-36,cy+8,72,10);x.fillStyle='#ffb703';x.fillRect(cx-34,cy+10,68*p,6);label(x,'🔨',cx+34,cy-30+Math.abs(Math.sin(t*6))*-8,26)}
    else{label(x,fa(b.l),cx,cy+30,17,'#ffe9a8');
      if(b.t==='mine'){const q=(t*.7+b.id*.3)%1;x.globalAlpha=1-q;label(x,'✦',cx+18,cy-10-q*40,22,'#ffd25a');x.globalAlpha=1}
      const u={barracks:'s',launcher:'m',dock:'sh'}[b.t];if(u&&k.q[u])label(x,'⚙️',cx+32,cy-34,22)}
  }
}

/* ---------- قلمرو: پنل‌ها ---------- */
function drawProfile(){const k=W.k;$('wprof').innerHTML=`<div class="prof"><img class="av" src="/i-commander.webp" alt=""><div style="flex:1;min-width:0"><b>فرمانده ${esc(me.name)}</b><small>${title(k.cr)}${k.clan?' · قبیله‌ی '+esc(k.clan):''}</small><span class="cr"><img src="/i-crown.webp" alt="تاج">${fa(k.cr)}</span> <small style="display:inline">قدرت ${fa(k.power)} · ${fa(k.wins)} پیروزی</small></div></div>
  <div class="row" style="margin-bottom:0;font-size:12px"><span>🏁 فصل ${fa(W.season.n)}: ${fa(Math.ceil(W.season.left/864e5))} روز مانده</span><span style="text-align:left">${k.shield?'🛡️ سپر: '+T(W.at+k.shield):'بدون سپر'}</span></div>
  <div class="pb"><i id="gbar"></i></div><small class="sub" id="ginfo"></small>${k.titles.length?'<div class="note">🏅 '+k.titles.map(esc).join(' · ')+'</div>':''}`}
function tickGold(){if(!W.k)return;const g=Math.floor(goldNow());$('gold').textContent=fa(g);const b=$('gbar');if(b){b.style.width=Math.min(100,g/W.k.cap*100)+'%';$('ginfo').textContent='طلا '+fa(g)+' از '+fa(W.k.cap)+' · تولید '+fa(W.k.rate)+' در ساعت'+(g>=W.k.cap?' · انبار پر است!':'')}}
function drawArmy(){const k=W.k;$('army').innerHTML=['s','m','sh'].map(u=>`<div>${UI[u]?`<img src="${UI[u]}" alt="">`:'<span>🚢</span>'}<b>${fa(k.un[u])} از ${fa(k.ucap[u])}</b><small>${UN[u]}${k.away[u]?' · در سفر: '+fa(k.away[u]):''}</small></div>`).join('')}
function drawSel(){
  const k=W.k,b=k.b.find(o=>o.id===W.sel),box=$('bsel');if(!b){box.classList.add('hide');return}
  box.classList.remove('hide');const max=W.cfg.MAX_LV,cost=upCost(b.t,b.l);
  let h=`<div class="it">${BI[b.t]?`<img class="ic" src="/${BI[b.t]}.webp" alt="">`:'<span class="ic" style="font-size:30px;text-align:center;line-height:52px">⚓</span>'}<div class="im"><b>${NM[b.t]} · سطح ${fa(b.l)}</b><small>${DESC[b.t]}</small></div></div>`;
  if(b.done)h+=`<p class="sub">🔨 در حال ساخت: ${T(srv(b.done))}</p><button class="btn hot" data-sp="${b.id}">⚡ تسریع با سکه (<span data-price="${srv(b.done)}">${fa(speedPrice(left(srv(b.done))))}</span>)</button>`;
  else h+=b.l>=max?'<p class="sub">آخرین سطح ✨</p>':`<button class="btn" data-up="${b.id}">⬆️ ارتقا · ${fa(cost)} طلا · ${dur(upSec(b.t,b.l)*1000)}</button>`;
  const u={barracks:'s',launcher:'m',dock:'sh'}[b.t];
  if(u&&b.l){const U=W.cfg.UNIT[u],q=k.q[u],room=Math.max(0,k.ucap[u]-k.un[u]-k.away[u]-(q?q.n:0)),mx=Math.min(room,Math.floor(goldNow()/U.c));
    h+=`<p class="sub" style="margin-top:12px">ساخت ${UN[u]}: هر عدد ${fa(U.c)} طلا · جای خالی ${fa(room)}</p><div class="row">${[1,5].map(n=>`<button class="btn g" data-tr="${u}" data-n="${n}" ${room<n?'disabled':''}>+${fa(n)}</button>`).join('')}<button class="btn g" data-tr="${u}" data-n="${mx}" ${mx?'':'disabled'}>حداکثر (${fa(mx)})</button></div>`;
    if(q){const all=srv(q.next)+(q.n-1)*q.dur;h+=`<p class="sub">⚙️ ${fa(q.n)} ${UN[u]} در صف · بعدی ${T(srv(q.next))} · همه ${T(all)}</p><button class="btn hot" data-spu="${u}" data-end2="${all}">⚡ تکمیل فوری (<span data-price="${all}">${fa(speedPrice(left(all)))}</span> سکه)</button>`}}
  h+=`<div class="row"><button class="btn g" data-mv="${b.id}">↔️ جابه‌جایی</button></div>`;
  box.innerHTML=h}
function drawMenu(){const k=W.k;$('bmenu').innerHTML=Object.entries(W.cfg.BLD).map(([t,B])=>{const n=k.b.filter(b=>b.t===t).length,lock=lv('hq')<B.hq,full=n>=B.n;
  return`<div class="it">${BI[t]?`<img class="ic" src="/${BI[t]}.webp" alt="" loading="lazy">`:'<span class="ic" style="font-size:30px;text-align:center;line-height:52px">⚓</span>'}<div class="im"><b>${NM[t]} <em class="cnt">${fa(n)}/${fa(B.n)}</em></b><small>${lock?'🔒 ستاد سطح '+fa(B.hq):fa(upCost(t,0))+' طلا · '+dur(upSec(t,0)*1000)}</small></div><div class="ib">${full?'<small class="sub">کامل</small>':`<button class="btn s" data-bl="${t}" ${lock?'disabled':''}>ساخت</button>`}</div></div>`}).join('')}
function drawQuests(){const d=W.k.day,Q=[['۲ حمله انجام بده',d.atk,2,300],['۱۰ نیرو یا موشک بساز',d.train,10,200],['یک ساختمان بساز یا ارتقا بده',d.upg,1,300]];
  $('quests').innerHTML=Q.map(([s,v,n,g],i)=>`<div class="it"><div class="im"><b>${s}</b><div class="pb"><i style="width:${Math.min(100,v/n*100)}%"></i></div><small>${fa(Math.min(v,n))}/${fa(n)} · جایزه ${fa(g)} طلا</small></div><div class="ib"><button class="btn s ok" data-qs="${i}" ${v>=n&&!d.got.includes(i)?'':'disabled'}>${d.got.includes(i)?'گرفتی ✓':'دریافت'}</button></div></div>`).join('')}
function drawExtra(){const k=W.k,c=W.cfg,d=k.day;
  $('cvinfo').textContent='۱۰۰ سکه ← ۸۰ طلا · ۱۰۰ طلا ← ۶۰ سکه. امروز باقی‌مانده: '+fa(c.CAP_C2G-d.c2g)+' سکه و '+fa(c.CAP_G2C-d.g2c)+' طلا';
  $('flags').innerHTML=c.FLAGS.map((col,i)=>`<button data-fl="${i}" class="${k.flag===i?'on':''}" style="background:${col}" aria-label="پرچم ${fa(i+1)}">${k.flags.includes(i)?'':'🔒'}</button>`).join('')}
function drawReports(){const k=W.k;$('reports').innerHTML=k.rep.length?k.rep.map((r,i)=>{const mine=r.a===me.name,good=mine?r.stars>0:!r.stars;
  return`<div class="it"><div class="im"><b class="${good?'w':'l'}">${mine?'⚔️ حمله به '+esc(r.d):'🛡️ حمله‌ی '+esc(r.a)}</b><small>${'⭐'.repeat(r.stars)||'بدون ستاره'} · تخریب ${fa(r.dest)}٪ · غنیمت ${fa(r.loot)}${r.cr!==undefined?' · تاج '+((mine?r.cr:r.dcr)>0?'+':'−')+fa(Math.abs(mine?r.cr:r.dcr)):''}</small></div><div class="ib"><button class="btn s g" data-rp="${i}">▶️ پخش</button></div></div>`}).join(''):'<div class="empty">هنوز نبردی نداشتی</div>';
  const b=$('wbd');b.textContent=fa(k.unseen);b.classList.toggle('hide',!k.unseen);navBadge()}
function navBadge(){const btn=document.querySelector('#tabs [data-t=war]');let n=$('nwb');if(!n){n=document.createElement('i');n.id='nwb';n.className='bd';btn.appendChild(n)}const c=W.k?W.k.unseen:0;n.textContent=fa(c);n.classList.toggle('hide',!c)}
function drawAll(){if(!W.k||!W.cfg||!me)return;drawProfile();tickGold();drawArmy();drawSel();drawMenu();drawQuests();drawExtra();drawReports();if(W.tgt)drawTarget()}

/* ---------- نقشه‌ی جنگ ---------- */
const OUT=[0,1,2,3,4,5,6,7].map(i=>{const a=-Math.PI/2+i*Math.PI/4+.39;return[360+Math.cos(a)*290,325+Math.sin(a)*262]});
const INN=[[245,235],[475,235],[245,435],[475,435]];
function drawMap(t){
  const x=$('mc').getContext('2d');sea(x,720,660,t);const m=W.map;if(!m||!W.k){label(x,'در حال بارگذاری...',360,330,26);return}
  const isle=(px,py,r)=>{x.fillStyle='rgba(120,220,255,.18)';x.beginPath();x.ellipse(px,py+10,r+14,r*.55+8,0,0,7);x.fill();x.fillStyle='#e8cf8f';x.beginPath();x.ellipse(px,py+10,r,r*.5,0,0,7);x.fill();x.fillStyle='#69aa50';x.beginPath();x.ellipse(px,py+8,r*.82,r*.38,0,0,7);x.fill()};
  const sel=(px,py)=>{x.save();x.translate(px,py);x.rotate(t);x.strokeStyle='#ff4d8d';x.lineWidth=4;x.setLineDash([14,10]);x.beginPath();x.arc(0,0,62,0,7);x.stroke();x.restore();x.setLineDash([])};
  /* لشکرهای در راه */
  for(const v of m.mv){let p=null;if(v.d==='اردوگاه')continue;const i=m.l.findIndex(o=>o.n===v.d);if(i>=0)p=OUT[i];if(!p)continue;
    const tot=(m.l[i].sec||60)*1000,q=1-Math.min(1,left(W.mapAt+v.left)/tot),f=v.st==='go'?q:1-q;x.strokeStyle='rgba(255,255,255,.35)';x.setLineDash([6,8]);x.lineWidth=2;x.beginPath();x.moveTo(360,325);x.lineTo(p[0],p[1]);x.stroke();x.setLineDash([]);ship(x,360+(p[0]-360)*f,325+(p[1]-325)*f,.55,W.cfg.FLAGS[W.k.flag])}
  isle(360,325,66);building(x,'hq',360,322,116,t,W.cfg.FLAGS[W.k.flag]);label(x,'پایگاه تو',360,385,22,'#ffe9a8');
  m.camps.forEach((c,i)=>{const[px,py]=INN[i];isle(px,py,46);x.globalAlpha=c.cd?.4:1;building(x,'barracks',px,py,80,t);x.globalAlpha=1;label(x,'🏕️ سطح '+fa(c.l),px,py+50,19);if(W.tgt&&W.tgt.camp===i)sel(px,py)});
  m.l.forEach((p,i)=>{const[px,py]=OUT[i];isle(px,py,50);building(x,'hq',px,py,84,t,W.cfg.FLAGS[p.flag]);
    if(p.sh){x.strokeStyle='rgba(120,220,255,'+(.6+.3*Math.sin(t*3))+')';x.lineWidth=4;x.beginPath();x.arc(px,py,52,0,7);x.stroke()}
    label(x,(p.on?'● ':'')+p.n,px,py+50,19);if(p.clan)label(x,'['+p.clan+']',px,py+70,15,'#c9a6ff');if(W.tgt&&W.tgt.n===p.n)sel(px,py)});
  if(!m.l.length)label(x,'فعلاً حریف هم‌قدرتی نیست؛ اردوگاه‌ها را بزن',360,40,21,'#ffe9a8');
}
function target(){const m=W.map,g=W.tgt;if(!m||!g)return null;return g.camp!=null?m.camps[g.camp]:m.l.find(o=>o.n===g.n)}
function drawTarget(){
  const o=target(),box=$('mtgt');if(!o){box.classList.add('hide');return}box.classList.remove('hide');
  const g=W.tgt,camp=g.camp!=null,k=W.k,B=W.cfg.BOAT,P=W.cfg.PER_SHIP;
  g.sh=Math.min(g.sh,k.un.sh);g.m=Math.min(g.m,k.un.m);g.s=Math.min(g.s,k.un.s,B+g.sh*P);
  const sl=(u,max)=>`<label>${UN[u]}: <b id="v_${u}">${fa(g[u])}</b> از ${fa(k.un[u])}</label><input type="range" min="0" max="${max}" value="${g[u]}" data-sl="${u}" ${max?'':'disabled'}>`;
  box.innerHTML=(camp?`<h2>🏕️ اردوگاه راهزن‌ها · سطح ${fa(o.l)}</h2><p class="sub">سرباز: ${fa(o.s)} · برج: ${fa(o.tw)} · دیوار: ${fa(o.wall)} · غنیمت تا ${fa(o.gold)} طلا · راه ${dur(o.sec*1000)}</p>`
    :`<h2>${esc(o.n)} ${o.on?'<i class="on-dot"></i>':''}</h2><p class="sub">ستاد ${fa(o.hq)} · قدرت ${fa(o.p)} · تاج ${fa(o.cr)} · طلای قابل غارت حدود ${fa(o.gold)} · راه ${dur(o.sec*1000)}${o.sh?' · 🛡️ سپر دارد':''}</p>`)
    +sl('m',k.un.m)+sl('sh',k.un.sh)+sl('s',Math.min(k.un.s,B+g.sh*P))
    +`<p class="sub">ظرفیت حمل سرباز: ${fa(B+g.sh*P)}. موشک‌ها مصرف می‌شوند.</p><div class="row"><button class="btn hot" id="go" ${(g.m||g.s)&&!o.sh&&!o.cd?'':'disabled'}>${o.cd?'دوباره تا '+dur(o.cd):'⚔️ حمله'}</button>${camp?'':'<button class="btn g" id="tmsg" style="flex:none;width:auto">پیام</button>'}</div>${!camp&&k.shield?'<p class="note">با حمله به بازیکن، سپر محافظ خودت برداشته می‌شود.</p>':''}`}
function drawMarches(){const m=W.map;if(!m)return;
  $('marches').innerHTML=m.mv.length?m.mv.map(v=>`<div><span>${v.st==='go'?'⚔️ به سمت':'↩️ برگشت از'} ${esc(v.d)}</span><span>${T(W.mapAt+v.left)}</span></div>`).join(''):'<div><span>لشکری در راه نیست</span></div>';
  const a=$('walarm');a.classList.toggle('hide',!m.inc.length);a.innerHTML=m.inc.map(i=>`🚨 حمله‌ی ${esc(i.a)} در راه است: ${T(W.mapAt+i.left)}`).join('<br>')}

/* ---------- بازپخش نبرد (فقط نمایش) ---------- */
function replay(r){
  if($('rp'))$('rp').remove();
  const o=document.createElement('div');o.id='rp';o.innerHTML='<canvas width="720" height="760"></canvas><button class="btn g">رد کردن</button>';document.body.appendChild(o);
  const x=o.querySelector('canvas').getContext('2d'),btn=o.querySelector('button'),G=iso(360,110,96,50),mine=r.a===me.name;
  const base=(r.base||[]).map(([t,l,a,b])=>{const[cx,cy]=G.c(a,b);return{t,cx,cy,d:a+b,hit:0}}).sort((a,b)=>a.d-b.d);
  const towers=base.filter(b=>b.t==='tower'),hq=base.find(b=>b.t==='hq')||{cx:360,cy:260};
  let seed=7;for(const c of r.id)seed=(seed*31+c.charCodeAt(0))%2147483647;const R=()=>(seed=seed*48271%2147483647)/2147483647;
  const nm=Math.min(14,r.f.m),ni=r.f.m?Math.round(nm*r.int/r.f.m):0;
  const mis=Array.from({length:nm},(_,i)=>{const b=base.length?base[Math.floor(R()*base.length)]:hq;return{t0:1.4+i*.32,int:i%Math.max(1,Math.floor(nm/Math.max(1,ni)))===0&&i/Math.max(1,Math.floor(nm/Math.max(1,ni)))<ni,b,sx:40+R()*200,sy:790}});
  const ships=Array.from({length:Math.min(6,r.f.sh)},(_,i)=>({x:120+i*100+R()*30,y:600+(i%2)*55,sunk:i<r.sunk,t:2+R()}));
  const n=Math.min(26,r.landed),nAlive=r.landed?Math.round(n*r.alive/r.landed):0;
  const sol=Array.from({length:n},(_,i)=>({x:200+R()*320,y:520+R()*40,tx:hq.cx+(R()-.5)*190,ty:hq.cy+(R()-.3)*90,t0:3.4+R()*1.2,die:i>=nAlive?4.8+R()*3:99}));
  const defs=r.dDead?Array.from({length:Math.min(16,Math.max(3,r.dDead))},()=>({x:hq.cx+(R()-.5)*60,y:hq.cy+10,tx:200+R()*320,ty:410+R()*60,die:5+R()*3})):[];
  const parts=[],fired={};let shake=0,start=performance.now(),done=false;
  const ex=(px,py,big,col)=>{for(let i=0;i<(big?26:10);i++){const a=Math.random()*6.28,v=Math.random()*(big?150:80);parts.push({x:px,y:py,vx:Math.cos(a)*v,vy:Math.sin(a)*v-50,t:performance.now(),c:col||['#ffb703','#ff6b2b','#fff2a8','#555'][i%4],s:big?5+Math.random()*7:3+Math.random()*4})}if(big){shake=10;boom()}};
  const man=(px,py,col,dead)=>{x.save();x.translate(px,py);x.scale(1.35,1.35);if(dead){x.rotate(1.5);x.globalAlpha=.5}x.fillStyle=col;x.fillRect(-4,-10,8,11);x.fillStyle='#e0b088';x.beginPath();x.arc(0,-14,4,0,7);x.fill();x.fillStyle='#3d4a22';x.beginPath();x.arc(0,-15,5,3.14,6.28);x.fill();x.strokeStyle='#222';x.lineWidth=2;x.beginPath();x.moveTo(-2,-7);x.lineTo(9,-11);x.moveTo(-2,1);x.lineTo(-4,6);x.moveTo(2,1);x.lineTo(4,6);x.stroke();x.restore()};
  const once=(k,f)=>{if(!fired[k]){fired[k]=1;f()}};
  const end=()=>{done=true;btn.textContent='بستن';btn.className='btn'};
  btn.onclick=()=>{if(done)o.remove();else start-=2e4};
  (function frame(now){
    if(!o.isConnected)return;
    const t=(now-start)/1000;
    x.save();sea(x,720,760,t);if(shake>0.5){x.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);shake*=.88}
    island(x,G,6);
    for(const b of base){building(x,b.t,b.cx,b.cy,110,t,W.cfg&&W.cfg.FLAGS[mine?(r.flag||0):W.k.flag]);
      if(b.hit){for(let i=0;i<3;i++){const q=(t*.6+i/3)%1;x.fillStyle='rgba(40,40,40,'+.5*(1-q)+')';x.beginPath();x.arc(b.cx+Math.sin(q*5+i)*8,b.cy-20-q*60,8+q*14,0,7);x.fill()}x.fillStyle='#ff8a2b';x.beginPath();x.arc(b.cx+6,b.cy-14,6+Math.sin(t*17)*2,0,7);x.fill()}}
    ships.forEach((s,i)=>{const p=Math.min(1,t/2.4),px=s.x-(1-p)*560,py=s.y+Math.sin(t*2+i)*3;
      if(s.sunk&&t>s.t){const q=Math.min(1,(t-s.t)/1.8);once('s'+i,()=>{ex(px,py,true);if(towers[0])once('z'+i,()=>{})});
        if(towers.length&&t<s.t+.15){x.strokeStyle='#fff2a8';x.lineWidth=3;x.beginPath();x.moveTo(towers[i%towers.length].cx,towers[i%towers.length].cy-50);x.lineTo(px,py);x.stroke()}
        x.globalAlpha=1-q;ship(x,px,py+q*36,1.1,'#888',q*.6);x.globalAlpha=1;if(q<1){x.strokeStyle='rgba(255,255,255,'+(1-q)+')';x.beginPath();x.ellipse(px,py+16,30+q*50,8+q*14,0,0,7);x.stroke()}}
      else ship(x,px,py,1.1,'#ff4d8d')});
    defs.forEach(d=>{if(t<3.6)return;const q=Math.min(1,(t-3.6)/3);man(d.x+(d.tx-d.x)*q,d.y+(d.ty-d.y)*q+(t<d.die?Math.abs(Math.sin(t*9+d.x))*-3:0),'#4a5578',t>d.die)});
    sol.forEach(s=>{if(t<s.t0)return;const tt=Math.min(t,s.die),q=Math.min(1,(tt-s.t0)/3.2),px=s.x+(s.tx-s.x)*q,py=s.y+(s.ty-s.y)*q;man(px,py+(t<s.die&&q<1?Math.abs(Math.sin(t*10+s.x))*-4:0),'#6b7f3a',t>s.die);
      if(t<s.die&&q>.55&&Math.sin(t*13+s.x)>.86){x.fillStyle='#fff2a8';x.beginPath();x.arc(px+11,py-12,3.5,0,7);x.fill()}});
    mis.forEach((m,i)=>{const u=(t-m.t0)/1.6;if(u<0)return;const end_=m.int?.66:1;
      const pos=q=>[m.sx+(m.b.cx-m.sx)*q,m.sy+(m.b.cy-20-m.sy)*q-Math.sin(Math.PI*q)*150];
      if(u<end_){const p=pos(u),q=pos(u+.02),a=Math.atan2(q[1]-p[1],q[0]-p[0]);
        for(let k=1;k<8;k++){if(u-k*.025<0)break;const z=pos(u-k*.025);x.fillStyle='rgba(255,'+(200-k*18)+',80,'+(.6-k*.07)+')';x.beginPath();x.arc(z[0],z[1],7-k*.6,0,7);x.fill()}
        const mi=img('i-missile');x.save();x.translate(p[0],p[1]);x.rotate(a+.75);if(mi)x.drawImage(mi,-22,-23,44,46);x.restore();
        if(m.int&&u>.42&&towers.length){const tw=towers[i%towers.length],f=(u-.42)/(end_-.42),P=pos(end_);x.strokeStyle='#59d0ff';x.lineWidth=4;x.beginPath();x.moveTo(tw.cx+(P[0]-tw.cx)*Math.max(0,f-.3),tw.cy-55+(P[1]-tw.cy+55)*Math.max(0,f-.3));x.lineTo(tw.cx+(P[0]-tw.cx)*f,tw.cy-55+(P[1]-tw.cy+55)*f);x.stroke()}}
      else once('m'+i,()=>{const p=pos(end_);if(m.int)ex(p[0],p[1],false,'#59d0ff');else{ex(p[0],p[1],true);m.b.hit=1}})});
    for(let i=parts.length-1;i>=0;i--){const p=parts[i],a=(now-p.t)/1000;if(a>1){parts.splice(i,1);continue}x.globalAlpha=1-a;x.fillStyle=p.c;x.beginPath();x.arc(p.x+p.vx*a,p.y+p.vy*a+140*a*a,p.s*(1-a*.5),0,7);x.fill();x.globalAlpha=1}
    x.restore();
    label(x,mine?'حمله به '+r.d:'حمله‌ی '+r.a+' به پایگاه تو',360,44,28,'#ffe9a8');
    if(t>8.6||done){if(!done)end();x.fillStyle='rgba(10,5,25,.86)';x.fillRect(60,230,600,300);x.strokeStyle='#b45cff';x.lineWidth=4;x.strokeRect(60,230,600,300);
      const good=mine?r.stars>0:!r.stars;label(x,good?(mine?'پیروزی!':'دفاع موفق!'):(mine?'شکست':'پایگاه غارت شد'),360,295,44,good?'#2fe0a0':'#ff4d8d');
      label(x,'★'.repeat(r.stars)+'☆'.repeat(3-r.stars),360,355,48,'#ffb703');label(x,'تخریب '+fa(r.dest)+'٪ · طلای غارت‌شده '+fa(r.loot),360,405,26);
      label(x,'موشک: '+fa(r.hit)+' برخورد، '+fa(r.int)+' رهگیری',360,450,23);label(x,'سرباز زنده: '+fa(r.alive)+' از '+fa(r.f.s)+' · کشتی غرق‌شده: '+fa(r.sunk),360,490,23)}
    requestAnimationFrame(frame);
  })(start);
}

/* ---------- قبیله و رتبه ---------- */
function drawClan(){const c=W.clan,box=$('w-clan');if(!c)return;const m=c.mine;
  const keep=$('cli')&&$('cli').value,foc=document.activeElement&&document.activeElement.id==='cli';
  if(!m){box.innerHTML=`<div class="card"><h2>ساخت قبیله</h2><p class="sub">هزینه: ${fa(W.cfg.CLAN_COST)} طلا</p><div class="row send"><input id="cln" maxlength="20" placeholder="نام قبیله"><button class="btn" id="clnew" style="flex:none;width:auto">بساز</button></div></div>
    <div class="card"><h2>قبیله‌ها</h2>${c.list.length?c.list.map(x=>`<div class="rl-row"><span>🏰 ${esc(x.name)} · ${fa(x.n)} نفر · ${fa(x.cr)} تاج</span><button class="btn s" data-join="${x.id}">عضویت</button></div>`).join(''):'<div class="empty">هنوز قبیله‌ای نیست. اولی را بساز!</div>'}</div>`;return}
  box.innerHTML=`<div class="card"><h2>🏰 ${esc(m.name)}</h2><p class="sub">هم‌قبیله‌ها نمی‌توانند به هم حمله کنند.</p><div class="msgs" id="clm">${m.chat.length?m.chat.map(g=>msgH(g,g.f===me.name)).join(''):'<div class="empty">اولین پیام قبیله را بفرست</div>'}</div><div class="row send"><input id="cli" maxlength="300" placeholder="پیام به قبیله..."><button class="btn" id="clsend">ارسال</button></div></div>
    <div class="card"><h2>اعضا (${fa(m.members.length)})</h2>${m.members.map(x=>`<div class="rl-row"><span>${x.on?'<i class="on-dot"></i>':''}${esc(x.n)}${x.n===m.owner?' 👑':''} · ${fa(x.cr)} تاج</span>${m.owner===me.name&&x.n!==me.name?`<button class="btn s hot" data-kick="${esc(x.n)}">اخراج</button>`:''}</div>`).join('')}<div class="row"><button class="btn g" id="clleave">خروج از قبیله</button></div></div>`;
  scrollEnd($('clm'));if(keep)$('cli').value=keep;if(foc)$('cli').focus()}
function drawRank(){const r=W.rank;if(!r)return;
  $('w-rank').innerHTML=`<div class="card"><h2><img src="/i-crown.webp" alt="" style="height:24px;vertical-align:-5px"> برترین فرماندهان</h2><p class="sub">پایان فصل، سه نفر برتر امتیاز فصل جایزه‌ی ۵۰۰۰، ۳۰۰۰ و ۱۰۰۰ سکه می‌گیرند. تاج‌ها پاک نمی‌شوند.</p><div class="list">${r.l.map((x,i)=>`<div><span>${['🥇','🥈','🥉'][i]||fa(i+1)+'.'} ${esc(x.n)}${x.clan?' ['+esc(x.clan)+']':''}${x.t?' 🏅':''}</span><span class="w">${fa(x.cr)} تاج · فصل ${fa(x.sp)}</span></div>`).join('')||'<div>هنوز کسی نیست</div>'}</div></div>
    <div class="card"><h2>🏰 برترین قبیله‌ها</h2><div class="list">${r.clans.map((c,i)=>`<div><span>${fa(i+1)}. ${esc(c.name)} (${fa(c.n)})</span><span class="w">${fa(c.cr)} تاج</span></div>`).join('')||'<div>هنوز قبیله‌ای نیست</div>'}</div></div>`}

/* ---------- رویدادها ---------- */
function sub(s){W.sub=s;[...$('wtabs').children].forEach(b=>b.classList.toggle('on',b.dataset.w===s));['base','map','clan','rank'].forEach(n=>$('w-'+n).classList.toggle('hide',n!==s));
  if(s==='map'){tx({t:'k_map'});if(W.k&&W.k.unseen)tx({t:'k_get',seen:1})}if(s==='clan')tx({t:'cl_get'});if(s==='rank')tx({t:'k_rank'})}
$('wtabs').onclick=e=>{const b=e.target.closest('button');if(b)sub(b.dataset.w)};
const pt=(c,e)=>{const r=c.getBoundingClientRect();return[(e.clientX-r.left)/r.width*c.width,(e.clientY-r.top)/r.height*c.height]};
$('bc').onclick=e=>{const k=W.k;if(!k)return;const[px,py]=pt($('bc'),e),[a,b]=BG.at(px,py),n=W.cfg.GRID,in_=a>=0&&a<n&&b>=0&&b<n,o=in_&&k.b.find(v=>v.x===a&&v.y===b);
  if(W.place){if(in_&&!o){tx({t:'k_build',type:W.place,x:a,y:b});W.place=null;$('bhint').textContent=''}else{W.place=null;$('bhint').textContent='ساخت لغو شد'}return}
  if(W.move){if(in_&&!o)tx({t:'k_move',id:W.move,x:a,y:b});W.move=null;$('bhint').textContent='';return}
  W.sel=o?o.id:null;drawSel();if(o)$('bsel').scrollIntoView({behavior:'smooth',block:'nearest'})};
$('war').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.up)tx({t:'k_up',id:+d.up});
  else if(d.bl){W.place=d.bl;W.move=null;W.sel=null;drawSel();$('bhint').textContent='یک خانه‌ی روشن را بزن تا '+NM[d.bl]+' ساخته شود';$('bc').scrollIntoView({behavior:'smooth',block:'center'})}
  else if(d.mv){W.move=+d.mv;$('bhint').textContent='خانه‌ی جدید را بزن';$('bc').scrollIntoView({behavior:'smooth',block:'center'})}
  else if(d.sp){const o=W.k.b.find(v=>v.id===+d.sp);if(!o||!o.done)return;const p=speedPrice(left(srv(o.done)));if(confirm('با '+fa(p)+' سکه فوری تمام شود؟'))tx({t:'k_speed',id:+d.sp,max:p})}
  else if(d.spu){const p=speedPrice(left(+d.end2));if(confirm('با '+fa(p)+' سکه فوری تمام شود؟'))tx({t:'k_speed',unit:d.spu,max:p})}
  else if(d.tr)tx({t:'k_train',u:d.tr,n:+d.n});
  else if(d.qs)tx({t:'k_quest',i:+d.qs});
  else if(d.fl){const i=+d.fl;if(W.k.flags.includes(i)||confirm('این پرچم با ۳۰۰ سکه خریده شود؟'))tx({t:'k_flag',i})}
  else if(d.rp)replay(W.k.rep[+d.rp]);
  else if(d.join)tx({t:'cl_join',id:d.join});
  else if(d.kick){if(confirm(d.kick+' اخراج شود؟'))tx({t:'cl_kick',n:d.kick})}
  else if(b.id==='clnew')tx({t:'cl_new',name:$('cln').value});
  else if(b.id==='clleave'){if(confirm('از قبیله خارج می‌شوی؟'))tx({t:'cl_leave'})}
  else if(b.id==='clsend'){const v=$('cli').value.trim();if(v&&tx({t:'cl_chat',m:v}))$('cli').value=''}
  else if(b.id==='c2g'||b.id==='g2c')tx({t:'k_conv',dir:b.id,a:+$('cva').value});
  else if(b.id==='go'){const g=W.tgt;tx({t:'k_atk',to:g.n,camp:g.camp,m:g.m,s:g.s,sh:g.sh});W.tgt=null;$('mtgt').classList.add('hide')}
  else if(b.id==='tmsg'){const n=W.tgt.n;setTab('chat');chatTab('p');openTh(n)}
});
$('w-clan').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='cli')$('clsend').click()});
$('mtgt').oninput=e=>{const u=e.target.dataset.sl;if(!u)return;W.tgt[u]=+e.target.value;$('v_'+u).textContent=fa(+e.target.value)};
$('mtgt').onchange=()=>drawTarget();
$('mc').onclick=e=>{const m=W.map;if(!m)return;const[px,py]=pt($('mc'),e),near=p=>Math.hypot(p[0]-px,p[1]-py)<62;
  const i=OUT.slice(0,m.l.length).findIndex(near),c=INN.findIndex(near),k=W.k.un;
  const def={m:k.m,sh:k.sh,s:Math.min(k.s,W.cfg.BOAT+k.sh*W.cfg.PER_SHIP)};
  W.tgt=i>=0?{n:m.l[i].n,...def}:c>=0?{camp:c,...def}:null;drawTarget();if(W.tgt)$('mtgt').scrollIntoView({behavior:'smooth',block:'nearest'})};

Object.assign(H,{
  k(d){W.off=Date.now()-d.now;W.at=Date.now();W.k=d.k;W.season=d.season;if(d.cfg)W.cfg=d.cfg;if(!W.cfg){tx({t:'k_get',cfg:1});return}drawAll();if(active()&&W.sub==='map')tx({t:'k_map'},1)},
  k_map(d){W.map=d;W.mapAt=Date.now();drawMarches();if(W.tgt&&!target())W.tgt=null;if(document.activeElement&&document.activeElement.dataset.sl)return;if(W.tgt)drawTarget();else $('mtgt').classList.add('hide')},
  k_report(d){if(active()&&!$('rp'))replay(d.r);else toast('⚔️ نتیجه‌ی نبرد آماده است (تب قلمرو ← گزارش‌ها)');get()},
  k_rank(d){W.rank=d;drawRank()},
  clan(d){W.clan=d;if(W.cfg)drawClan()}
});

window.warOn=()=>{get();if(W.sub!=='base')sub(W.sub);if(!W.loop){W.loop=1;requestAnimationFrame(loop)}};
window.warStart=()=>{get();if(tab==='war')warOn()};
let last=0;
function loop(now){if(!active()){W.loop=0;return}
  if(now-last>40){last=now;const t=now/1000;if(W.sub==='base'&&W.cfg)drawBase(t);else if(W.sub==='map'&&W.cfg)drawMap(t)}
  requestAnimationFrame(loop)}
document.addEventListener('visibilitychange',()=>{if(active())warOn()});
setInterval(()=>{
  if(!me||!W.k)return;tickGold();let finished=false;
  document.querySelectorAll('[data-end]').forEach(e=>{const l=left(+e.dataset.end);e.textContent=dur(l);if(!l)finished=true});
  document.querySelectorAll('[data-price]').forEach(e=>e.textContent=fa(speedPrice(left(+e.dataset.price))));
  if(W.k.b.some(b=>b.done&&!left(srv(b.done)))||Object.values(W.k.q).some(q=>!left(srv(q.next))))finished=true;
  if(finished&&Date.now()-W.asked>2000){W.asked=Date.now();get();if(W.sub==='map')tx({t:'k_map'},1)}
},1000);
setInterval(()=>{if(me&&active()&&W.sub==='map')tx({t:'k_map'},1)},5000);
})();
