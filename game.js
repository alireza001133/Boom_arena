/* ===== بمب درآمد — موتور بازی استراتژی (همه‌ی محاسبه‌ها سمت سرور) ===== */
const HOUR=36e5,DAY=864e5;
export const GRID=6,SEASON_DAYS=45;
/* c: هزینه‌ی پایه (طلا) · s: زمان پایه (ثانیه) · n: حداکثر تعداد · hq: سطح ستاد لازم */
export const BLD={
  hq:{c:600,s:60,n:1,hq:1},mine:{c:200,s:30,n:3,hq:1},barracks:{c:250,s:40,n:1,hq:1},
  launcher:{c:400,s:60,n:1,hq:1},wall:{c:150,s:20,n:4,hq:1},tower:{c:350,s:45,n:3,hq:2},dock:{c:500,s:90,n:1,hq:2}};
export const UNIT={s:{c:30,s:20,at:'barracks'},m:{c:150,s:90,at:'launcher'},sh:{c:400,s:180,at:'dock'}};
export const FLAGS=['#ff4d8d','#2fe0a0','#59b7ff','#ffb703','#b45cff','#ffffff'];
const FLAG_PRICE=300,CAP_C2G=3000,CAP_G2C=2000,SHIELD=DAY,MAX_LV=10,CLAN_COST=500,CLAN_MAX=20;
const BOAT=10,PER_SHIP=15;
const rnd=()=>(crypto.getRandomValues(new Uint32Array(1))[0]+1)/4294967297;
const hashN=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0};
const int=(v,max)=>Math.max(0,Math.min(Math.floor(+v)||0,max));
export const upCost=(t,l)=>Math.round(BLD[t].c*Math.pow(1.8,l));
export const upSec=(t,l)=>Math.min(8*3600,Math.round(BLD[t].s*Math.pow(1.9,l)));
const mineRate=l=>l?Math.round(500*l*Math.pow(1.15,l-1)):0;
const today=()=>Math.floor((Date.now()+126e5)/DAY); /* روز به وقت تهران */

export const Game={
  /* ---------- پایه ---------- */
  lv(k,t){return k.b.reduce((a,b)=>b.t===t?Math.max(a,b.l):a,0)},
  sum(k,t){return k.b.reduce((a,b)=>b.t===t?a+b.l:a,0)},
  rate(k){return k.b.reduce((a,b)=>b.t==='mine'?a+mineRate(b.l):a,0)},
  goldCap(k){return Math.round(3000*Math.pow(1.6,Math.max(1,this.lv(k,'hq'))-1))},
  unitCap(k,u){const l=this.lv(k,UNIT[u].at);return l?(u==='s'?20+15*l:u==='m'?3+3*l:1+2*l):0},
  power(k){return k.b.reduce((a,b)=>a+b.l*10,0)+k.un.s+k.un.m*8+k.un.sh*15},
  newK(){
    const now=Date.now();
    return{gold:2000,t:now,nid:4,b:[{id:1,t:'hq',l:1,x:2,y:2,done:0},{id:2,t:'mine',l:1,x:0,y:2,done:0},{id:3,t:'barracks',l:1,x:4,y:2,done:0}],
      un:{s:10,m:2,sh:0},q:{},shield:now+SHIELD,cr:0,sp:0,flag:0,flags:[0],day:{},rep:[],hit:{},camp:{},titles:[],wins:0,unseen:0}},
  /* داده‌ی قدیمی «نبرد دریا» به طلا تبدیل می‌شود: کل طلای دریا + نصف قیمت خرید تجهیزات */
  convertNavy(u){
    const n=u.nav;if(!n)return;
    const k=u.k||(u.k=this.newK()),P={fish:100,cargo:700,tank:3500,s:120,c:400,b:900};
    let v=0;
    for(const x in n.boats||{})v+=P[x]*Math.max(0,n.boats[x]-(x==='fish'?1:0));
    for(const x in n.ms||{})v+=P[x]*n.ms[x];
    v+=500*(n.aa||0)+400*(n.wall||0);
    k.gold+=Math.floor((n.cash||0)+v/2);delete u.nav},
  K(u,now=Date.now()){
    if(!u.k){u.k=this.newK();this.save(u)}
    this.settle(u.k,now);return u.k},
  /* همه‌چیز از روی زمان حساب می‌شود؛ پس بعد از ری‌استارت هم دقیق است */
  settle(k,now){
    const accrue=t=>{if(t<=k.t)return;const cap=this.goldCap(k);if(k.gold<cap)k.gold=Math.min(cap,k.gold+this.rate(k)*(t-k.t)/HOUR);k.t=t};
    for(const b of k.b.filter(b=>b.done&&b.done<=now).sort((a,b)=>a.done-b.done)){accrue(b.done);b.l++;b.done=0}
    accrue(now);
    for(const u in k.q){const q=k.q[u];if(now<q.next)continue;
      const c=Math.min(q.n,Math.floor((now-q.next)/q.dur)+1);k.un[u]+=c;q.n-=c;q.next+=c*q.dur;if(!q.n)delete k.q[u]}
  },
  day(k){const d=today();if(k.day.d!==d)k.day={d,c2g:0,g2c:0,atk:0,train:0,upg:0,got:[]};return k.day},
  away(name,u){return this.marches.reduce((a,m)=>m.a===name?a+(m.st==='go'?m.f[u]:m.back[u]):a,0)},

  /* ---------- فصل ---------- */
  seasonCheck(){
    const now=Date.now();
    if(!this.season){this.season={n:1,end:now+SEASON_DAYS*DAY};this.touch('season')}
    if(now<this.season.end)return;
    const list=Object.values(this.users).filter(u=>u.k&&!u.banned&&u.k.sp>0).sort((a,b)=>b.k.sp-a.k.sp);
    list.slice(0,3).forEach((u,i)=>{u.coins+=[5000,3000,1000][i];u.k.titles.push('فصل '+this.season.n+' — مقام '+(i+1));this.save(u)});
    for(const u of Object.values(this.users))if(u.k){u.k.sp=0;u.k.hit={};u.k.shield=now+SHIELD;this.save(u)}
    this.season={n:this.season.n+1,end:now+SEASON_DAYS*DAY};this.touch('season')},

  /* ---------- نماها ---------- */
  kview(u){
    const k=this.K(u),now=Date.now(),d=this.day(k);
    return{gold:Math.floor(k.gold),cap:this.goldCap(k),rate:this.rate(k),b:k.b,un:k.un,
      ucap:{s:this.unitCap(k,'s'),m:this.unitCap(k,'m'),sh:this.unitCap(k,'sh')},
      away:{s:this.away(u.name,'s'),m:this.away(u.name,'m'),sh:this.away(u.name,'sh')},
      q:k.q,shield:Math.max(0,k.shield-now),cr:k.cr,sp:k.sp,flag:k.flag,flags:k.flags,titles:k.titles.slice(-3),wins:k.wins,unseen:k.unseen,
      day:d,rep:k.rep,power:this.power(k),clan:u.cl&&this.clans[u.cl]?this.clans[u.cl].name:null}},
  sendK(ws,u,cfg){
    this.seasonCheck();
    const o={t:'k',now:Date.now(),k:this.kview(u),season:{n:this.season.n,left:this.season.end-Date.now()}};
    if(cfg)o.cfg={BLD,UNIT,FLAGS,FLAG_PRICE,GRID,CAP_C2G,CAP_G2C,CLAN_COST,MAX_LV,BOAT,PER_SHIP};
    this.send(ws,o)},
  pushK(name){const u=this.users[name];if(u)for(const s of this.socks)if(s.u===u)this.sendK(s,u)},

  travel(a,b){return 40+hashN([a,b].sort().join('|')+this.season.n)%110},
  camps(u){
    const k=this.K(u),top=Math.max(1,this.lv(k,'hq'));
    return[0,1,2,3].map(i=>{const l=Math.max(1,Math.min(MAX_LV,top-1+i));return{i,l,
      s:Math.round(4+l*l*2.5+i*3),tw:Math.max(0,l-1),wall:Math.floor(l/2),gold:Math.round(250*Math.pow(l,1.5)),
      cd:Math.max(0,(k.camp[i]||0)-Date.now()),sec:30+i*15}})},
  canHit(u,v){
    const k=this.K(u),o=this.K(v),now=Date.now();
    if(v===u||v.banned)return'هدف معتبر نیست';
    if(u.cl&&u.cl===v.cl)return'به هم‌قبیله نمی‌شود حمله کرد';
    if(o.shield>now)return'هدف زیر سپر محافظ است';
    const revenge=k.rep.some(r=>r.d===u.name&&r.a===v.name&&now-r.ts<DAY);
    if(!revenge&&this.power(o)<this.power(k)*.4)return'این حریف خیلی ضعیف‌تر از توست';
    return null},
  sendMap(ws,u){
    this.seasonCheck();
    const k=this.K(u),P=this.power(k),now=Date.now();
    const l=Object.values(this.users).filter(v=>v!==u&&!v.banned&&v.k&&!(u.cl&&u.cl===v.cl))
      .map(v=>{const o=this.K(v),p=this.power(o);return{v,o,p,d:Math.abs(Math.log((p+1)/(P+1)))}})
      .filter(x=>x.p>=P*.4&&x.p<=P*2.5).sort((a,b)=>(a.o.shield>now)-(b.o.shield>now)||a.d-b.d).slice(0,8)
      .map(({v,o,p})=>({n:v.name,p,cr:o.cr,hq:this.lv(o,'hq'),flag:o.flag,clan:v.cl&&this.clans[v.cl]?this.clans[v.cl].name:'',sh:o.shield>now,on:!!this.wsOf(v.name),gold:Math.floor(o.gold*.3),sec:this.travel(u.name,v.name)}));
    const mv=this.marches.filter(m=>m.a===u.name).map(m=>({id:m.id,d:m.camp!=null?'اردوگاه':m.d,st:m.st,left:Math.max(0,m.at-now)}));
    const inc=this.marches.filter(m=>m.d===u.name&&m.st==='go').map(m=>({a:m.a,left:Math.max(0,m.at-now)}));
    this.send(ws,{t:'k_map',l,camps:this.camps(u),mv,inc,sec:this.season.n})},

  /* ---------- حمله ---------- */
  attack(ws,u,d){
    const er=m=>this.send(ws,{t:'toast',m}),k=this.K(u),now=Date.now();
    if(this.marches.filter(m=>m.a===u.name).length>=2)return er('حداکثر ۲ لشکرکشی هم‌زمان');
    const f={m:int(d.m,k.un.m),s:int(d.s,k.un.s),sh:int(d.sh,k.un.sh)};
    if(!f.m&&!f.s)return er('موشک یا سرباز انتخاب کن');
    if(f.s>BOAT+f.sh*PER_SHIP)return er('کشتی کافی برای بردن این تعداد سرباز نداری');
    let camp=null,target=null,sec;
    if(d.camp!==undefined&&d.camp!==null){
      const c=this.camps(u)[int(d.camp,3)];
      if(c.cd>0)return er('این اردوگاه تازه غارت شده');
      if(this.marches.some(m=>m.a===u.name&&m.camp===c.i))return er('همین الان در راه این اردوگاه هستی');
      camp=c.i;target=c;sec=c.sec;
    }else{
      const v=this.users[String(d.to||'').toLowerCase()];
      if(!v||!v.k)return er('هدف معتبر نیست');
      const why=this.canHit(u,v);if(why)return er(why);
      target=v.name;sec=this.travel(u.name,v.name);k.shield=0;
    }
    for(const x in f)k.un[x]-=f[x];
    this.day(k).atk++;
    const m={id:now.toString(36)+Math.floor(rnd()*1e6).toString(36),a:u.name,f,st:'go',at:now+sec*1000,sec};
    if(camp!==null){m.camp=camp;m.cl=target.l}else m.d=target;
    this.marches.push(m);this.save(u);this.touch('marches');
    if(m.d)this.sendU(m.d,{t:'toast',m:'🚨 '+u.name+' به سمت پایگاه تو لشکر کشید!'});
    er('لشکر حرکت کرد ('+sec+' ثانیه)')},

  battle(f,def){
    /* f: نیروی مهاجم · def: {s,tw,wall,hq} */
    let int_=0,hit=0;const pI=Math.min(.75,def.tw*.055);
    for(let i=0;i<f.m;i++)rnd()<pI?int_++:hit++;
    let sunk=0;const pS=Math.min(.4,def.tw*.02);
    for(let i=0;i<f.sh;i++)if(rnd()<pS)sunk++;
    const ships=f.sh-sunk,landed=Math.min(f.s,BOAT+ships*PER_SHIP),drowned=f.s-landed;
    const killedM=Math.min(def.s,hit*3),ds=def.s-killedM;
    const wall=def.wall*.06,effWall=Math.max(0,wall-hit*.06);
    const D=(ds*10+def.tw*14+def.hq*20)*(1+effWall);
    const A=landed?landed*11+ships*25:0;
    const win=A>0&&A*(.9+rnd()*.2)>D;
    const aLoss=!landed?0:win?Math.min(.75,D/A*.55):.85;
    const dLoss=!landed?0:win?.7:Math.min(.6,A/D*.5);
    const alive=Math.round(landed*(1-aLoss));
    const dest=Math.round(Math.min(100,hit*9*(1-Math.min(.5,effWall))+(win?55:landed?Math.min(20,A/D*20):0)));
    const stars=dest>=90&&win?3:win||dest>=60?2:dest>=25?1:0;
    return{int:int_,hit,sunk,landed,drowned,alive,win,dest,stars,
      dDead:killedM+Math.round(ds*dLoss),carry:alive*30+ships*150+hit*40}},

  resolve(m){
    const u=this.users[m.a];if(!u)return;
    const k=this.K(u,Math.max(m.at,u.k?u.k.t:0));
    m.back={m:0,s:m.f.s,sh:m.f.sh};m.loot=0;m.st='back';m.at+=m.sec*1000;
    const rep={id:m.id,ts:Date.now(),a:m.a,f:m.f};
    let r,o,v;
    if(m.camp!=null){
      const top=m.cl,c={s:Math.round(4+top*top*2.5+m.camp*3),tw:Math.max(0,top-1),wall:Math.floor(top/2),hq:top};
      r=this.battle(m.f,c);
      rep.d='اردوگاه سطح '+top.toLocaleString('fa-IR');rep.npc=1;
      rep.base=[['hq',top,2,2],['barracks',top,4,1],['wall',1,1,4],['wall',1,3,4],...(c.tw?[['tower',c.tw,1,1],['tower',c.tw,4,4]]:[])];
      if(r.stars){m.loot=Math.min(r.carry,Math.round(250*Math.pow(top,1.5)*r.dest/100));k.camp[m.camp]=Date.now()+12e5;k.wins++}
    }else{
      v=this.users[m.d];
      const x=v&&!v.banned&&v.k&&this.K(v,Math.max(m.at-m.sec*1000,v.k.t));
      if(!x||x.shield>Date.now()||(u.cl&&u.cl===v.cl)){
        m.back={m:m.f.m,s:m.f.s,sh:m.f.sh};this.sendU(u.name,{t:'toast',m:'حمله ممکن نشد؛ لشکر کامل برمی‌گردد'});return}
      o=x;
      r=this.battle(m.f,{s:o.un.s,tw:this.sum(o,'tower'),wall:this.sum(o,'wall'),hq:this.lv(o,'hq')});
      rep.d=v.name;rep.base=o.b.filter(b=>b.l>0).map(b=>[b.t,b.l,b.x,b.y]);rep.flag=o.flag;
      o.un.s=Math.max(0,o.un.s-r.dDead);
      /* کاهش غنیمت برای حمله‌ی تکراری به یک هدف در ۲۴ ساعت */
      const now=Date.now(),H=(k.hit[v.name]||[]).filter(t=>now-t<DAY),rf=[1,.5,.25,.1][Math.min(3,H.length)];
      H.push(now);k.hit[v.name]=H.slice(-4);
      if(r.stars)m.loot=Math.floor(Math.min(o.gold*.3*r.dest/100,r.carry,600*this.lv(k,'hq')+600)*rf);
      o.gold-=m.loot;
      const diff=Math.max(-10,Math.min(10,Math.round((o.cr-k.cr)/20)));
      let cr=r.stars?Math.max(3,8+r.stars*4+diff):-Math.max(2,6-diff);
      /* جلوگیری از تاج‌سازی با حساب‌های خالی */
      if(cr>0)cr=Math.min(o.cr+5,Math.max(1,Math.round(cr*rf)));
      const lose=Math.min(o.cr,Math.max(0,cr)),gain=Math.max(cr,-k.cr);
      rep.cr=gain;k.cr+=gain;k.sp=Math.max(0,k.sp+gain);
      if(r.stars){o.cr-=lose;o.sp=Math.max(0,o.sp-lose);rep.dcr=-lose;k.wins++;o.shield=now+SHIELD}
      else{const g=Math.min(4,Math.max(0,-gain));rep.dcr=g;o.cr+=g;o.sp+=g}
    }
    m.back={m:0,s:r.alive,sh:m.f.sh-r.sunk};
    Object.assign(rep,{int:r.int,hit:r.hit,sunk:r.sunk,landed:r.landed,alive:r.alive,drowned:r.drowned,win:r.win,dest:r.dest,stars:r.stars,dDead:r.dDead,loot:m.loot});
    k.rep.unshift(rep);k.rep=k.rep.slice(0,8);this.save(u);
    this.sendU(u.name,{t:'k_report',r:rep});
    if(o){o.rep.unshift(rep);o.rep=o.rep.slice(0,8);o.unseen++;this.save(v);
      this.sendU(v.name,{t:'toast',m:r.stars?'💥 '+u.name+' به پایگاهت زد! '+m.loot+' طلا برد. سپر ۲۴ساعته فعال شد':'🛡️ دفاع موفق در برابر '+u.name});
      this.pushK(v.name)}
  },
  warTick(){
    if(!this.marches.length)return;
    const now=Date.now(),due=this.marches.filter(m=>m.at<=now).sort((a,b)=>a.at-b.at);
    if(!due.length)return;
    for(const m of due){
      try{
        if(m.st==='go'){this.resolve(m);if(m.st!=='back')this.marches.splice(this.marches.indexOf(m),1)}
        if(m.st==='back'&&m.at<=now){
          const u=this.users[m.a];
          if(u){const k=this.K(u);for(const x in m.back)k.un[x]+=m.back[x];k.gold+=m.loot;this.save(u);
            this.sendU(u.name,{t:'toast',m:'لشکر برگشت'+(m.loot?' با '+m.loot+' طلا':'')});this.pushK(u.name)}
          this.marches.splice(this.marches.indexOf(m),1)}
      }catch(e){console.error('march',e&&e.stack);this.marches.splice(this.marches.indexOf(m),1)}
    }
    this.touch('marches')},

  /* ---------- قبیله ---------- */
  clanList(){return Object.values(this.clans).map(c=>({id:c.id,name:c.name,n:c.members.length,cr:c.members.reduce((a,n)=>a+((this.users[n]||{}).k||{cr:0}).cr,0)})).sort((a,b)=>b.cr-a.cr).slice(0,30)},
  sendClan(ws,u){
    const c=u.cl&&this.clans[u.cl];
    this.send(ws,{t:'clan',mine:c?{id:c.id,name:c.name,owner:c.owner,chat:c.chat,
      members:c.members.map(n=>({n,cr:((this.users[n]||{}).k||{cr:0}).cr,on:!!this.wsOf(n)})).sort((a,b)=>b.cr-a.cr)}:null,list:c?[]:this.clanList()})},
  clanPush(c){for(const s of this.socks)if(s.u&&s.u.cl===c.id)this.sendClan(s,s.u)},
  clanSave(c){this.dirtyClan.add(c.id);this.later()},
  clanRemove(c,name){
    c.members=c.members.filter(n=>n!==name);const x=this.users[name];if(x){delete x.cl;this.save(x)}
    if(!c.members.length){delete this.clans[c.id];this.dirtyClan.delete(c.id);this.ctx.storage.delete('clan:'+c.id);return}
    if(c.owner===name)c.owner=c.members[0];
    this.clanSave(c);this.clanPush(c)},

  rank(ws){
    const l=Object.values(this.users).filter(u=>u.k&&!u.banned).sort((a,b)=>b.k.cr-a.k.cr||b.k.sp-a.k.sp).slice(0,20)
      .map(u=>({n:u.name,cr:u.k.cr,sp:u.k.sp,clan:u.cl&&this.clans[u.cl]?this.clans[u.cl].name:'',t:u.k.titles.length}));
    this.send(ws,{t:'k_rank',l,clans:this.clanList().slice(0,10)})},

  /* ---------- پیام‌ها ---------- */
  game(ws,u,d){
    const er=m=>this.send(ws,{t:'toast',m}),k=this.K(u),now=Date.now();
    const done=()=>{this.save(u);this.sendK(ws,u);this.me(u)};
    const cell=(x,y)=>x>=0&&x<GRID&&y>=0&&y<GRID&&!k.b.some(b=>b.x===x&&b.y===y);
    const busy=()=>k.b.filter(b=>b.done).length>=2;
    switch(d.t){
      case'k_get':if(d.seen&&k.unseen){k.unseen=0;this.save(u)}this.sendK(ws,u,!!d.cfg);break;
      case'k_map':this.sendMap(ws,u);break;
      case'k_build':{const t=String(d.type),x=Math.floor(+d.x),y=Math.floor(+d.y);
        if(!Object.hasOwn(BLD,t))break;const B=BLD[t],c=upCost(t,0);
        if(this.lv(k,'hq')<B.hq)return er('اول ستاد را به سطح '+B.hq+' برسان');
        if(k.b.filter(b=>b.t===t).length>=B.n)return er('بیشتر از این نمی‌شود ساخت');
        if(!cell(x,y))return er('این خانه پر است');
        if(busy())return er('هر دو کارگر مشغول‌اند');
        if(k.gold<c)return er('طلا کافی نیست');
        k.gold-=c;k.b.push({id:k.nid++,t,l:0,x,y,done:now+upSec(t,0)*1000});this.day(k).upg++;done()}break;
      case'k_up':{const b=k.b.find(b=>b.id===d.id);if(!b||b.done)break;const c=upCost(b.t,b.l);
        if(b.l>=MAX_LV)return er('به آخرین سطح رسیده');
        if(b.t!=='hq'&&b.l>=this.lv(k,'hq'))return er('اول ستاد را ارتقا بده');
        if(busy())return er('هر دو کارگر مشغول‌اند');
        if(k.gold<c)return er('طلا کافی نیست');
        k.gold-=c;b.done=now+upSec(b.t,b.l)*1000;this.day(k).upg++;done()}break;
      case'k_move':{const b=k.b.find(b=>b.id===d.id),x=Math.floor(+d.x),y=Math.floor(+d.y);
        if(b&&cell(x,y)){b.x=x;b.y=y;done()}}break;
      case'k_speed':{
        let ms=0,b,q;
        if(d.unit){q=Object.hasOwn(UNIT,d.unit)&&k.q[d.unit];if(q)ms=q.next-now+(q.n-1)*q.dur}
        else{b=k.b.find(b=>b.id===d.id);if(b&&b.done)ms=b.done-now}
        if(ms<=0)break;
        const price=Math.max(1,Math.ceil(ms/3e4));
        /* اگر قیمت از چیزی که کاربر تأیید کرده بیشتر شده باشد، انجام نمی‌شود */
        if(price>Math.floor(+d.max||0))return er('قیمت عوض شد؛ دوباره بزن');
        if(u.coins<price)return er('سکه کافی نیست');
        u.coins-=price;
        if(q){k.un[d.unit]+=q.n;delete k.q[d.unit]}else{b.done=now;this.settle(k,now)}
        done()}break;
      case'k_train':{const t=String(d.u),n=int(d.n,200);if(!Object.hasOwn(UNIT,t)||!n)break;
        const U=UNIT[t],l=this.lv(k,U.at),q=k.q[t];
        if(!l)return er('اول ساختمان مربوط را بساز');
        if(k.un[t]+(q?q.n:0)+this.away(u.name,t)+n>this.unitCap(k,t))return er('انبار پر است');
        if(k.gold<U.c*n)return er('طلا کافی نیست');
        k.gold-=U.c*n;const dur=Math.round(U.s*1000/(1+.15*(l-1)));
        if(q)q.n+=n;else k.q[t]={n,dur,next:now+dur};
        this.day(k).train+=n;done()}break;
      case'k_conv':{const a=int(d.a,1e6),D=this.day(k);if(a<10)return er('حداقل ۱۰');
        if(d.dir==='c2g'){
          if(D.c2g+a>CAP_C2G)return er('سقف تبدیل امروز: '+(CAP_C2G-D.c2g)+' سکه');
          if(u.coins<a)return er('سکه کافی نیست');
          u.coins-=a;D.c2g+=a;k.gold+=Math.floor(a*.8);
        }else{
          if(D.g2c+a>CAP_G2C)return er('سقف تبدیل امروز: '+(CAP_G2C-D.g2c)+' طلا');
          if(k.gold<a)return er('طلا کافی نیست');
          k.gold-=a;D.g2c+=a;u.coins+=Math.floor(a*.6);
        }done()}break;
      case'k_quest':{const i=Math.floor(+d.i),D=this.day(k),Q=[[D.atk>=2,300],[D.train>=10,200],[D.upg>=1,300]][i];
        if(Q&&Q[0]&&!D.got.includes(i)){D.got.push(i);k.gold+=Q[1];er('🎁 '+Q[1]+' طلا گرفتی');done()}}break;
      case'k_flag':{const i=Math.floor(+d.i);if(!(i>=0&&i<FLAGS.length))break;
        if(!k.flags.includes(i)){if(u.coins<FLAG_PRICE)return er('سکه کافی نیست');u.coins-=FLAG_PRICE;k.flags.push(i)}
        k.flag=i;done()}break;
      case'k_atk':this.attack(ws,u,d);this.sendK(ws,u);this.sendMap(ws,u);break;
      case'k_rank':this.rank(ws);break;

      case'cl_get':this.sendClan(ws,u);break;
      case'cl_new':{const name=this.clean(d.name).slice(0,20);
        if(u.cl)break;
        if(!/^[\p{L}\p{N} _\u200c-]{3,20}$/u.test(name))return er('نام قبیله ۳ تا ۲۰ حرف یا عدد باشد');
        if(Object.values(this.clans).some(c=>c.name.toLowerCase()===name.toLowerCase()))return er('این نام گرفته شده');
        if(k.gold<CLAN_COST)return er('ساخت قبیله '+CLAN_COST+' طلا می‌خواهد');
        k.gold-=CLAN_COST;const c={id:'c'+now.toString(36),name,owner:u.name,members:[u.name],chat:[]};
        this.clans[c.id]=c;u.cl=c.id;this.clanSave(c);done();this.sendClan(ws,u)}break;
      case'cl_join':{const c=this.clans[String(d.id)];if(u.cl||!c)break;
        if(c.members.length>=CLAN_MAX)return er('قبیله پر است');
        c.members.push(u.name);u.cl=c.id;this.save(u);this.clanSave(c);this.clanPush(c);this.sendK(ws,u)}break;
      case'cl_leave':{const c=u.cl&&this.clans[u.cl];if(!c)break;this.clanRemove(c,u.name);this.sendClan(ws,u);this.sendK(ws,u)}break;
      case'cl_kick':{const c=u.cl&&this.clans[u.cl],n=String(d.n);
        if(!c||c.owner!==u.name||n===u.name||!c.members.includes(n))break;
        this.clanRemove(c,n);for(const s of this.socks)if(s.u&&s.u.name===n)this.sendClan(s,s.u)}break;
      case'cl_chat':{const c=u.cl&&this.clans[u.cl],m=this.clean(d.m);if(!c||!m||!this.rl(ws))break;
        c.chat.push({f:u.name,m,ts:now});if(c.chat.length>40)c.chat.shift();this.clanSave(c);this.clanPush(c)}break;
    }
  }
};
