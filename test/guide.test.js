/* What is said and when: checks the rules the guidance is built on. */
const fs=require('fs'),vm=require('vm'),D=__dirname+'/../js/';
const c=vm.createContext({console,document:{},atob:x=>Buffer.from(x,'base64').toString('binary')});
vm.runInContext("const LANG={k:'vi'},t=(a,b)=>LANG.k==='vi'?a:b,tx=p=>p?p[LANG.k==='vi'?0:1]:'',STORE={s:{main:{bed:'stream',voice:true,talk:2,bl:10}}},AUDIO={talk:()=>STORE.s.main.voice?STORE.s.main.talk:0,secs:x=>String(x).split(/\\s+/).length/2.5+.6},PLAYER={week:()=>ETHICS[0]};"+['skel','body','figure','poses','words','engine','guide'].map(f=>fs.readFileSync(D+f+'.js','utf8')).join('\n')+";globalThis.X={LANG,STORE,AUDIO,GUIDE,ENGINE,METHODS,KINDS,WORDS,FROM,POSE}",c);
const {LANG,STORE,AUDIO,GUIDE,ENGINE,METHODS,KINDS,WORDS,FROM,POSE}=c.X;let bad=0,n=0;const ok=(x,m)=>{n++;if(!x){bad++;if(bad<25)console.log('FAIL',m)}};
const claim=/mang thai|pregnan|chữa|trị bệnh|thải độc|giải độc|\bheal|\bcure|detox|toxin/i;
for(const L of['vi','en']){LANG.k=L;for(const talk of[1,2,3]){STORE.s.main.talk=talk;for(const m in METHODS)for(const mins of METHODS[m].mins)for(let k=0;k<12;k++)for(const from of['',...Object.keys(FROM)]){
  const s=ENGINE.build({m,mins,last:mins<=12&&m!=='w'?1:0,seed:'t'+k,focus:Object.values(KINDS)[k].ar}),P={s,i:0,from,mean:GUIDE.meaning(s.steps)};s.bl=10;let first=0,said=0,hold=0,tag=[L,talk,m,mins,k,from].join('/');
  s.steps.forEach((x,i)=>{P.i=i;const S=ENGINE.staySecs(x,10),C=GUIDE.cues(P,x,S,WORDS[x.id]);ok(C.length,tag+' nothing at '+i);
    C.forEach((q,j)=>{ok(q.u>=0&&q.u<S,tag+' outside '+i);if(q.x){ok(!claim.test(q.x),tag+' claim: '+q.x);ok(q.x.split(/\s+/).length<=32,tag+' long: '+q.x);const nx=C[j+1];ok((nx?nx.u:S+9)-q.u>=AUDIO.secs(q.x)-.1,tag+' overlap '+i+': '+q.x);if(/Buổi tập vẫn chạy|still running/.test(q.x))first++}});
    if(x.k==='pose'){hold+=S;said+=C.reduce((a,q)=>a+(q.x?AUDIO.secs(q.x):0),0);if(S>=50)ok(C[C.length-1].k==='back',tag+' no warning before the change '+i)}
    if(x.k==='rest')ok(C.some(q=>q.k==='hush')&&S-C.filter(q=>q.k!=='back').pop().u>S*.45,tag+' rest has no silence')});
  if('yrh'.includes(m)){ok(first<=1,tag+' silence announced '+first+' times');ok(said/hold<.55,tag+' too many words '+(said/hold).toFixed(2))}}}}
console.log(n,'checks',bad,'failed');process.exitCode=bad?1:0;
