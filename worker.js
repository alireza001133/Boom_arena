const VM=[1,1.2,1.5,2],VP=[0,2000,8000,25000];
const PACKS=[{c:1000,p:19000},{c:5500,p:99000},{c:12000,p:199000},{c:30000,p:449000}];
/* نبرد دریا: قایق‌ها / موشک‌ها / پدافند */
const BT={fish:{c:100,r:.05,m:30},cargo:{c:700,r:.4,m:20},tank:{c:3500,r:2,m:10}};
const MS={s:{c:120,d:100,i:1},c:{c:400,d:300,i:1},b:{c:900,d:700,i:.55}};
const DF={aa:{c:500,m:12},wall:{c:400,m:10}};
const STAKES=[0,50,100,500,1000,5000];
const WL=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
const rnd=()=>(crypto.getRandomValues(new Uint32Array(1))[0]+1)/4294967297;
const rint=(a,b)=>a+Math.floor(rnd()*(b-a));
const hex=b=>[...b].map(x=>x.toString(16).padStart(2,'0')).join('');
const rbytes=n=>hex(crypto.getRandomValues(new Uint8Array(n)));
async function hash(p,salt){
  const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(p),'PBKDF2',false,['deriveBits']);
  const b=await crypto.subtle.deriveBits({name:'PBKDF2',salt:new TextEncoder().encode(salt),iterations:100000,hash:'SHA-256'},k,256);
  return hex(new Uint8Array(b));
}
const mm=(n,k)=>{let x=0.96;for(let i=0;i<n;i++)x*=(25-i)/(25-k-i);return +x.toFixed(2)};
const genCp=()=>Math.min(200,Math.max(1,Math.floor(96/(1-rnd()))/100));
const c4win=(b,i,p)=>{const r=Math.floor(i/7),c=i%7;
  for(const [dr,dc] of [[0,1],[1,0],[1,1],[1,-1]]){
    const L=[i];
    for(const s of [1,-1]){let y=r+dr*s,x=c+dc*s;while(y>=0&&y<6&&x>=0&&x<7&&b[y*7+x]===p){L.push(y*7+x);y+=dr*s;x+=dc*s}}
    if(L.length>=4)return L.slice(0,4)}
  return null};

export default {
  async fetch(req,env){
    if(req.headers.get('Upgrade')==='websocket')return env.ARENA.get(env.ARENA.idFromName('main')).fetch(req);
    return env.ASSETS.fetch(req);
  }
};

export class Arena{
  constructor(ctx,env){
    this.ctx=ctx;this.env=env;this.ADMIN=(env.ADMIN_USER||'admin').toLowerCase();
    this.users={};this.orders=[];this.notice='';this.socks=new Set();this.dirty=new Set();this.timer=null;this.tk=0;
    this.chat=[];this.dms={};this.dirtyDm=new Set();
    this.rooms={};this.inroom={};this.lobbyDirty=false;
    this.feed=[];this.fid=0;this.tre=null;this.nextTre=Date.now()+20000;
    this.C={ph:'wait',end:Date.now()+6000,cp:1,t0:0,m:1,bets:{},hist:[]};
    this.R={ph:'bet',end:Date.now()+12000,t0:0,w:0,times:[],bets:{},hist:[]};
    ctx.blockConcurrencyWhile(async()=>{
      const all=await ctx.storage.list({prefix:'u:'});
      for(const [k,v] of all)this.users[k.slice(2)]=v;
      this.orders=(await ctx.storage.get('orders'))||[];
      this.notice=(await ctx.storage.get('notice'))||'';
      this.chat=(await ctx.storage.get('chat'))||[];
    });
  }
  save(u){if(u)this.dirty.add(u.name);else this.dirtyMeta=true}
  async flush(){
    const o={};
    for(const n of this.dirty)o['u:'+n]=this.users[n];
    this.dirty.clear();
    for(const k of this.dirtyDm)o['dm:'+k]=this.dms[k];
    this.dirtyDm.clear();
    if(this.dirtyMeta){o.orders=this.orders;o.notice=this.notice;o.chat=this.chat;this.dirtyMeta=false}
    if(Object.keys(o).length)await this.ctx.storage.put(o);
  }
  send(ws,o){try{ws.send(JSON.stringify(o))}catch(e){}}
  bc(o){const s=JSON.stringify(o);for(const w of this.socks){try{w.send(s)}catch(e){}}}
  sendU(n,o){const s=JSON.stringify(o);for(const w of this.socks)if(w.u&&w.u.name===n){try{w.send(s)}catch(e){}}}
  wsOf(n){for(const w of this.socks)if(w.u&&w.u.name===n)return w}
  pub(u){return{name:u.name,coins:Math.floor(u.coins),vip:u.vip,mine:u.mine,daily:u.daily,wheel:u.wheel,admin:u.name===this.ADMIN}}
  me(u){const w=this.wsOf(u.name);w&&this.send(w,{t:'me',me:this.pub(u)})}
  mview(u){return u.g?{t:'mines',st:'play',open:u.g.open,mult:mm(u.g.open.length,u.g.k),amt:u.g.amt,k:u.g.k}:{t:'mines',st:'idle'}}

  async fetch(req){
    const pair=new WebSocketPair(),[c,s]=Object.values(pair);
    s.accept();s.n=0;s.tp=0;this.socks.add(s);this.start();
    this.send(s,{t:'notice',m:this.notice});
    s.addEventListener('message',async e=>{
      let d;try{d=JSON.parse(e.data)}catch(x){return}
      if(!d||typeof d!=='object'||++s.n>40)return;
      try{await this.handle(s,d);if(d.t&&String(d.t).startsWith('a_')&&d.t!=='a_users')this.send(s,{t:'refresh'})}catch(x){this.send(s,{t:'err',m:'خطای سرور. دوباره تلاش کن'})}
    });
    const bye=()=>{
      this.socks.delete(s);
      const n=s.u&&s.u.name;
      if(n&&!this.wsOf(n)){const r=this.rooms[this.inroom[n]];if(r&&r.st==='wait')this.cancelRoom(r)}
      if(!this.socks.size)this.stop()};
    s.addEventListener('close',bye);s.addEventListener('error',bye);
    return new Response(null,{status:101,webSocket:c});
  }
  start(){if(this.timer)return;this.timer=setInterval(()=>this.tick(),100)}
  async stop(){clearInterval(this.timer);this.timer=null;await this.flush()}

  cashC(n,x){const b=this.C.bets[n];if(!b||b.cash)return;b.cash=+x.toFixed(2);const u=this.users[n];u.coins+=Math.floor(b.amt*b.cash);this.save(u);this.me(u)}
  tick(){
    const now=Date.now(),C=this.C,R=this.R;this.tk++;
    if(C.ph==='wait'&&now>=C.end){C.ph='run';C.t0=now;C.cp=genCp();C.m=1}
    if(C.ph==='run'){
      C.m=Math.exp(0.09*(now-C.t0)/1000);
      for(const [n,b] of Object.entries(C.bets))if(!b.cash&&b.auto&&b.auto<C.cp&&C.m>=b.auto)this.cashC(n,b.auto);
      if(C.m>=C.cp){C.m=C.cp;C.ph='crash';C.end=now+3500;C.hist.unshift(C.cp);C.hist=C.hist.slice(0,15)}
    }else if(C.ph==='crash'&&now>=C.end){C.ph='wait';C.end=now+6000;C.bets={};C.m=1}
    this.bc({t:'crash',ph:C.ph,m:+C.m.toFixed(2),left:Math.max(0,C.end-now),hist:C.hist,bets:Object.entries(C.bets).map(([n,b])=>({n,a:b.amt,c:b.cash}))});
    if(this.tk%3===0){
      if(R.ph==='bet'&&now>=R.end){R.ph='race';R.t0=now;R.w=rint(0,4);R.times=[0,1,2,3].map(i=>i===R.w?6+rnd()*1.5:7.6+rnd()*1.6);R.end=now+9800}
      else if(R.ph==='race'&&now>=R.end){R.ph='result';R.end=now+4500;R.hist.unshift(R.w);R.hist=R.hist.slice(0,10);
        for(const [n,b] of Object.entries(R.bets))if(b.c===R.w){const u=this.users[n];u.coins+=Math.floor(b.a*3.7);this.save(u);this.me(u)}}
      else if(R.ph==='result'&&now>=R.end){R.ph='bet';R.end=now+12000;R.bets={}}
      this.bc({t:'race',ph:R.ph,left:Math.max(0,R.end-now),el:now-R.t0,times:R.ph==='bet'?[]:R.times,w:R.ph==='result'?R.w:-1,hist:R.hist,bets:Object.entries(R.bets).map(([n,b])=>({n,a:b.a,c:b.c}))});
    }
    if(this.tk%5===0)this.roomTick(now);
    if(this.lobbyDirty){this.lobbyDirty=false;this.bc({t:'lobby',l:this.lobby()})}
    if(this.tk%10===0){
      for(const w of this.socks){w.n=0;w.tp=0}
      if(!this.tre&&now>this.nextTre){this.tre={x:rint(80,920),y:rint(80,520),amt:rint(100,500),end:now+60000};this.nextTre=now+150000}
      else if(this.tre&&now>this.tre.end)this.tre=null;
    }
    if(this.tk%300===0)this.flush();
  }

  /* ---------- چت ---------- */
  clean(m){return String(m||'').replace(/\s+/g,' ').trim().slice(0,300)}
  rl(ws){const n=Date.now();if(n-(ws.lc||0)<700){this.send(ws,{t:'toast',m:'آهسته‌تر پیام بده'});return false}ws.lc=n;return true}
  dk(a,b){return [a,b].sort().join('|')}
  async dm(k){if(!this.dms[k])this.dms[k]=(await this.ctx.storage.get('dm:'+k))||[];return this.dms[k]}
  inbox(u){return Object.entries(u.inbox||{}).map(([n,e])=>({n,last:e.last,ts:e.ts,unread:e.unread||0,on:!!this.wsOf(n)})).sort((a,b)=>b.ts-a.ts).slice(0,100)}

  /* ---------- بازی دونفره ---------- */
  roomView(r){return{id:r.id,g:r.g,stake:r.stake,p:r.p,st:r.st,board:r.board,turn:r.turn,res:r.res,line:r.line,left:r.st==='play'?Math.max(0,r.dl-Date.now()):0,sc:r.sc,ch:[r.pick[0]!==null,r.pick[1]!==null],last:r.last,rd:r.rd,pay:Math.floor(r.stake*1.9)}}
  pushRoom(r){for(const n of r.p)if(n)this.sendU(n,{t:'room',r:this.roomView(r)})}
  lobby(){return Object.values(this.rooms).filter(r=>r.st==='wait').map(r=>({id:r.id,g:r.g,stake:r.stake,n:r.p[0]}))}
  cancelRoom(r){const u=this.users[r.p[0]];if(u){u.coins+=r.stake;this.save(u);this.me(u)}delete this.inroom[r.p[0]];delete this.rooms[r.id];this.sendU(r.p[0],{t:'room',r:null});this.lobbyDirty=true}
  finish(r,res,line){
    r.st='done';r.res=res;r.line=line||[];for(const n of r.p)delete this.inroom[n];
    const pay=Math.floor(r.stake*1.9);
    r.p.forEach((n,i)=>{const x=this.users[n];if(!x)return;if(res==='d')x.coins+=r.stake;else if(res===i)x.coins+=pay;this.save(x);this.me(x)});
    this.pushRoom(r);delete this.rooms[r.id];this.lobbyDirty=true}
  move(r,me,i){
    const now=Date.now();
    if(r.g==='xo'){
      if(r.turn!==me||!(i>=0&&i<9)||r.board[i]!==null)return;
      r.board[i]=me;
      const L=WL.find(l=>l.every(x=>r.board[x]===me));
      if(L)return this.finish(r,me,L);
      if(r.board.every(x=>x!==null))return this.finish(r,'d');
      r.turn^=1;r.dl=now+30000;
    }else if(r.g==='c4'){
      if(r.turn!==me||!(i>=0&&i<7))return;
      let k=-1;for(let y=5;y>=0;y--)if(r.board[y*7+i]===null){k=y*7+i;break}
      if(k<0)return;
      r.board[k]=me;
      const L=c4win(r.board,k,me);
      if(L)return this.finish(r,me,L);
      if(r.board.every(x=>x!==null))return this.finish(r,'d');
      r.turn^=1;r.dl=now+30000;
    }else{
      if(!(i>=0&&i<3)||r.pick[me]!==null)return;
      r.pick[me]=i;
      if(r.pick[0]!==null&&r.pick[1]!==null){
        const [a,b]=r.pick;r.last=[a,b];r.rd++;
        if(a!==b){(a-b+3)%3===1?r.sc[0]++:r.sc[1]++}
        r.pick=[null,null];r.dl=now+20000;
        if(r.sc[0]>=2)return this.finish(r,0);
        if(r.sc[1]>=2)return this.finish(r,1);
        if(r.rd>=5)return this.finish(r,r.sc[0]>r.sc[1]?0:r.sc[1]>r.sc[0]?1:'d');
      }
    }
    this.pushRoom(r)}
  roomTick(now){
    for(const r of Object.values(this.rooms)){
      if(r.st==='wait'&&now>r.ex)this.cancelRoom(r);
      else if(r.st==='play'&&now>r.dl){
        if(r.g==='rps'){const [a,b]=r.pick;this.finish(r,a===null&&b===null?'d':a===null?1:0)}
        else this.finish(r,r.turn^1)}}}

  /* ---------- نبرد دریا ---------- */
  inc(n){return n.boats.fish*BT.fish.r+n.boats.cargo*BT.cargo.r+n.boats.tank*BT.tank.r}
  mx(n){return 1000+n.wall*500}
  vh(n){return Math.min(this.mx(n),n.hp+this.mx(n)*0.02*(Date.now()-n.t)/60000)}
  cap(n){return 4+2*(n.boats.fish+n.boats.cargo+n.boats.tank)}
  nv(u){
    if(!u.nav){
      let x,y,t=0;const P=Object.values(this.users).filter(z=>z.nav);
      do{x=rint(70,930);y=rint(70,530);t++}while(t<40&&P.some(z=>Math.hypot(z.nav.x-x,z.nav.y-y)<80));
      u.nav={x,y,cash:300,boats:{fish:1,cargo:0,tank:0},ms:{s:0,c:0,b:0},aa:0,wall:0,hp:1000,t:Date.now(),sh:Date.now()+9e5,score:0,kills:0,la:0};this.save(u)}
    const n=u.nav,now=Date.now();
    n.hp=this.vh(n);
    n.cash+=Math.min((now-n.t)/1000,3600)*this.inc(n);n.t=now;
    return n}
  nview(n){const now=Date.now();return{x:n.x,y:n.y,cash:Math.floor(n.cash),boats:n.boats,ms:n.ms,aa:n.aa,wall:n.wall,hp:Math.floor(n.hp),mx:this.mx(n),sh:Math.max(0,n.sh-now),score:n.score,kills:n.kills,inc:+this.inc(n).toFixed(2),cap:this.cap(n)}}
  navMap(ws,u,cfg){
    const n=this.nv(u),now=Date.now();
    const pl=Object.values(this.users).filter(x=>x.nav&&!x.banned).slice(0,200).map(x=>({n:x.name,x:x.nav.x,y:x.nav.y,hp:Math.floor(this.vh(x.nav)),mx:this.mx(x.nav),sh:x.nav.sh>now,sc:x.nav.score,on:!!this.wsOf(x.name)}));
    const o={t:'n_map',me:this.nview(n),pl,tre:this.tre&&{x:this.tre.x,y:this.tre.y,amt:this.tre.amt,left:this.tre.end-now},feed:this.feed.slice(-12)};
    if(cfg)o.cfg={BT,MS,DF};
    this.send(ws,o)}
  atk(ws,u,d){
    const er=m=>this.send(ws,{t:'toast',m}),n=this.nv(u),now=Date.now();
    const v=this.users[String(d.to||'').toLowerCase()];
    if(!v||v===u||v.banned||!v.nav)return er('هدف معتبر نیست');
    const m=this.nv(v);
    if(m.sh>now)return er('هدف زیر سپر محافظ است');
    if(now-n.la<4000)return er('موشک‌ها در حال آماده‌سازی‌اند');
    const F=d.f&&typeof d.f==='object'?d.f:{},f={};let tot=0;
    for(const k of ['s','c','b']){const q=Math.max(0,Math.min(Math.floor(+F[k])||0,n.ms[k]));f[k]=q;tot+=q}
    if(!tot)return er('موشکی انتخاب نشده');
    n.la=now;n.sh=0;
    let hit=0,int=0,dmg=0;
    for(const k of ['s','c','b'])for(let i=0;i<f[k];i++){n.ms[k]--;if(rnd()<Math.min(.8,m.aa*.07*MS[k].i))int++;else{hit++;dmg+=MS[k].d}}
    m.hp-=dmg;
    let loot=Math.min(Math.floor(m.cash*.2),Math.floor(dmg*1.2)),des=0;
    m.cash-=loot;n.cash+=loot;
    if(m.hp<=0){
      des=1;const l2=Math.floor(m.cash*.25);m.cash-=l2;n.cash+=l2+300;loot+=l2+300;
      for(const b in m.boats)m.boats[b]=Math.floor(m.boats[b]*.7);
      if(m.boats.fish<1)m.boats.fish=1;
      for(const k in m.ms)m.ms[k]=Math.floor(m.ms[k]/2);
      m.hp=this.mx(m);m.sh=now+18e5;n.kills++;n.score+=10}
    n.score+=hit;m.score+=int;
    this.save(u);this.save(v);
    this.feed.push({id:++this.fid,ts:now,a:u.name,b:v.name,h:hit,i:int,d:des,dm:dmg});if(this.feed.length>25)this.feed.shift();
    this.sendU(u.name,{t:'n_res',to:v.name,hit,int,dmg,loot,des,hp:Math.max(0,Math.floor(m.hp)),mx:this.mx(m)});
    this.sendU(v.name,{t:'toast',m:'⚠️ '+u.name+' به پایگاه تو حمله کرد: '+hit+' برخورد، '+int+' رهگیری'+(des?' — پایگاه نابود شد!':'')})}

  async doAuth(ws,d){
    const err=m=>this.send(ws,{t:'err',m});let u;
    if(d.t==='auth'){u=Object.values(this.users).find(x=>x.token&&x.token===d.token);if(!u)return this.send(ws,{t:'logout'})}
    else{
      const n=String(d.u||'').trim().toLowerCase(),p=String(d.p||'');
      if(!/^[a-z0-9_]{3,16}$/.test(n))return err('نام کاربری باید ۳ تا ۱۶ حرف انگلیسی، عدد یا _ باشد');
      if(p.length<6)return err('رمز حداقل ۶ کاراکتر باشد');
      if(d.t==='reg'){
        if(this.users[n])return err('این نام قبلاً گرفته شده');
        const salt=rbytes(8),h=await hash(p,salt);
        if(this.users[n])return err('این نام قبلاً گرفته شده');
        u=this.users[n]={name:n,salt,hash:h,coins:1000,vip:0,mine:1,lastCollect:Date.now(),daily:0,wheel:0,banned:false,created:Date.now()};
      }else{u=this.users[n];if(!u||(await hash(p,u.salt))!==u.hash)return err('نام کاربری یا رمز اشتباه است')}
      u.token=u.token||rbytes(16);
    }
    ws.u=u;this.save(u);
    this.send(ws,{t:'auth',token:u.token,me:this.pub(u),card:this.env.CARD_INFO||'',packs:PACKS,vp:VP,adm:this.ADMIN});
    this.send(ws,this.mview(u));
    this.send(ws,{t:'cg_all',l:this.chat});
    this.send(ws,{t:'dm_list',l:this.inbox(u)});
    this.send(ws,{t:'lobby',l:this.lobby()});
    const r=this.rooms[this.inroom[u.name]];if(r)this.send(ws,{t:'room',r:this.roomView(r)});
  }

  async handle(ws,d){
    const T=d.t,C=this.C,R=this.R;
    if(T==='reg'||T==='login'||T==='auth')return this.doAuth(ws,d);
    const u=ws.u;if(!u)return;
    if(u.banned)return this.send(ws,{t:'err',m:'حساب تو مسدود شده است'});
    const amt=Math.floor(+d.a),ok=()=>amt>=10&&amt<=100000&&amt<=u.coins;
    const collect=()=>{const el=Math.min((Date.now()-u.lastCollect)/1000,3600);u.coins+=el*u.mine*VM[u.vip];u.lastCollect=Date.now()};
    const done=()=>{this.save(u);this.me(u)};
    const er=m=>this.send(ws,{t:'toast',m});
    switch(T){
      case'cbet':if(C.ph==='wait'&&!C.bets[u.name]&&ok()){u.coins-=amt;C.bets[u.name]={amt,auto:+d.auto>=1.1?+d.auto:0,cash:0};done()}break;
      case'ccash':{const b=C.bets[u.name];if(C.ph==='run'&&b&&!b.cash)this.cashC(u.name,C.m)}break;
      case'rbet':{const c=Math.floor(+d.c);if(R.ph==='bet'&&!R.bets[u.name]&&c>=0&&c<4&&ok()){u.coins-=amt;R.bets[u.name]={a:amt,c};done()}}break;
      case'mstart':{const k=Math.floor(+d.k);if(!u.g&&ok()&&k>=1&&k<=10){u.coins-=amt;const all=[...Array(25).keys()];for(let i=24;i>0;i--){const j=rint(0,i+1);[all[i],all[j]]=[all[j],all[i]]}u.g={mi:all.slice(0,k),open:[],amt,k};done();this.send(ws,this.mview(u))}}break;
      case'mopen':{const g=u.g,i=Math.floor(+d.i);if(!g||!(i>=0&&i<25)||g.open.includes(i))break;
        if(g.mi.includes(i)){this.send(ws,{t:'mines',st:'over',win:false,mines:g.mi,open:g.open,pay:0});u.g=null;this.save(u)}
        else{g.open.push(i);if(g.open.length===25-g.k){const p=Math.floor(g.amt*mm(g.open.length,g.k));u.coins+=p;this.send(ws,{t:'mines',st:'over',win:true,mines:g.mi,open:g.open,pay:p});u.g=null;done()}else{this.save(u);this.send(ws,this.mview(u))}}}break;
      case'mcash':{const g=u.g;if(g&&g.open.length){const p=Math.floor(g.amt*mm(g.open.length,g.k));u.coins+=p;this.send(ws,{t:'mines',st:'over',win:true,mines:g.mi,open:g.open,pay:p});u.g=null;done()}}break;
      case'tap':{const n=Math.min(Math.max(Math.floor(+d.n)||0,0),12-ws.tp);ws.tp+=n;if(n){u.coins+=n*VM[u.vip];done()}}break;
      case'collect':collect();done();break;
      case'upg':{collect();const c=Math.round(80*Math.pow(u.mine,1.7));if(u.coins>=c){u.coins-=c;u.mine++}done()}break;
      case'daily':if(Date.now()-u.daily>=864e5){u.daily=Date.now();u.coins+=300*VM[u.vip];done()}break;
      case'wheel':if(Date.now()-u.wheel>=6e4){u.wheel=Date.now();const p=[20,50,50,100,100,150,250,500,1000][rint(0,9)];u.coins+=p*VM[u.vip];done();this.send(ws,{t:'toast',m:'برنده شدی: '+Math.round(p*VM[u.vip])+' سکه'})}break;
      case'vip':{const v=Math.floor(+d.v);if(v>u.vip&&v<=3&&u.coins>=VP[v]){u.coins-=VP[v];u.vip=v;done()}}break;
      case'order':{const i=Math.floor(+d.p),ref=String(d.ref||'').slice(0,40);
        if(PACKS[i]&&ref&&this.orders.filter(o=>o.n===u.name&&o.s==='pending').length<3){this.orders.push({id:Date.now(),n:u.name,c:PACKS[i].c,p:PACKS[i].p,ref,s:'pending'});this.save();this.send(ws,{t:'toast',m:'سفارش ثبت شد. بعد از تأیید ادمین سکه اضافه می‌شود'})}}break;
      case'top':this.send(ws,{t:'top',l:Object.values(this.users).sort((a,b)=>b.coins-a.coins).slice(0,10).map(x=>({n:x.name,c:Math.floor(x.coins)}))});break;

      /* چت عمومی */
      case'cg':{const m=this.clean(d.m);if(!m||!this.rl(ws))break;
        const g={f:u.name,m,ts:Date.now(),a:u.name===this.ADMIN?1:0};
        this.chat.push(g);if(this.chat.length>60)this.chat.shift();this.save();this.bc({t:'cg',m:g})}break;
      /* پیام خصوصی و پشتیبانی (پیام به ادمین هم همین است) */
      case'dm':{const to=String(d.to||'').toLowerCase(),m=this.clean(d.m),v=this.users[to];
        if(!v||to===u.name)return er('این کاربر وجود ندارد'+(to===this.ADMIN?' (ادمین هنوز ثبت‌نام نکرده)':''));
        if(!m||!this.rl(ws))break;
        const k=this.dk(u.name,to),L=await this.dm(k),g={f:u.name,m,ts:Date.now()};
        L.push(g);if(L.length>100)L.shift();this.dirtyDm.add(k);
        u.inbox=u.inbox||{};v.inbox=v.inbox||{};
        u.inbox[to]={ts:g.ts,last:m.slice(0,40),unread:0};
        v.inbox[u.name]={ts:g.ts,last:m.slice(0,40),unread:((v.inbox[u.name]||{}).unread||0)+1};
        this.save(u);this.save(v);
        this.sendU(u.name,{t:'dm_new',p:to,m:g,mine:1});
        this.sendU(to,{t:'dm_new',p:u.name,m:g})}break;
      case'dm_open':{const p=String(d.p||'').toLowerCase();if(!this.users[p])break;
        const L=await this.dm(this.dk(u.name,p));
        if(u.inbox&&u.inbox[p]&&u.inbox[p].unread){u.inbox[p].unread=0;this.save(u)}
        this.send(ws,{t:'dm_hist',p,l:L});this.send(ws,{t:'dm_list',l:this.inbox(u)})}break;
      case'dm_list':this.send(ws,{t:'dm_list',l:this.inbox(u)});break;
      case'usearch':{const q=String(d.q||'').toLowerCase().slice(0,16);
        const l=Object.values(this.users).filter(x=>x.name!==u.name&&!x.banned&&(q?x.name.includes(q):!!this.wsOf(x.name))).slice(0,10).map(x=>({n:x.name,on:!!this.wsOf(x.name)}));
        this.send(ws,{t:'usearch',l,adm:this.ADMIN})}break;

      /* بازی دونفره */
      case'rnew':{const g=String(d.g),st=Math.floor(+d.s)||0;
        if(!['xo','c4','rps'].includes(g)||!STAKES.includes(st))break;
        if(this.inroom[u.name])return er('تو الان در یک بازی هستی');
        if(u.coins<st)return er('سکه‌ات کافی نیست');
        u.coins-=st;const id=rbytes(3);
        const r=this.rooms[id]={id,g,stake:st,p:[u.name,null],st:'wait',board:g==='xo'?Array(9).fill(null):g==='c4'?Array(42).fill(null):null,turn:0,res:null,line:[],sc:[0,0],pick:[null,null],last:null,rd:0,dl:0,ex:Date.now()+6e5};
        this.inroom[u.name]=id;done();this.pushRoom(r);this.lobbyDirty=true}break;
      case'rjoin':{const r=this.rooms[String(d.id)];
        if(!r||r.st!=='wait')return er('این اتاق دیگر وجود ندارد');
        if(this.inroom[u.name])return er('تو الان در یک بازی هستی');
        if(r.p[0]===u.name)break;
        if(u.coins<r.stake)return er('سکه‌ات کافی نیست');
        u.coins-=r.stake;r.p[1]=u.name;r.st='play';r.turn=0;r.dl=Date.now()+(r.g==='rps'?20000:30000);
        this.inroom[u.name]=r.id;done();this.pushRoom(r);this.lobbyDirty=true}break;
      case'rmove':{const r=this.rooms[this.inroom[u.name]];if(!r||r.st!=='play')break;this.move(r,r.p.indexOf(u.name),Math.floor(+d.i))}break;
      case'rleave':{const r=this.rooms[this.inroom[u.name]];if(!r)break;
        if(r.st==='wait')this.cancelRoom(r);else if(r.st==='play')this.finish(r,r.p.indexOf(u.name)^1)}break;

      /* نبرد دریا */
      case'n_map':this.navMap(ws,u,!!d.cfg);break;
      case'n_buy':{const n=this.nv(u),k=String(d.k),q=d.q===5?5:1,o=BT[k];if(!o)break;
        if(n.boats[k]+q>o.m)return er('به سقف تعداد این قایق رسیدی');
        if(n.cash<o.c*q)return er('طلای دریا کافی نیست');
        n.cash-=o.c*q;n.boats[k]+=q;this.save(u);this.navMap(ws,u)}break;
      case'n_mk':{const n=this.nv(u),k=String(d.k),q=d.q===5?5:1,o=MS[k];if(!o)break;
        const have=n.ms.s+n.ms.c+n.ms.b;
        if(have+q>this.cap(n))return er('انبار موشک پر است. قایق بیشتر بساز');
        if(n.cash<o.c*q)return er('طلای دریا کافی نیست');
        n.cash-=o.c*q;n.ms[k]+=q;this.save(u);this.navMap(ws,u)}break;
      case'n_def':{const n=this.nv(u),k=String(d.k),o=DF[k];if(!o)break;
        if(n[k]+1>o.m)return er('به سقف رسیدی');
        if(n.cash<o.c)return er('طلای دریا کافی نیست');
        n.cash-=o.c;n[k]++;this.save(u);this.navMap(ws,u)}break;
      case'n_dep':{const n=this.nv(u);if(amt>=1&&amt<=u.coins){u.coins-=amt;n.cash+=amt;done()}this.navMap(ws,u)}break;
      case'n_wd':{const n=this.nv(u);if(amt>=1&&amt<=n.cash){n.cash-=amt;u.coins+=Math.floor(amt*.8);done()}this.navMap(ws,u)}break;
      case'n_tre':{const n=this.nv(u);if(this.tre){n.cash+=this.tre.amt;this.send(ws,{t:'toast',m:'گنج پیدا شد: '+this.tre.amt+' طلا'});this.feed.push({id:++this.fid,ts:Date.now(),a:u.name,tr:this.tre.amt});this.tre=null;this.save(u)}else er('کس دیگری زودتر گنج را برداشت');this.navMap(ws,u)}break;
      case'n_atk':this.atk(ws,u,d);this.navMap(ws,u);break;
      default:if(u.name===this.ADMIN)this.admin(ws,d)}
  }
  admin(ws,d){
    const t=this.users[String(d.n||'').toLowerCase()],U=Object.values(this.users);
    switch(d.t){
      case'a_users':this.send(ws,{t:'a_users',stats:{users:U.length,online:this.socks.size,coins:Math.floor(U.reduce((s,x)=>s+x.coins,0)),pending:this.orders.filter(o=>o.s==='pending').length},l:U.sort((a,b)=>b.coins-a.coins).slice(0,100).map(x=>({n:x.name,c:Math.floor(x.coins),v:x.vip,b:x.banned,on:!!this.wsOf(x.name)})),orders:this.orders.slice(-50).reverse()});break;
      case'a_give':if(t){t.coins=Math.max(0,t.coins+Math.floor(+d.a||0));this.save(t);this.me(t);this.send(ws,{t:'toast',m:'انجام شد'})}break;
      case'a_vip':if(t){t.vip=Math.min(3,Math.max(0,Math.floor(+d.v)||0));this.save(t);this.me(t)}break;
      case'a_ban':if(t&&t.name!==this.ADMIN){t.banned=!!d.b;this.save(t)}break;
      case'a_notice':this.notice=String(d.m||'').slice(0,200);this.save();this.bc({t:'notice',m:this.notice});break;
      case'a_clearchat':this.chat=[];this.save();this.bc({t:'cg_all',l:[]});break;
      case'a_order':{const o=this.orders.find(x=>x.id===d.id&&x.s==='pending'),w=o&&this.users[o.n];if(o&&w){o.s=d.ok?'ok':'no';if(d.ok){w.coins+=o.c;this.save(w);this.me(w)}this.save()}}break;
    }
  }
}
