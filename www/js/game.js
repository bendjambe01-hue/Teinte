const COLORS=['#ef4444','#f5c518','#22c55e','#3b82f6','#a855f7','#ec4899'];
2const SYM=['●','▲','■','◆','★','✚'];
const $=id=>document.getElementById(id);
let P={max:1,stars:{},hints:3,streak:0,last:''},L=1,daily=false,hint=-1,n=5,k=3,g=[],moves=0,limit=0,par=0,over=false;
try{const s=JSON.parse(localStorage.getItem('teinte')||'null');if(s&&s.max)P=Object.assign(P,s)}catch(e){}
function save(){try{localStorage.setItem('teinte',JSON.stringify(P))}catch(e){}}
function done(a){return a.every(v=>v===a[0])}
function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function flood(a,c){
  const o=a[0];
  if(o===c)return;
  const st=[0];
  a[0]=c;
  while(st.length){
    const i=st.pop(),x=i%n,y=(i/n)|0;
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const X=x+dx,Y=y+dy;
      if(X<0||Y<0||X>=n||Y>=n)continue;
      const j=Y*n+X;
      if(a[j]===o){
        a[j]=c;
        st.push(j);
      }
    }
  }
}
function saveGame(){
  try{
    localStorage.setItem('teinte_partie',JSON.stringify({
      level:L,
      n:n,
      k:k,
      grid:g,
      moves:moves,
      limit:limit,
      par:par,
      daily:daily
    }));
  }catch(e){}
}
function clearGame(){
  try{
    localStorage.removeItem('teinte_partie');
  }catch(e){}
}
function restoreGame(){
  try{
    const s=JSON.parse(localStorage.getItem('teinte_partie')||'null');
    if(!s||!Array.isArray(s.grid)||s.grid.length!==s.n*s.n)return false;
    if(!Number.isInteger(s.level)||!Number.isInteger(s.moves))return false;
    L=s.level;
    n=s.n;
    k=s.k;
    g=s.grid;
    moves=s.moves;
    limit=s.limit;
    par=s.par;
    daily=!!s.daily;
    hint=-1;
    over=false;
    draw();
    return true;
  }catch(e){
    return false;
  }
}
function reg(a){const c=a[0],seen=new Set([0]),st=[0];
while(st.length){const i=st.pop(),x=i%n,y=(i/n)|0;
for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const X=x+dx,Y=y+dy;if(X<0||Y<0||X>=n||Y>=n)continue;const j=Y*n+X;if(!seen.has(j)&&a[j]===c){seen.add(j);st.push(j)}}}
return seen.size}
function greedy(a0){const a=a0.slice();let m=0;
while(!done(a)&&m<300){let best=-1,bc=0;
for(let c=0;c<k;c++){if(c===a[0])continue;const h=a.slice();flood(h,c);const r=reg(h);if(r>best){best=r;bc=c}}
flood(a,bc);m++}
return m}
function today(){const d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()}
function load(l,dy){if(dy!==undefined)daily=!!dy;hint=-1;L=l;n=daily?8:Math.min(5+Math.floor((l-1)/3),12);k=daily?5:Math.min(3+Math.floor((l-1)/4),6);
let seed=l*7919+13;if(daily){seed=0;for(const ch of today())seed=seed*31+ch.charCodeAt(0)|0}
const r=rng(seed);
do{g=Array.from({length:n*n},()=>Math.floor(r()*k))}while(done(g));
par=greedy(g);limit=par+(daily||l>=8?2:3);moves=0;over=false;draw();saveGame()}
function stars(l){const s=P.stars[l]||0;return '★'.repeat(s)+'☆'.repeat(3-s)}
function draw(){
const b=$('board');b.style.gridTemplateColumns='repeat('+n+',1fr)';
b.innerHTML=g.map(v=>'<i style="background:'+COLORS[v]+'">'+SYM[v]+'</i>').join('');
$('lvl').textContent=daily?'Défi du jour 🔥 '+P.streak:'Niveau '+L;$('mv').textContent=moves+' / '+limit;$('st').textContent=daily?'':stars(L);
$('prev').disabled=daily||L<=1;$('nextl').disabled=daily||L>=P.max;
$('hint').textContent='💡 Indice ('+P.hints+')';$('daily').textContent=P.last===today()?'Défi du jour ✓':'📅 Défi du jour';
$('pal').innerHTML=Array.from({length:k},(_,c)=>'<button data-c="'+c+'"'+(c===hint?' class="hint"':'')+' style="background:'+COLORS[c]+'" aria-label="Couleur '+(c+1)+'"'+(c===g[0]||over?' disabled':'')+'>'+SYM[c]+'</button>').join('');
if(!over)$('msg').innerHTML='<p>Termine en '+limit+' coups ou moins.</p><button class="btn alt" id="rs">Recommencer</button>';
$('rs')&&($('rs').onclick=()=>load(L));
  }
function play(c){if(over||c===g[0])return;flood(g,c);moves++;hint=-1;saveGame();
if(done(g)){over=true;clearGame();const s=moves<=par?3:moves<=par+1?2:1;
if(daily){if(P.last!==today()){const y=new Date(Date.now()-864e5);const ys=y.getFullYear()+'-'+(y.getMonth()+1)+'-'+y.getDate();P.streak=P.last===ys?P.streak+1:1;P.last=today();P.hints=Math.min(P.hints+2,9)}}
else{if(s>(P.stars[L]||0))P.stars[L]=s;if(L>=P.max)P.max=L+1;P.hints=Math.min(P.hints+1,9);ads.levelDone()}
save();draw();
$('msg').innerHTML='<p><b>Bravo !</b> '+'★'.repeat(s)+'☆'.repeat(3-s)+'</p><div class="row"><button class="btn alt" id="rs">Rejouer</button><button class="btn" id="nx">Niveau suivant</button></div>';
$('rs').onclick=()=>load(L);$('nx').onclick=()=>load(daily?L:L+1,false)}
else if(moves>=limit){over=true;clearGame();draw();
$('msg').innerHTML='<p>Plus de coups… essaie une autre stratégie !</p><button class="btn" id="rs">Réessayer</button>';$('rs').onclick=()=>load(L)}
else draw()}
$('pal').onclick=e=>{const b=e.target.closest('button');if(b)play(+b.dataset.c)};
$('prev').onclick=()=>L>1&&load(L-1);
$('nextl').onclick=()=>L<P.max&&load(L+1);
const ads={levelDone(){/* À brancher : pub AdMob interstitielle tous les 3 niveaux */},rewarded(cb){/* À brancher : pub vidéo récompensée AdMob, puis appeler cb() */$('msg').innerHTML='<p>Plus d’indices : finis un niveau pour en gagner !</p>'}};
$('hint').onclick=()=>{if(over)return;const go=()=>{let best=-1,bc=0;for(let c=0;c<k;c++){if(c===g[0])continue;const h=g.slice();flood(h,c);const r=reg(h);if(r>best){best=r;bc=c}}hint=bc;draw()};
if(P.hints>0){P.hints--;save();go()}else ads.rewarded(()=>{P.hints=1;save();go()})};
$('daily').onclick=()=>{if(P.last===today()){$('msg').innerHTML='<p>Défi du jour déjà réussi. Reviens demain !</p>';return}load(L,true)};
if(!restoreGame())load(Math.min(P.max,L),false);
