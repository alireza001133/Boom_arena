const VM=[1,1.2,1.5,2],VP=[0,2000,8000,25000];
const PACKS=[{c:1000,p:19000},{c:5500,p:99000},{c:12000,p:199000},{c:30000,p:449000}];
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
    this.C={ph:'wait',end:Date.now()+6000,cp:1,t0:0,m:1,bets:{},hist:[]};
    this.R={ph:'bet',end:Date.now()+12000,t0:0,w:0,times:[],bets:{},hist:[]};
    ctx.blockConcurrencyWhile(async()=>{
      const all=await ctx.storage.list({prefix:'u:'});
      for(const [k,v] of all)this.users[k.slice(2)]=v;
      this.orders=(await ctx.storage.get('orders'))||[];
      this.notice=(await ctx.storage.get('notice'))||'';
    });
  }
  save(u){if(u)this.dirty.add(u.name);else this.dirtyMeta=true}
  async flush(){
    const o={};
    for(const n of this.dirty)o['u:'+n]=this.users[n];
    this.dirty.clear();
    if(this.dirtyMeta){o.orders=this.orders;o.notice=this.notice;this.dirtyMeta=false}
    if(Object.keys(o).length)await this.ctx.storage.put(o);
  }
  send(ws,o){try{ws.send(JSON.stringify(o))}catch(e){}}
  bc(o){const s=JSON.stringify(o);for(const w of this.socks){try{w.send(s)}catch(e){}}}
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
    const bye=()=>{this.socks.delete(s);if(!this.socks.size)this.stop()};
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
    if(this.tk%10===0)for(const w of this.socks){w.n=0;w.tp=0}
    if(this.tk%30===0)this.flush();
  }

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
    this.send(ws,{t:'auth',token:u.token,me:this.pub(u),card:this.env.CARD_INFO||'',packs:PACKS,vp:VP});
    this.send(ws,this.mview(u));
  }

  async handle(ws,d){
    const T=d.t,C=this.C,R=this.R;
    if(T==='reg'||T==='login'||T==='auth')return this.doAuth(ws,d);
    const u=ws.u;if(!u)return;
    if(u.banned)return this.send(ws,{t:'err',m:'حساب تو مسدود شده است'});
    const amt=Math.floor(+d.a),ok=()=>amt>=10&&amt<=100000&&amt<=u.coins;
    const collect=()=>{const el=Math.min((Date.now()-u.lastCollect)/1000,3600);u.coins+=el*u.mine*VM[u.vip];u.lastCollect=Date.now()};
    const done=()=>{this.save(u);this.me(u)};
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
      case'a_order':{const o=this.orders.find(x=>x.id===d.id&&x.s==='pending'),w=o&&this.users[o.n];if(o&&w){o.s=d.ok?'ok':'no';if(d.ok){w.coins+=o.c;this.save(w);this.me(w)}this.save()}}break;
    }
  }
}
