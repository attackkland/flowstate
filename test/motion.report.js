// how natural is each transition: floor, sliding, jumps, speed of every joint
const fs=require('fs'),vm=require('vm'),D=__dirname+'/../js/';const c=vm.createContext({console,performance,document:{},atob:x=>Buffer.from(x,'base64').toString('binary')});
vm.runInContext(['body','figure','poses','words','engine'].map(f=>fs.readFileSync(D+f+'.js','utf8')).join('\n')+';globalThis.X={POSES,POSE,ENGINE,NEUTRAL,FIG,THROUGH,ROUTE}',c);const {POSES,POSE,ENGINE,NEUTRAL,FIG,THROUGH,ROUTE}=c.X;
const OLD=process.argv[2]==='old',len=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const side=(id,s)=>{const m=POSE[id],f=m.s&&s&&s!==m.s;return{A:f?FIG.mirror(m.A):m.A,B:f?FIG.mirror(m.B):m.B,f}};
const segs=new Map();const add=(n,a,b)=>segs.has(n)||segs.set(n,[a,b]);
const N=(n,f)=>f?FIG.mirror(NEUTRAL[n]):NEUTRAL[n];
for(const a of POSES)for(const b of POSES){if(a===b&&!a.s)continue;const st={k:'pose',id:b.id,side:b.s?(a===b?'L':'R'):''},pv={k:'pose',id:a.id,side:a.s?(a===b?'R':'L'):''},p=ENGINE.path(pv,st),x=side(a.id,pv.side),y=side(b.id,st.side);if(!p.via.length)continue;
 add(a.id+pv.side+'>'+p.via[0]+(x.f?'*':''),x.B,N(p.via[0],x.f));for(let i=1;i<p.via.length;i++){const na=p.via[i-1]+(i===1&&x.f||i>1&&y.f?'*':''),nb=p.via[i]+(y.f?'*':''),r=OLD?[]:(ROUTE[p.via[i-1]+'>'+p.via[i]]||[]);const ks=[N(p.via[i-1],i===1?x.f:y.f),...r.map(k=>THROUGH[k]),N(p.via[i],y.f)],ns=[na,...r,nb];for(let q=1;q<ks.length;q++)add(ns[q-1]+'>'+ns[q],ks[q-1],ks[q])}add(p.via.at(-1)+(y.f?'*':'')+'>'+b.id+st.side,N(p.via.at(-1),p.via.length===1?x.f:y.f),y.A)}
for(const a of POSES)if(a.b)add(a.id+' settle',a.A,a.B);
const J=j=>({pel:j.p,q:j.q,head:j.head,rk:j.rL.m,lk:j.lL.m,ra:j.rL.e,la:j.lL.e,re:j.rA.m,le:j.lA.m,rw:j.rA.e,lw:j.lA.e});let R=[],T=0;
const cap=(j)=>({th_r:[j.rL.a,j.rL.m,.065],th_l:[j.lL.a,j.lL.m,.065],sh_r:[j.rL.m,j.rL.e,.045],sh_l:[j.lL.m,j.lL.e,.045],fa_r:[j.rA.m,j.rA.e,.033],fa_l:[j.lA.m,j.lA.e,.033],to:[j.p,j.q,.10],he:[j.head,j.head,.085]});
const sd=(a,b,c2,d)=>{let m=9;for(let i=0;i<=8;i++)for(let k=0;k<=8;k++){const p=a.map((v,x)=>v+(b[x]-v)*i/8),q=c2.map((v,x)=>v+(d[x]-v)*k/8);m=Math.min(m,len(p,q))}return m};
const PAIR=[['th_r','th_l'],['sh_r','sh_l'],['fa_r','th_r'],['fa_l','th_l'],['fa_r','th_l'],['fa_l','th_r'],['fa_r','to'],['fa_l','to'],['fa_r','he'],['fa_l','he'],['fa_r','fa_l'],['sh_r','th_l'],['sh_l','th_r'],['fa_r','sh_r'],['fa_l','sh_l']];
for(const [n,[a,b]] of segs){const M=60,t0=performance.now(),f=OLD?(u=>{const e=u*u*(3-2*u);return FIG.solve(FIG.blend(a,b,e))}):FIG.tween(a,b);let prev,pv,o={n,sink:0,slide:0,acc:0,hit:0,hw:'',gap:0,jump:0,jw:''};const j0=f(0),j1=f(1),y0=FIG.contacts(j0),y1=FIG.contacts(j1);const h0=PAIR.map(([x,y])=>{const p=cap(j0),q=cap(j1);return Math.min(sd(p[x][0],p[x][1],p[y][0],p[y][1]),sd(q[x][0],q[x][1],q[y][0],q[y][1]))});
 for(let i=0;i<=M;i++){const u=i/M,j=f(u),k=J(j),y=FIG.contacts(j);y.forEach((v,x)=>{const t=Math.min(0,Math.min(y0[x],y1[x]));o.sink=Math.max(o.sink,t-v)});o.gap=Math.max(o.gap,Math.min(...y));
  if(prev){for(const x in k){const d=len(k[x],prev[x]);if(d>o.jump){o.jump=d;o.jw=x+'@'+u.toFixed(2)}if(pv){const ac=Math.hypot(...k[x].map((v,q)=>v-2*prev[x][q]+pv[x][q]));if(ac>o.acc){o.acc=ac;o.aw=x+'@'+u.toFixed(2)}}}
   for(const x of['ra','la','rw','lw'])if(k[x][1]<.085&&prev[x][1]<.085)o.slide+=Math.hypot(k[x][0]-prev[x][0],k[x][2]-prev[x][2])}
  const C=cap(j);PAIR.forEach(([x,y],q)=>{const d=sd(C[x][0],C[x][1],C[y][0],C[y][1]),lim=Math.min(C[x][2]+C[y][2],h0[q]),v=lim-d;if(v>o.hit){o.hit=v;o.hw=x+'/'+y+'@'+u.toFixed(2)}});pv=prev;prev=k}T+=performance.now()-t0;R.push(o)}
const pct=(k,p)=>{const v=R.map(x=>x[k]).sort((a,b)=>a-b);return v[Math.floor((v.length-1)*p)]};
console.log(segs.size,'moves; ms per frame',(T/segs.size/61).toFixed(2));for(const [k,l] of [['sink','through the floor cm'],['gap','floating cm'],['slide','sliding on the floor cm'],['jump','largest step in 1/60 of a move cm'],['acc','largest jolt cm'],['hit','limb through limb cm']])console.log(k.padEnd(6),l.padEnd(36),'median',(pct(k,.5)*100).toFixed(1),' p90',(pct(k,.9)*100).toFixed(1),' worst',(pct(k,1)*100).toFixed(1));
for(const k of['acc','hit','slide','sink','gap'])console.log(k,R.sort((a,b)=>b[k]-a[k]).slice(0,9).map(x=>x.n+' '+(x[k]*100).toFixed(1)+' '+({acc:x.aw,hit:x.hw}[k]||'')).join(' | '));
