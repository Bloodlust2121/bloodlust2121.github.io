// Route 1 | Petalshade to Granite Hollow. All coordinates are zero-based.
// Classic script. Uses only its two-dimensional host renderer and the existing clock.
((root)=>{
'use strict';
const here=new URL('.',document.currentScript.src);
const enabled=new URLSearchParams(location.search).get('route1Wind')!=='0';
/* Scenery-cache instrumentation (Dec 31 2026): resets, scene
 * creations, terrain-chunk builds, cache hits/misses and targeted
 * invalidations, read by the host's perf probe. A healthy session
 * shows resets ≈ 0 after entry — reset() is disposal (map exit,
 * zone release, failed-asset retry), never a reaction to overlay
 * state; invalidate() below is the only overlay-driven path and it
 * drops single chunks, not the scene. */
const counters={resets:0,scenes:0,builds:0,hits:0,misses:0,invalidated:0};
const api=root.Route1Wind={version:'1.0',ready:false,failed:false,begin,reset,preload,release,invalidate,
 counters:()=>({...counters,cached:active?active.cache.size:0}),
 stats:()=>active?'route1 '+active.cache.size+'/'+active.budget+' chunks '+active.misses+' builds':'host'};
let pending,active,denied;
const cuts={"sizes":{"wind":[1536,1024],"rock":[1536,1024],"camp":[1536,1024],"grass":[1536,1024],"floor":[1774,887],"shore":[1536,1024]},"frames":{"oak":["wind",8,7,500,497],"ash":["wind",543,7,471,505],"pine":["wind",1029,57,500,426],"copse":["wind",10,539,494,461],"flag":["wind",522,536,499,467],"gorse":["wind",1031,606,498,374],"pillar":["rock",60,8,373,492],"cleft":["rock",595,100,335,395],"slab":["rock",1029,172,485,317],"brace":["rock",1,591,507,355],"blocks":["rock",533,654,458,293],"lip":["rock",1024,649,506,281],"sunTent":["camp",12,14,491,479],"seaTent":["camp",520,48,490,436],"hearth":["camp",1032,139,488,283],"rail":["camp",8,624,496,338],"post":["camp",582,526,371,484],"lamp":["camp",1200,523,160,487],"blades":["grass",13,211,497,291],"field":["grass",525,138,488,364],"oats":["grass",1034,107,488,397],"daisy":["grass",19,771,473,209],"shale":["grass",523,719,473,257],"clover":["grass",1055,758,458,218],"dirt":["floor",893,4,876,876],"turf":["floor",4,4,876,876],"crag":["shore",13,4,451,497],"wall":["shore",512,142,512,281],"prop":["shore",1039,4,492,490],"heather":["shore",3,591,505,391],"larch":["shore",517,518,504,492],"rye":["shore",1024,576,510,421]}}, expected=["12,0,granite,12,24","12,23,petalshade,12,1","13,0,granite,13,24","13,23,petalshade,13,1"],images=Object.create(null);
const surface=new Set([...'.T,gfF#vYAeS']),props=new Set([...'TF#vYAeS']);
const hash=(x,y,s=17)=>{
 let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(s,97531);
 h=Math.imul(h^(h>>>13),1274126177);
 return ((h^(h>>>16))>>>0)/4294967296;
};
const clamp=x=>Math.max(0,Math.min(1,x));

/* Phase 2 (WS8): async decode via createImageBitmap (off the
 * main thread where supported), Image+decode as fallback; a
 * failed decode still fails the preload, preserving the
 * arrival cover's retry/fallback behaviour. */
async function decodeSheet(url){
 if(typeof createImageBitmap==='function'){
  try{
   const res=await fetch(url);
   if(!res.ok)throw Error('HTTP '+res.status);
   return await createImageBitmap(await res.blob());
  }catch(_){/* fall through to the Image path */}
 }
 const pic=new Image();pic.src=url;await pic.decode();return pic;
}
function preload(){
 if(!enabled||pending)return pending;
 cancelRelease();
 pending=Promise.all(Object.entries(cuts.sizes).map(async([k,size])=>{
  const pic=await decodeSheet(new URL(k+'.webp',here).href);
  if((pic.naturalWidth??pic.width)!==size[0]||(pic.naturalHeight??pic.height)!==size[1])throw Error('Invalid '+k+' sheet');
  images[k]=pic;
 })).then(()=>api.ready=true).catch(e=>{api.failed=true;console.warn('Route 1 kept the original scenery.',e)});
 return pending;
}
function reset(){counters.resets++;if(active){active.cache.clear();active=null}denied=null}
/* Targeted invalidation: drop ONLY the cached chunks intersecting
 * the given "x,y" tiles (a cut tree, an opened gate). The scene,
 * its clump field and every other chunk survive. Chunk content is
 * baked from the raw layout, so an invalidated chunk rebuilds
 * pixel-identically on next use — this exists so overlay changes
 * have a bounded, honest cost instead of a full scene reset. */
function invalidate(tiles){
 if(!active||!tiles?.length)return;
 for(const t of tiles){
  const [x,y]=t.split(',').map(Number);
  if(!Number.isFinite(x)||!Number.isFinite(y))continue;
  if(active.cache.delete(Math.floor(x/EDGE)+128*Math.floor(y/EDGE)))counters.invalidated++;
 }
}
/* Phase 2 (WS6): deferred zone-exit release — see fernwick.js
 * for the full note. The decoded sheets are dropped 30 s after
 * the host reports another zone started, unless this zone is
 * re-entered first (preload/begin cancel the timer). */
let releaseTimer=0;
function release(){
 if(releaseTimer||!api.ready)return;
 releaseTimer=setTimeout(()=>{
  releaseTimer=0;reset();pending=null;api.ready=false;
  for(const k of Object.keys(images))delete images[k];
 },30000);
}
function cancelRelease(){if(releaseTimer){clearTimeout(releaseTimer);releaseTimer=0}}

api.retry=()=>{reset();if(api.failed){pending=null;api.ready=false;api.failed=false}return preload()};
function verify(m){
 if(m.tiles?.length!==24||m.warps?.length!==4)return false;
 let sig=5381;
 for(const row of m.tiles){
  if(row.length!==44)return false;
  for(let i=0;i<44;i++)sig=(Math.imul(sig,33)^row.charCodeAt(i))>>>0
 }
 return sig===1655041826&&m.warps.every(w=>expected.includes([w.x,w.y,w.to,w.tx,w.ty].join(',')))&&new Set(m.warps.map(w=>w.x+64*w.y)).size===4
}
function begin(frame){
 const m=frame.map;
 if(!enabled||api.failed||m.id!=='route1'||m.indoor){if(active)reset();return null}
 if(!api.ready){preload();return null}
 cancelRelease();
 if(denied===m.tiles)return null;
 if(!active||active.grid!==m.tiles||active.unit!==frame.unit){
  reset();if(!verify(m)){denied=m.tiles;console.warn('Route 1 layout differs. Keeping the host art.');return null}
  active=new Route(m.tiles,frame.unit);counters.scenes++
 }
 active.frame=frame;return active
}
function draw(c,name,x,y,w,h){
 const [key,l,t,u,v]=cuts.frames[name];
 c.drawImage(images[key],l,t,u,v,x,y,w,h)
}
function stamp(c,name,x,y,w,h){draw(c,name,x-w/2,y-h,w,h)}
function oval(c,x,y,u,v,col){c.fillStyle=col;c.beginPath();c.ellipse(x,y,u,v,0,0,Math.PI*2);c.fill()}
function glow(c,x,y,r,col,alpha){
 const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba('+col+','+alpha+')');g.addColorStop(1,'rgba('+col+',0)');
 c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
}
function shadow(c,x,y,w,h,a=.57){c.save();c.translate(x,y);c.scale(w,h);glow(c,0,0,1,'13,37,40',a);c.restore()}
function chip(p,x,y,k,stone){
 const u=.019+.077*k,v=u*.47;
 oval(p,x,y,u,v,stone?'#3447499c':'#673b2f82');
 oval(p,x,y-.017,u*.83,v*.82,stone?(k>.62?'#979999':'#c1b8a1'):(k>.73?'#fff2be':'#dfb970'))
}
function texture(p,kind,u,v,size){
 for(let j=Math.floor(v/size);j<Math.ceil((v+EDGE)/size);j++)for(let i=Math.floor(u/size);i<Math.ceil((u+EDGE)/size);i++){
  p.save();p.translate((i+(i&1))*size,(j+(j&1))*size);p.scale(i&1?-1:1,j&1?-1:1);
  draw(p,kind,0,0,size,size);p.restore()
 }
}
const EDGE=4;
const standing={
 '37,2':['pillar',1.27,1.87,.01], '36,3':['cleft',1.12,1.59,-.105],
 '38,3':['pillar',1.12,1.36,.13], '37,4':['slab',1.30,.82,0]
};
const rootOffset={ash:.254,oak:.24,copse:.164,pine:.238,flag:.257,gorse:.08};
const flags={pass:'ROUTE 1',overlook:'OVERLOOK',bluff:'BLUFFS',ring:'STONES'};
// The four ledge groups are drawn on their own tiles. Only southbound
// landing positions receive a faint patch. Hop tests remain in the game.
const wind=(x,y,ms)=>Math.sin((x-.67*y)*1.38-ms*.00225)+.38*Math.sin((x-.39*y)*2.34-ms*.00368);
class Route{
 constructor(grid,unit){
  this.grid=grid;this.unit=unit;this.cache=new Map();this.budget=16;this.misses=0;this.room=false;
  this.path=(x,y)=>grid[y]?.[x]===','||((y<0||y>23)&&(x===12||x===13));
  this.clumps=Array.from({length:24},()=>[]);
  for(let y=0;y<24;y++)for(let x=0;x<44;x++){
   if(grid[y][x]!=='g')continue;
   const index=this.clumps[y];
   for(let row=0;row<2;row++)for(let column=0;column<2;column++){
    const t=row*2+column,a=hash(x,y,100+t),b=hash(x,y,110+t),k=hash(x,y,120+t);
    const xx=x+.204+column*.503+(a-.50)*.218,yy=y+.371+row*.525+(b-.5)*.197;
    const nectar=hash(Math.floor(x/2),Math.floor(y/2),36);
    const art=k<.46?'blades':k<.71?'field':k>.94&&nectar>.39?'rye':'oats';
    const width=.78+hash(x,y,150+t)*.28;
    index.push({x:xx,y:yy,w:width,h:width*(k<.53?.618:.811),art,phase:b})
   }
  }
  for(let row of this.clumps)row.sort((a,b)=>a.y-b.y)
 }
 covers(ch){return surface.has(ch)}
 replaces(ch){return props.has(ch)}
 chunk(u,v){
  const key=u+128*v,cache=this.cache;
  if(cache.has(key)){counters.hits++;const saved=cache.get(key);cache.delete(key);cache.set(key,saved);return saved}
  counters.misses++;counters.builds++;
  const cv=document.createElement('canvas'),n=this.unit,U=u*EDGE,V=v*EDGE;
  cv.width=cv.height=EDGE*n;
  const p=cv.getContext('2d',{alpha:false});p.scale(n,n);p.translate(-U,-V);p.imageSmoothingEnabled=true;
  const each=fn=>{for(let j=V-2;j<V+EDGE+2;j++)for(let i=U-2;i<U+EDGE+2;i++)fn(i,j,this.grid[j]?.[i])};
  texture(p,'turf',U,V,7);
  // Shift from damp green in the hollow to silver sage near exposed rock.
  const grad=p.createLinearGradient(3,0,42,0);
  grad.addColorStop(0,'#004b49a3');grad.addColorStop(.39,'#12644570');grad.addColorStop(.68,'#13615577');grad.addColorStop(.85,'#548a8291');grad.addColorStop(1,'#a2b38989');
  p.fillStyle=grad;p.fillRect(U,V,EDGE,EDGE);
  const vent=p.createLinearGradient(0,0,0,6);vent.addColorStop(0,'#8d9e9dc4');vent.addColorStop(1,'#6a919000');p.fillStyle=vent;p.fillRect(U,V,EDGE,EDGE);
  each((x,y,k)=>{
   if(k==='g'){
    p.fillStyle='#24552fba';p.beginPath();p.roundRect(x-.028,y-.035,1.057,1.068,.125);p.fill();
    shadow(p,x+.5,y+.64,.88,.8,.50);
   }
   if(k==='e')shadow(p,x+.5,y+.70,1.25,.9,.8);
   if(k==='v'){
    shadow(p,x+.51,y+.92,1.02,.56,.74);
    if(['.',',','g'].includes(this.grid[y-1]?.[x]))glow(p,x+.50,y+1.43,.61,'233,211,144',.5)
   }
  });
  const scars=[
    [13.34,22.33,14.47,21.83,15.6,21.50],
    [12.46,15.96,12.58,13.05,12.54,9.9],
    [12.62,2.03,13.43,2.81,15.22,3.52],
    [13.50,17.52,18.11,15.06,25.64,16.44],
    [37.49,4.34,36.34,4.10,36.35,5.53]
   ];
  const safe=new Path2D();
  each((x,y,k)=>{if(k==='.')safe.rect(x-.002,y-.002,1.004,1.004)});
  p.save();p.clip(safe);p.lineCap='round';
  for(const [ax,ay,bx,by,ex,ey] of scars){
   if(Math.min(ax,ex)-1>U+EDGE||Math.max(ax,ex)+1<U||Math.min(ay,ey,by)-1>V+EDGE||Math.max(ay,ey,by)+1<V)continue;
   const mode=ay===17.52?.34:1;
   for(let k=0;k<3;k++){
    p.lineWidth=[1.04,.81,.56][k];p.strokeStyle='rgba(211,165,100,'+mode*(.17+.075*k)+')';p.beginPath();p.moveTo(ax,ay);p.quadraticCurveTo(bx,by,ex,ey);p.stroke()
   }
   for(let q=0;q<190;q++){
    const t=hash(q,ax*10,15),b=1-t,j=hash(q,4)-.5;
    const x=b*b*ax+2*b*t*bx+t*t*ex+j*1.13,y=b*b*ay+2*b*t*by+t*t*ey+(hash(q,12)-.5)*1.03;
    oval(p,x,y,.018+hash(q,1)*.045,.02,hash(q,14)>.48?'#8f753f45':'#ffdb8783')
   }
  }
  p.restore();
  const outline=new Path2D(),edges=[],road=this.path;
  each((x,y)=>{
   if(!road(x,y))return;
   const l=road(x-1,y),r=road(x+1,y),t=road(x,y-1),b=road(x,y+1);
   const rad=.39+.083*hash(x,y);
   outline.roundRect(x-(l?.03:0),y-(t?.03:0),1+(l?.03:0)+(r?.03:0),1+(t?.03:0)+(b?.03:0),[l||t?0:rad,r||t?0:rad,r||b?0:rad,l||b?0:rad]);
   // Loose margins at tile joins, with deterministic small bites in the verge.
   if(!l)edges.push([x,y,0,1,1,0]);if(!r)edges.push([x+1,y,0,1,-1,0]);
   if(!t)edges.push([x,y,1,0,0,1]);if(!b)edges.push([x,y+1,1,0,0,-1]);
   for(const [dx,dy,open] of [[-1,-1,l&&t],[1,-1,r&&t],[-1,1,l&&b],[1,1,r&&b]]){
    if(open&&!road(x+dx,y+dy)){
     const ex=x+(dx>0?1:0),ey=y+(dy>0?1:0);
     outline.moveTo(ex,ey);outline.lineTo(ex+.33*dx,ey);outline.quadraticCurveTo(ex,ey,ex,ey+.33*dy);outline.closePath()
    }
   }
  });
  p.save();p.clip(outline);
  texture(p,'dirt',U,V,6);
  const cold=p.createLinearGradient(0,.3,0,6.2);cold.addColorStop(0,'#8b919bd2');cold.addColorStop(1,'#99958200');
  p.fillStyle=cold;p.fillRect(U,V,EDGE,EDGE);
  const slate=p.createLinearGradient(24,0,43,0);slate.addColorStop(0,'#97968000');slate.addColorStop(.47,'#9fa2a69a');slate.addColorStop(1,'#c1bba48d');
  p.fillStyle=slate;p.fillRect(U,V,EDGE,EDGE);
  for(const [x,y,s,t,a,b] of edges){
   const g=p.createLinearGradient(x,y,x+a*.19,y+b*.19);g.addColorStop(0,'#4e4328bd');g.addColorStop(.42,'#79522b4a');g.addColorStop(1,'#81562d00');
   p.fillStyle=g;p.fillRect(x,y,s+a*.19,t+b*.19);
  }
  each((x,y)=>{
   if(!road(x,y))return;
   const stone=x>27||y<4;
   for(let i=0;i<(stone?11:5);i++){
    const a=hash(x,y,i+73),b=hash(x,y,i+111),u=hash(x,y,i+18);
    chip(p,x+a,y+b,u*.63,stone)
   }
  });p.restore();
  for(const [x,y,s,t,a,b] of edges){
   for(let j=0;j<12;j++){
    const h=hash(x,y,14*j+23+s),f=(j+h)/12,off=(hash(x,y,53+j)-.42)*.126;
    const xx=x+s*f+a*off,yy=y+t*f+b*off;
    if(h>.67)stamp(p,'clover',xx,yy+.06,h*.276,h*.13);
    else if(h<.25)chip(p,xx,yy,.43,x>25||y<4);
    else oval(p,xx,yy,.046,.029,'#a6a4547d')
   }
  }
  // Trampled circles at the battle, rest and viewpoint anchors.
  if(U<40&&U+EDGE>35&&V<6&&V+EDGE>1){
   p.save();p.translate(37.5,3.59);p.scale(1,.88);glow(p,0,0,2.02,'221,202,155',.84);
   for(let j=0;j<104;j++){
    const a=j*.313,r=.55+hash(j,4)*1.15;
    chip(p,Math.cos(a)*r,Math.sin(a)*r,hash(j,12),true)
   }p.restore()
  }
  glow(p,12.55,8.58,.89,'230,194,126',.55);
  glow(p,7.53,16.70,1.29,'85,54,39',.83);
  each((x,y,k)=>{
   const h=hash(x,y,43),r=hash(x,y,161),a=hash(x,y,99),b=hash(x,y,77);
   if(k==='.'||k==='f'){
    if(y!==9&&h<.18&&x>26&&r>.32)stamp(p,'heather',x+.5,y+.83,.37+b*.51,.18+b*.27);
    if(y!==9&&x<26&&r<.16&&h>.43)stamp(p,'rye',x+.18+a*.65,y+.62,.235+.31*b,.12+.24*b);
    if(h>.59)stamp(p,'clover',x+.17+r*.65,y+.26+.61*a,.31+h*.16,.19+.072*a);
    if(k==='f'||(k==='.'&&x<33&&h>.951&&y!==9)){
     const size=k==='f'?.64+.26*b:.30+.19*r;
     stamp(p,'daisy',x+.24+r*.53,y+.45+a*.47,size,size*(.45+.08*r));
    }
    if((x>=26||y<5)&&h<.37&&y!==9)stamp(p,'shale',x+.24+r*.54,y+.36+.51*a,.37+b*.34,.17+b*.21);
    if((y<4||x>=29)&&r>.52)for(let j=0;j<5;j++)chip(p,x+hash(x,y,j+15),y+hash(x,y,j+202),hash(x,y,j+51),true)
   }
   if(k==='T'||k==='#'){
    shadow(p,x+.62,y+.78,k==='T'?1.28:.93,k==='T'?.81:.46,.64);
    stamp(p,k==='#'||x>25?'shale':'clover',x+.26,y+.99,.66,.31)
   }
   if(k==='A')shadow(p,x+.63,y+.77,1.19,.49,.79);
   if('SFeY'.includes(k||' '))shadow(p,x+.61,y+.88,.75,.23,.66)
  });
  while(cache.size>=this.budget){const id=cache.keys().next().value;cache.delete(id)}
  this.misses++;cache.set(key,cv);return cv
 }
 ground(c,jt,F){
  const {lo,hi,top,bottom,unit:n,step:m,ms}=this.frame;
  const [x0,x1,y0,y1]=this.frame.visible||[lo,hi,top,bottom];
  const l=Math.floor((x0-.24)/EDGE),r=Math.floor((x1+.24)/EDGE),t=Math.floor((y0-.24)/EDGE),b=Math.floor((y1+.24)/EDGE);
  this.budget=Math.max(this.budget,(r-l+1)*(b-t+1)+4);
  c.save();c.imageSmoothingEnabled=true;
  for(let v=t;v<=b;v++)for(let u=l;u<=r;u++){
   const x=u*EDGE*n-jt,y=v*EDGE*m-F;
   if(x>=c.canvas.width||y>=c.canvas.height||x+EDGE*n<=0||y+EDGE*m<=0)continue;
   c.drawImage(this.chunk(u,v),x,y,EDGE*n,EDGE*m)
  }
  c.translate(-jt,-F);c.scale(n,m);
  // Each clump has a world-locked phase. Lean is measured from its root.
  for(let j=Math.max(0,Math.floor(y0)-1);j<=Math.min(Math.floor(y1)+1,23);j++){
   for(const plant of this.clumps[j]){
    const {x,y,w,h,phase,art}=plant;
    if(x<x0-.68||x>x1+.68||y<y0-.1||y>y1+1.03)continue;
    const wave=wind(x,y,ms);
    const lean=.121*wave+.051*Math.sin(ms*.0034+phase*6.28);
    c.save();c.translate(x,y);c.transform(1,0,-lean,1-.032*wave,0,0);stamp(c,art,0,0,w,h);c.restore();
   }
  }
  c.restore()
 }
 boots(c,ox,oy,n,who,moving,player){
  if(who.follower==='partner'||who.follower==='remotePartner'||(who.isPlayer&&(player.devFloat||player.hopping||player.surfing)))return;
  const {ms}=this.frame,x=Math.round(who.x),y=Math.round(who.y);
  c.save();c.translate(ox,oy);c.scale(n,n);c.beginPath();c.rect(.01,.733,.98,.27);c.clip();
  const f=wind(x,y,ms);
  for(let i=0;i<3;i++){
   const dx=.187+.313*i+(moving?(i-1)*.104:0)+f*.022;
   stamp(c,'blades',dx,1.03,.48,.247+.022*f)
  }
  c.restore()
 }
 queue(list,project,c,actors){
  const {lo,hi,top,bottom,unit:n,step:m,left,up,get,ms}=this.frame;
  const [x0,x1,y0,y1]=this.frame.visible||[lo,hi,top,bottom];
  const add=(x,y,z,fn)=>list.push({sortY:y+z,draw:project(x,y,()=>{
   c.save();c.imageSmoothingEnabled=true;c.translate((x+.5)*n-left,(y+1)*m-up);c.scale(n,n);fn();c.restore()
  })});
  for(let y=Math.floor(y0)-2;y<=Math.ceil(y1)+3;y++){
   for(let x=Math.floor(x0)-3;x<=Math.ceil(x1)+2;x++){
    const k=get(x,y);
    if(!props.has(k))continue;
    const h=hash(x,y,35),b=hash(x,y,62),outer=x<0||x>43||y<0||y>23;
    if(outer&&((x+y)&1))continue;
    if(k==='T'){
     const bluff=x>=34,quarry=x>=25&&x<35&&y>=9&&y<=17,north=y<=2&&x>7&&x<=18;
     // Quarry timbers and chisel-split stones occupy existing solid anchors.
     const braces=(x===25&&(y===10||y===13))||(x===34&&y===14);
     const split=(y===0&&(x===11||x===14||x===10||x===15))||(x===10&&y===2);
     const low=(y===21&&x>=10&&x<16)||(y===23&&x>5&&x<19);
     const localRock=quarry||((x===25||x===34)&&y===8&&h>.69);
     const id=braces?(y===13?'prop':'brace'):split?(x===10||x===15?'wall':'blocks'):localRock?(y===9||y===16?'larch':(y+x)%5===0?'slab':(y+x)%5===1?'prop':(y+x)%5===2?'gorse':(y+x)%5===3?'heather':'crag'):north&&h<.50?'gorse':bluff?(['pine','flag','larch','gorse','flag','pine','copse','larch'][(y+Math.floor(b*3)+x*3)&7]):h<.47?'oak':h<.71?'copse':h<.91?'ash':'gorse';
     const tree=id in rootOffset,rock=!tree;
     let w,hgt;
     if(id==='larch'){w=1.54+.28*h;hgt=1.68+.31*b}
     else if(id==='wall'){w=1.17;hgt=.65}
     else if(id==='prop'||id==='crag'){w=1.17+.24*b;hgt=1.32+.32*b}
     else if(id==='heather'){w=1.41;hgt=1.03}
     else if(braces){w=1.87;hgt=1.31}
     else if(split){w=1.14;hgt=.94}
     else if(rock){w=1.34;hgt=.85+.21*b}
     else if(id==='gorse'){w=1.37+.27*h;hgt=w*.74}
     else{
      w=outer?2.53+.51*b:bluff?1.76+.52*b:1.88+.73*b;
      if(low)w=1.39+.26*b;
      if((x===34&&y===10)||(x===25&&y===9))w=1.53;
      hgt=w*(id==='flag'?.87:id==='pine'?.84:id==='ash'?1.05:.99)
     }
     const shift=tree?rootOffset[id]*w:(b-.5)*.19;
     add(x,y,.948,()=>{
      const tilt=tree?wind(x,y,ms)*.015:0;
      this.screened(c,x,y,actors,shift-w*.5-.06,-hgt-.08,w+.14,hgt+.21,g=>{
       g.save();g.transform(1,0,-tilt,1,0,0);stamp(g,id,shift,-.044,w,hgt);g.restore();
       if(!outer&&!braces)stamp(g,rock&&h>.55?'shale':'clover',-.18,.029,.54,.26)
      })
     });
    }else if(k==='#'){
     const hero=standing[[x,y].join(',')], [key,w,height,d]=hero||['slab',1.24,1.02+.10*h,0];
     add(x,y,.917,()=>this.screened(c,x,y,actors,d-w*.5,-height-.03,w,height+.1,g=>{
      if(x===38){g.save();g.scale(-1,1);stamp(g,key,-d,-.026,w,height);g.restore()}
      else stamp(g,key,d,-.033,w,height);
      stamp(g,'shale',d-.165,.015,w*.59,.28);
     }))
    }else if(k==='v'){
     add(x,y,.955,()=>{
      const l=get(x-1,y)==='v',r=get(x+1,y)==='v';
      if(x%2){c.save();c.scale(-1,1);stamp(c,'lip',0,-.04,1.04,.87);c.restore()}
      else stamp(c,'lip',0,-.04,1.04,.87);
      if(h>.48)stamp(c,'rye',.12,-.594,.57,.27);
      if(!l)stamp(c,'shale',-.356,.012,.52,.28);
      if(!r)stamp(c,'clover',.39,.015,.39,.20);
     })
    }else if(k==='A'){
     add(x,y,.94,()=>this.screened(c,x,y,actors,-.93,-1.46,1.85,1.56,g=>{
      stamp(g,y===15?'sunTent':'seaTent',0,-.01,1.72,1.49)
     }))
    }else if(k==='S'){
     add(x,y,.92,()=>{
      stamp(c,'post',0,0,.84,1.08);
      c.fillStyle='#4a2b1c';c.textAlign='center';c.textBaseline='middle';c.scale(1/n,1/n);
      c.font='bold '+Math.max(7,Math.round(n*.118))+'px monospace';
      c.fillText(x===37?flags.ring:x===35?flags.bluff:x===33?flags.overlook:flags.pass,.008*n,-.797*n,.68*n)
     })
    }else if(k==='F'){
     const vertical=(get(x,y-1)==='F'||get(x,y+1)==='F')&&get(x+1,y)!=='F'&&get(x-1,y)!=='F';
     add(x,y,.933,()=>{
      if(vertical){c.translate(0,-.56);c.rotate(Math.PI*.5);stamp(c,'rail',0,.256,1.12,.57)}
      else stamp(c,'rail',0,.008,1.17,.65+.056*h)
     })
    }else if(k==='Y'){
     add(x,y,.94,()=>{
      stamp(c,'lamp',0,0,.46,1.28);
      glow(c,-.011,-.96,.58,'255,188,61',.31+.09*Math.sin(ms*.0044+x))
     })
    }else if(k==='e'){
     add(x,y,.99,()=>this.fire(c,ms))
    }
   }
  }
 }
 fire(c,ms){
  stamp(c,'hearth',0,.02,1.33,.764);
  const w=.9+.14*wind(7,16,ms);
  glow(c,.014,-.442,.88,'255,126,35',.57*w);
  for(let k=0;k<7;k++){
   const t=(ms/(620+k*23)+.784*k)%1;
   const x=Math.sin(k*4.71)*.17*(1-t),y=-.272-Math.sin(3*k)*.057;
   c.save();c.globalAlpha*=1-t*.83;c.translate(x+t*.08,y-.4*t);c.scale(1-t*.55,1-t*.39);
   const rise=.55+.17*Math.sin(ms*.011+4*k);
   c.fillStyle=k%2?'#ff8224':'#ffd740';c.beginPath();c.moveTo(-.17,0);c.bezierCurveTo(-.25,-.22,.042,-.29,.18*w,-rise);c.bezierCurveTo(.10,-.27,.35,-.12,.095,0);c.fill();
   oval(c,0,-.147,.082,.135,'#fff195');c.restore()
  }
  for(let k=0;k<11;k++){
   const t=(ms/3970+k*.388)%1,x=.11+1.24*t+.087*Math.sin(11*t+k*.014);
   const a=Math.sin(t*3.14);
   glow(c,x,-.85-t*1.19,.17+t*.29,'217,211,191',.43*a);
   oval(c,x*.65-.09,-.36-t*1.19,.014,.025,'rgba(255,217,90,'+a+')')
  }
 }
 screened(c,x,y,actors,l,t,w,h,paint){
  // Reveal only the portion over a character. Keep contact points solid.
  let covers=[];
  for(const a of actors){
   const dx=a.x-x,dy=a.y-y;
   if(dy>.015||dy<t-.37||dx<l-.35||dx>l+w+.35)continue;
   if(a.npc?.portal||a.npc?.moon)continue;
   covers.push([dx,dy-(a.follower?.55:.65)]);
  }
  if(!covers.length){paint(c);return}
  const n=this.unit,W=Math.ceil((w+.18)*n),H=Math.ceil((h+.25)*n);
  const cv=this.mask??(this.mask=document.createElement('canvas'));
  if(cv.width<W||cv.height<H){cv.width=Math.max(cv.width,W);cv.height=Math.max(cv.height,H)}
  const g=cv.getContext('2d');g.clearRect(0,0,W,H);g.save();g.scale(n,n);g.translate(-l+.09,-t+.11);
  paint(g);g.globalCompositeOperation='destination-out';
  for(const [xx,yy] of covers){
   g.save();g.translate(xx,yy);g.scale(.73,1.02);
   const a=g.createRadialGradient(0,0,.22,0,0,1);
   a.addColorStop(0,'rgba(0,0,0,.95)');a.addColorStop(.55,'rgba(0,0,0,.81)');a.addColorStop(1,'rgba(0,0,0,0)');
   g.fillStyle=a;g.fillRect(-1,-1,2,2);g.restore()
  }
  g.restore();c.drawImage(cv,0,0,W,H,l-.09,t-.11,W/n,H/n);
 }

 // Keep the host light pass and warm the ground close to the embers.
 lights(out){
  const {unit:n,step:m,ms,left,up,lo,hi,top,bottom}=this.frame;
  if(lo>11||hi<4||top>20||bottom<13)return;
  out.push({x:7.58*n-left,y:16.61*m-up,r:n*(2.83+.086*Math.sin(ms*.009)),a:.392+.048*Math.cos(ms*.014),warm:'255,141,49',bloom:.099})
 }
 shade(source){
  // Soften the game's square contact-shadow corners once per sun key. Keep its native grid.
  if(this.baked?.src===source)return this.baked.cv;
  const cv=document.createElement('canvas');cv.width=source.width;cv.height=source.height;
  const g=cv.getContext('2d');
  g.filter='blur('+Math.max(1,Math.round(this.unit*.071))+'px)';
  g.drawImage(source,0,0);this.baked={src:source,cv};return cv
 }
 canopy(){
  if(this.topSheet)return this.topSheet;
  const n=this.unit,cv=document.createElement('canvas');cv.width=n*8;cv.height=Math.ceil(n*1.37);
  const p=cv.getContext('2d');p.scale(n,n);
  for(let i=0;i<10;i++){
   p.save();p.translate(.25+i*.847,-.553-.18*hash(i,5));p.rotate(Math.PI);stamp(p,i%3===0?'ash':'oak',0,0,2.05,1.24);p.restore()
  }
  p.globalCompositeOperation='source-atop';p.fillStyle='#12332c96';p.fillRect(0,0,8,1.37);
  this.topSheet=cv;return cv
 }
}
})(window);
