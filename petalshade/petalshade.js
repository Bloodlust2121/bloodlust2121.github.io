// Petalshade • seasonal town scenery for the existing game. All positions use map tiles.
(function installPetalshade(root){
'use strict';
const here=new URL('.',document.currentScript?.src||document.baseURI);
const enabled=new URLSearchParams(location.search).get('petalshade')!=='0';
/* Scenery-cache instrumentation (Dec 31 2026): resets, scene
 * creations, terrain builds, cache hits/misses and targeted
 * invalidations, read by the host's perf probe. reset() is
 * disposal only; overlay changes go through invalidate(). */
const counters={resets:0,scenes:0,builds:0,hits:0,misses:0,invalidated:0};
const api=root.Petalshade={version:'1.0',ready:false,failed:false,begin,preload,reset,release,invalidate,
 counters:()=>({...counters,cached:active?.tiles?active.tiles.size:0}),
 stats:()=>active?(active.room?'room':active.tiles.size+'/'+active.limit):'original'};
let loading,art,meta,active,denied;
const files={};
const design=[
 // sprite, left edge, top row, width, doorway, destination, plaque
 ['lab',16,3,7,19,'lab','WREN LAB'],
 ['home',3,6,6,6,'home',''],
 ['rosa',17,8,7,20,'petalshade-house',''],
 ['cottage',27,15,6,30,'petalshade-cottage',''],
 ['hall',17,14,7,20,'petalshade-abilityhall','ABILITY HALL']
];
const buildings=design.map(([sprite,x,y,w,dx,to,label])=>({sprite,x,y,w,dx,to,label,dy:y+2}));
const groundKinds=new Set([...".,TFSY%eAgnfBHIDWP"]);
const props=new Set([...'TFSY%eAn']);
const interiorIds=new Set(buildings.map(b=>b.to));
// Test the host geometry once on entry. Changed walls or doors keep the stock renderer.
const expected={"petalshade":54388768,"lab":581657310,"home":3395324577,"petalshade-house":3395324577,"petalshade-cottage":3395324577,"petalshade-abilityhall":3110592198};
function signature(rows){
 let h=5381;for(const row of rows)for(let i=0;i<row.length;i++)h=(Math.imul(h,33)^row.charCodeAt(i))>>>0;return h
}
const hash=(x,y,s=17)=>{
 let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(s,97531);
 h=Math.imul(h^(h>>>13),1274126177);
 return ((h^(h>>>16))>>>0)/4294967296;
};

/* Phase 2 (WS8): sheets decode through createImageBitmap — off
 * the main thread where the platform supports it — with the
 * original Image+decode path as the fallback. A failed decode
 * still fails the whole preload, so the arrival cover's retry
 * and the stock-renderer fallback behave exactly as before. */
async function decodeSheet(url){
 if(typeof createImageBitmap==='function'){
  try{
   const res=await fetch(url);
   if(!res.ok)throw Error('HTTP '+res.status);
   return await createImageBitmap(await res.blob());
  }catch(_){/* fall through to the Image path */}
 }
 const im=new Image();im.src=url;await im.decode();return im;
}
function preload(){
 if(!enabled)return;
 cancelRelease();
 if(loading)return loading;
 return loading=(async()=>{
  const response=await fetch(new URL('atlas.json',here));
  if(!response.ok)throw Error('Missing atlas');
  meta=await response.json();
  const paths=new Set([...Object.values(meta.frames).map(f=>f.file),...Object.values(meta.textures)]);
  await Promise.all([...paths].map(async f=>{
   if(!/^[a-z]+\.webp$/.test(f))throw Error('Unexpected asset name');
   files[f]=await decodeSheet(new URL(f,here).href);
  }));
  art=meta.frames;
  for(const name of ["lab","home","rosa","cottage","hall","stable","cherry","pear","apple","willow","fountain","mail","lamp","sign","climbing","cosmos","blue","barrel","hay","rush","lily","wind","science","books","orrery","window","bed","hearth","tea","potting","craft","tome","scope","glass","seedling","fern","stars","daisies","oak","fence","bench","tent","fire","roses","lavender","hedge","tulips"]){
   const f=art[name],im=files[f.file];
   if(f.x<0||f.y<0||!f.w||!f.h||f.x+f.w>im.width||f.y+f.h>im.height)throw Error('Bad frame '+name);
  }
  api.ready=true;
 })().catch(error=>{api.failed=true;console.warn('Petalshade assets unavailable, using original scenery.',error)});
}
function reset(){counters.resets++;if(active?.tiles)active.tiles.clear();active=null;denied=null}
/* Targeted invalidation: drop ONLY the cached chunks intersecting
 * the given "x,y" tiles; scene and other chunks survive. Room
 * scenes bake a single canvas (no chunk cache), so for them this
 * is a no-op — their pixels never depended on overlay state. */
function invalidate(tiles){
 if(!active||active.room||!tiles?.length)return;
 for(const t of tiles){
  const [x,y]=t.split(',').map(Number);
  if(!Number.isFinite(x)||!Number.isFinite(y))continue;
  if(active.tiles.delete(Math.floor(x/EDGE)+128*Math.floor(y/EDGE)))counters.invalidated++;
 }
}
/* Phase 2 (WS6): deferred zone-exit release. The host calls
 * release() when another zone starts; the decoded sheets — the
 * large resident cost of a visited zone — are dropped 30 s
 * later unless the zone is re-entered first (preload cancels
 * the timer), so stepping into a shop and back never pays a
 * re-decode, while a zone left behind stops holding its sheets
 * for the rest of the session. Re-entry re-runs preload()
 * behind the arrival cover, exactly like a first visit. */
let releaseTimer=0;
function release(){
 if(releaseTimer||!api.ready)return;
 releaseTimer=setTimeout(()=>{
  releaseTimer=0;reset();
  for(const k of Object.keys(files))delete files[k];
  art=null;meta=null;loading=null;api.ready=false;
 },30000);
}
function cancelRelease(){if(releaseTimer){clearTimeout(releaseTimer);releaseTimer=0}}

api.retry=()=>{reset();if(api.failed){loading=null;api.ready=false;api.failed=false}return preload()};
function verify(map){
 if(!map.warps||signature(map.tiles)!==expected[map.id])return false;
 if(map.id==='petalshade')return !map.indoor&&buildings.every(b=>
  map.tiles[b.dy][b.dx]==='D'&&map.warps.some(w=>w.x===b.dx&&w.y===b.dy&&w.to===b.to));
 return map.indoor&&map.warps.some(w=>w.to==='petalshade'&&map.tiles[w.y]?.[w.x]==='D')
}
function begin(scene){
 if(!enabled||api.failed)return null;
 const map=scene.map;
 if(map.id!=='petalshade'&&!interiorIds.has(map.id)){
  if(active)reset();return null
 }
 if(!api.ready){preload();return null}
 cancelRelease();
 if(denied===map.tiles)return null;
 if(active?.layout!==map.tiles||active?.id!==map.id||active?.unit!==scene.unit){
  reset();
  if(!verify(map)){denied=map.tiles;console.warn('Petalshade layout changed. Retaining original scenery for '+map.id);return null}
  active=map.indoor?new Room(map,scene.unit):new Town(map,scene.unit);
  counters.scenes++;
  active.id=map.id;
 }
 active.frame=scene;
 return active;
}
function blit(ctx,id,x,y,w,h){
 const f=art[id];
 ctx.drawImage(files[f.file],f.x,f.y,f.w,f.h,x,y,w,h);
}
function stamp(ctx,id,x,y,w,h){
 const f=art[id];h=h??w*f.h/f.w;
 blit(ctx,id,x-w*.5,y-h,w,h)
}
function shadow(c,x,y,w,h,amt=.32){
 c.save();c.translate(x,y);c.scale(w,h);
 const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'rgba(6,28,31,'+amt+')');g.addColorStop(1,'rgba(7,27,34,0)');
 c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
}
function glow(c,x,y,r,col,amount){
 const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba('+col+','+amount+')');g.addColorStop(1,'rgba('+col+',0)');
 c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}
function dot(c,x,y,r,fill){c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
function blossom(c,x,y,s){
 c.save();c.translate(x,y);c.scale(s,s);
 for(let [r,col] of [[1,'#997255'],[.964,'#ffdd9d'],[.887,'#508278'],[.845,'#eed7a8'],[.815,'#d9ad7f'],[.79,'#f3cfac']])dot(c,0,0,r,col);
 for(let i=0;i<40;i++){c.rotate(Math.PI/20);dot(c,0,.925,i%4?.012:.026,'#81584d')}
 c.save();
 for(let j=0;j<5;j++){
  c.rotate(Math.PI*.4);c.save();c.translate(0,-.62);c.rotate(.47);
  c.beginPath();c.moveTo(0,-.14);c.quadraticCurveTo(.18,-.05,0,.13);c.quadraticCurveTo(-.18,-.04,0,-.14);c.fillStyle='#528572';c.fill();c.restore()
  c.lineWidth=.026;c.strokeStyle='#94464e';c.fillStyle='#ea8486';c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-.52,-.63,-.18,-.9,0,-.66);c.bezierCurveTo(.18,-.9,.52,-.63,0,0);c.fill();c.stroke();
  c.beginPath();c.moveTo(0,-.09);c.quadraticCurveTo(-.12,-.32,0,-.58);c.quadraticCurveTo(.12,-.32,0,-.09);c.fillStyle='#ffd9b0';c.fill();
  dot(c,0,-.28,.037,'#985240')
 }
 c.restore();dot(c,0,0,.174,'#ab643c');dot(c,0,0,.145,'#ffd768');dot(c,0,0,.092,'#dc8750');c.restore();
}
// Add a few groups of fallen petals, with deterministic world-space seeds.
function petals(p,x,y,q){
 for(let j=0;j<q;j++){
  const a=hash(x,y,640+j),b=hash(x,y,710+j);p.save();p.translate(x+a,y+b);p.rotate(j*a*6);
  p.fillStyle='rgba(100,31,49,.2)';p.beginPath();p.ellipse(0,.019,.054,.029,0,0,7);p.fill();
  p.fillStyle=b>.6?'#fff2db':a<.35?'#f69ca2':'#ffd3da';p.beginPath();p.ellipse(0,0,.046,.023,0,0,7);p.fill();p.restore()
 }
}
const orchard=[
 [11,9,'cherry',3.32,3.11,-.69],[14,9,'pear',2.88,2.86,.66],
 [11,15,'apple',2.81,2.59,-.68],[14,15,'cherry',2.84,2.22,.73],
 [8,3,'apple',2.51,2.42,-.71],[11,2,'cherry',2.45,2.37,-.37],
 [25,6,'pear',2.24,2.22,-.16],[25,11,'cherry',2.71,2.54,-.36],
 [33,2,'willow',3.09,2.85,.38],[34,9,'cherry',2.98,2.63,-.56],
 [27,14,'pear',2.28,2.2,-.32],[32,14,'apple',2.4,2.13,.58],
 [1,9,'cherry',3.56,3.02,.45],[25,17,'apple',2.49,2.62,-.39],
 [4,17,'cherry',2.75,2.39,.02],[25,2,'cherry',2.72,2.62,-.45]
];
const treeTile=new Set(orchard.map(([x,y])=>x+128*y));
const EDGE=4;
class Town{
 constructor(map,unit){
  this.layout=map.tiles;this.unit=unit;this.room=false;this.tiles=new Map();
  this.road=(x,y)=>this.layout[y]?.[x]===','||this.layout[y]?.[x]==='D';
  this.limit=12;
  this.hits=0;this.misses=0;
 }
 // The cache key includes absolute world chunk indices, so revisits align.
 chunk(u,v){
  const key=u+128*v;
  const past=this.tiles.get(key);
  if(past){this.hits++;counters.hits++;this.tiles.delete(key);this.tiles.set(key,past);return past}
  this.misses++;counters.misses++;counters.builds++;
  const c=document.createElement('canvas'),n=this.unit,ox=u*EDGE,oy=v*EDGE;
  c.width=c.height=EDGE*n;
  const p=c.getContext('2d',{alpha:false});p.scale(n,n);p.translate(-ox,-oy);
  p.imageSmoothingEnabled=true;
  // Reflect neighboring copies so the first and last sample agree at the join.
  const repeat=(src,size)=>{
   for(let j=Math.floor(oy/size);j<Math.ceil((oy+EDGE)/size);j++)
    for(let i=Math.floor(ox/size);i<Math.ceil((ox+EDGE)/size);i++){
     p.save();p.translate((i+(i&1))*size,(j+(j&1))*size);p.scale(i&1?-1:1,j&1?-1:1);
     p.drawImage(src,0,0,size,size);p.restore();
    }
  };
  repeat(files[meta.textures.moss],7);
  p.fillStyle='rgba(76,143,88,.17)';p.fillRect(ox,oy,EDGE,EDGE);
  const each=fn=>{for(let y=oy-1;y<=oy+EDGE;y++)for(let x=ox-1;x<=ox+EDGE;x++)fn(x,y,this.layout[y]?.[x])};
  const road=this.road;
  // Only touching road cells merge. Keep all original widths and exits.
  const outline=new Path2D(),boundaries=[];
  each((x,y,k)=>{
   if(!road(x,y))return;
   const l=road(x-1,y),r=road(x+1,y),t=road(x,y-1),b=road(x,y+1);
   const d=.165;
   outline.roundRect(x-(l?.05:0),y-(t?.05:0),1+(l?.05:0)+(r?.05:0),1+(t?.05:0)+(b?.05:0),[l||t?0:d,r||t?0:d,r||b?0:d,l||b?0:d]);
   if(!l)boundaries.push([x,y,0,1,1,0]);if(!r)boundaries.push([x+1,y,0,1,-1,0]);
   if(!t)boundaries.push([x,y,1,0,0,1]);if(!b)boundaries.push([x,y+1,1,0,0,-1]);
  });
  p.save();p.clip(outline);repeat(files[meta.textures.stone],5);
  p.fillStyle='rgba(245,220,152,.07)';p.fillRect(ox,oy,EDGE,EDGE);
  if(ox<15&&ox+EDGE>11&&oy<14&&oy+EDGE>10)blossom(p,13,12,1.00);
  for(const [x,y,s,t,a,b] of boundaries){
   const g=p.createLinearGradient(x,y,x+a*.21,y+b*.21);
   g.addColorStop(0,'rgba(65,53,31,.60)');g.addColorStop(.32,'rgba(106,85,54,.25)');g.addColorStop(1,'rgba(105,78,45,0)');
   p.fillStyle=g;p.fillRect(x,y,s+a*.21,t+b*.21);
  }
  p.restore();
  for(const [x,y,s,t,a,b] of boundaries){
   for(let r=0;r<6;r++){
    const h=hash(x+10*r,y,523+s*97);if(h<.20)continue;
    const v=(r+.6*h)/6,xx=x+v*s,yy=y+v*t;
    shadow(p,xx,yy,.115,.063,.37);
    stamp(p,h<.40?'stars':'fern',xx-.015*a,yy+.06-.018*b,.09+h*.126,.068+h*.083);
   }
  }
  each((x,y,k)=>{
   if(k==='.'||k===','||k==='f'){
    const fall=hash(x,y,23);
    if(fall>.78||x>8&&x<17&&y>7&&y<16)petals(p,x,y,fall>.68?4:1)
   }
   if(k==='.'||k==='f'){
    const s=hash(x,y,52);
    if(s>.47)stamp(p,s>.88?'stars':'fern',x+.12+hash(x,y,123)*.65,y+.28+hash(x,y,73)*.62,.26+s*.18,.14+s*.081);
    if(k==='f'||(s>.74&&(x===15||x===2||x===33)))this.flowers(p,x,y);
    if((y===9&&x>=3&&x<=8&&x!==6)||(y===11&&x>=17&&x<=23&&x!==20)||(y===18&&x>=27&&x<=32&&x!==30)||(x>=16&&x<23&&y===6&&x!==19)){
     stamp(p,x>16&&y===11?'roses':x>=20?'blue':s>.42?'cosmos':'daisies',x+.46,y+.43,.62+s*.26,.39+s*.23);
     stamp(p,'fern',x+.76,y+.47,.36,.21)
    }
    if((x===14||x===11)&&y>2&&y<9&&s>.37)this.flowers(p,x,y);
    if(y===11&&x===9||y===11&&x===10||x===9&&y===13||x===15&&y===13||x===24&&y===9||x===16&&y===11){
     stamp(p,s>.5?'cosmos':'blue',x+.4,y+.82,.64,.53);stamp(p,'stars',x+.68,y+.94,.45,.32)
    }
   }
   if(k==='g')shadow(p,x+.5,y+.63,.81,.53,.67);
   if(k==='T'){shadow(p,x+.55,y+.87,.94,.43,.48);stamp(p,'fern',x+.24,y+.95,.52,.33)}
   if(k==='A'||k==='e'){shadow(p,x+.5,y+.8,.83,.46,.42)}
   if('FSnY'.includes(k||'?'))shadow(p,x+.53,y+.88,.61,.16,.53);
   if(x===11&&y===11)shadow(p,x+.41,y+.79,.95,.31,.62);
  });
  for(const [x,y,id,w,h,dx] of orchard)if(x+4>ox&&x-3<ox+EDGE&&y+3>oy&&y-3<oy+EDGE){
   shadow(p,x+.49+dx,y+.82,w*.66,h*.31,.48);
   if(id==='cherry'||id==='pear')petals(p,x+Math.round(dx),y,10)
  }
  if(this.tiles.size>=this.limit)this.tiles.delete(this.tiles.keys().next().value);
  this.tiles.set(key,c);return c
 }
 flowers(p,x,y){
  const a=hash(x,y,12),b=hash(x,y,18);
  const kinds=x<8?['cosmos','daisies','tulips','cosmos']:['blue','cosmos','stars','lavender','daisies'];
  const kind=kinds[Math.floor(a*kinds.length)],size=.42+.31*b;
  const fx=x+.44+(hash(x,y,90)-.5)*.27,fy=y+.71+(a-.5)*.32;
  shadow(p,fx,fy,.39,.19,.52);stamp(p,kind,fx,fy,size,size*.76);
  if(b>.17)stamp(p,a<.5?'stars':'fern',fx+.22,fy+.05,size*.64,size*.40);
  if(a>.43)stamp(p,kinds[(x+y)%kinds.length],fx+.33,y+.96,size*.50,size*.38)
 }
 ground(c,jt,F){
  const {lo,hi,top,bottom,unit:n,step:m,ms}=this.frame;
  // Ground is flat. Invert the actual viewport, with a gutter for projection strips.
  // Upright objects keep larger bounds to allow for roofs and crowns.
  const [x0,x1,y0,y1]=this.frame.visible||[lo,hi,top,bottom];
  const startX=Math.floor((x0-.18)/EDGE),startY=Math.floor((y0-.18)/EDGE);
  const endX=Math.floor((x1+.18)/EDGE),endY=Math.floor((y1+.18)/EDGE);
  // Reserve one working set at this zoom. This prevents eviction while the camera is still.
  const need=(endX-startX+1)*(endY-startY+1);
  this.limit=Math.max(this.limit,need+4);
  c.save();c.imageSmoothingEnabled=true;
  for(let y=startY;y<=endY;y++)for(let x=startX;x<=endX;x++){
   const tx=x*EDGE*n-jt,ty=y*EDGE*m-F;
   if(tx>=c.canvas.width||ty>=c.canvas.height||tx+EDGE*n<=0||ty+EDGE*m<=0)continue;
   c.drawImage(this.chunk(x,y),tx,ty,EDGE*n,EDGE*m);
  }
  const {get}=this.frame;
  c.translate(-jt,-F);c.scale(n,m);
  for(let y=Math.max(top,0);y<=Math.min(bottom,19);y++)for(let x=Math.max(lo,0);x<=Math.min(hi,34);x++){
   if(x<x0-1||x>x1+1||y<y0-1||y>y1+1||get(x,y)!=='g')continue;
   for(let i=0;i<3;i++){
    const off=Math.sin(ms*.0018+x*.71+y*.33+i*.3);
    const X=x+.16+i*.34+off*.032,Y=y+.84+(i===1?-.14:.04);
    stamp(c,i===1?'fern':'seedling',X,Y,.53,.51+off*.028);
    stamp(c,'fern',X-.01,Y+.09,.45,.27);
   }
  }
  if(x1>27&&y0<6.3&&y1>2.7)this.pond(c,ms);
  c.restore()
 }
 pond(c,ms){
  // Ground only. Host water glints and weather reflections composite afterwards.
  c.save();c.beginPath();c.roundRect(29,3,4,3,[.07,.42,.32,.07]);c.clip();
  const deep=c.createRadialGradient(30.75,4.43,.25,30.75,4.43,2.25);
  deep.addColorStop(0,'#126386');deep.addColorStop(.55,'#1b92a2');deep.addColorStop(1,'#65b79c');
  c.fillStyle=deep;c.fillRect(29,3,4,3);
  for(let i=0;i<52;i++){
   const x=29.11+hash(i,22)*3.73,y=3.12+hash(8,i)*2.68;
   c.fillStyle='rgba(135,240,217,'+(.13+.08*Math.sin(ms*.002+i))+')';
   c.fillRect(x+Math.cos(ms/1234+i)*.09,y,.05+hash(i,44)*.27,.019)
  }
  c.strokeStyle='#b0ebe5';c.lineWidth=.013;
  for(let i=0;i<3;i++){
   const u=(ms/4400+i*.384)%1;
   c.save();c.globalAlpha*=.56*Math.sin(u*Math.PI);c.beginPath();c.ellipse(29.7+i*.91,4+.84*(i%2),u*.56,.25*u,0,0,7);c.stroke();c.restore()
  }
  for(const [x,y,w] of [[31.74,3.72,.54],[32.49,4.14,.34],[29.55,5.69,.51],[30.2,5.86,.31]])stamp(c,'lily',x,y+Math.sin(x+ms/986)*.024,w,w*.55);
  c.restore();
  for(let i=0;i<18;i++){
   let x=29.13+(i%6)*.68,y=i<6?3.03:i<12?6:3.13+(i%6)*.54;
   if(i>=12)x=32.97;
   stamp(c,i%4===1?'rush':'fern',x,y+.078,i%4===1?.54:.42,i%4===1?.46:.27)
  }
  for(let j=0;j<3;j++)for(let i=0;i<5;i++){
   const yy=3+j+i*.2;
   c.fillStyle='#493124';c.fillRect(28.01,yy,.986,.204);
   c.fillStyle=i%2?'#986238':'#b47e48';c.fillRect(28.03,yy+.008,.94,.165);
   c.fillStyle='#dda869';c.fillRect(28.03,yy+.008,.94,.023);
   for(const t of [28.13,28.88])dot(c,t,yy+.084,.019,'#693d2d')
  }
 }
 covers(k){return groundKinds.has(k)}
 replaces(k,x,y){
  return props.has(k)||k==='P'||buildings.some(b=>x>=b.x&&x<b.x+b.w&&y>=b.y&&y<=b.dy)
 }
 queue(list,project,c,actors){
  const {lo,hi,top,bottom,unit:n,step:m,left,up,get,ms}=this.frame;
  const [x0,x1,y0,y1]=this.frame.visible||[lo,hi,top,bottom];
  const add=(x,y,depth,fn)=>list.push({sortY:y+depth,draw:project(x,y,()=>{
   c.save();c.imageSmoothingEnabled=true;c.translate((x+.5)*n-left,(y+1)*m-up);c.scale(n,n);fn();c.restore()
  })});
  // One entire facade at its front door, even if its anchor is just outside the view.
  for(const b of buildings){
   if(b.x>hi+1||b.x+b.w<lo-1||b.dy<top-1||b.y>bottom+2)continue;
   add(b.dx,b.dy,.64,()=>this.house(c,b,actors))
  }
  // The stable occupies the back rail of the existing paddock. No extra warp.
  if(x0<13&&x1>7&&y0<3.5){
   add(9,2,.70,()=>{shadow(c,.48,0,2.62,.33,.65);stamp(c,'stable',.50,-.07,4.30,2.22);stamp(c,'hay',-.75,0,.59,.44)})
  }
  for(const [x,y,id,w,h,dx] of orchard){
   if(x<x0-3||x>x1+3||y<y0-2||y>y1+4)continue;
   add(x,y,.79,()=>{
    this.screened(c,x,y,actors,dx-w*.5,-h-.24,w,h+.25,g=>{stamp(g,id,dx,-.17,w,h);stamp(g,'stars',dx+.1,-.06,.64,.25)});
   })
  }
  for(let y=top;y<=bottom+2;y++)for(let x=lo-1;x<=hi+1;x++){
   if(x<x0-3||x>x1+3||y<y0-2||y>y1+4)continue;
   const k=get(x,y);
   if(!props.has(k))continue;
   if(k==='T'){
    const outer=x<=0||x>=34||y<=0||y>=19;
    if(treeTile.has(x+128*y)||((x<0||x>34||y<0||y>19)&&((x+y)&1)))continue;
    const h=hash(x,y,83),r=hash(x,y,92);
    const id=outer?h<.13?'cherry':h<.34?'pear':h<.45?'apple':'oak':h<.14?'cherry':h<.33?'pear':'oak';
    const height=outer?(y>=19?1.35+r*.37:2.13+r*.60):1.68+.51*r;
    const w=height*(id==='oak'?.99:1.13);
    add(x,y,.99,()=>{
     this.screened(c,x,y,actors,-w*.5,-height,w,height,(g)=>{
      stamp(g,id,0,-.05,w,height);
      if(!outer)stamp(g,h>.63?'stars':'fern',-.23,-.015,.40,.23)
     })
    });continue
   }
   if(k==='S'&&x===11&&y===11)continue;
   if(k==='F'&&y===2&&x>=8&&x<=11)continue;
   add(x,y,.98,()=>this.object(c,k,x,y,get,ms))
  }
  // Decorative pieces are kept clear of the interaction anchor.
  const prop=(x,y,id,dx,dy,w,h)=>{
   if(x<x0-2||x>x1+2||y<y0-1||y>y1+3)return;
   add(x,y,.78,()=>this.screened(c,x,y,actors,dx-w/2,dy-h,w,h,g=>{
    shadow(g,dx,dy,w*.67,h*.16,.56);stamp(g,id,dx,dy,w,h)
   }))
  };
  prop(8,8,'mail',.48,.12,.37,.73);prop(27,14,'barrel',-.26,.03,.68,.56);
  prop(11,5,'hay',-.12,-.05,.64,.51);prop(28,2,'wind',-.72,-.03,1.27,1.59);
  prop(25,9,'climbing',.37,-.01,1.17,.61);prop(2,9,'climbing',.26,-.03,1.51,.66);
  const front=x0<12&&x1>8&&y0<13&&y1>9;
  if(front)add(11,11,.91,()=>this.screened(c,11,11,actors,-.91,-1.54,1.65,1.63,g=>{
   stamp(g,'fountain',-.073,-.059,1.50,1.48);
   g.save();g.scale(1/n,1/n);g.translate(-.073*n,-.205*n);
   for(const [col,p] of [['#482023',0],['#f7bd67',.017],['#23564d',.034]]){
    g.beginPath();g.roundRect((-.54+p)*n,(-.138+p)*n,(1.08-2*p)*n,(.276-2*p)*n,.045*n);g.fillStyle=col;g.fill()
   }
   g.fillStyle='#fff3d0';g.textAlign='center';g.textBaseline='middle';g.font='bold '+Math.round(.147*n)+'px monospace';g.fillText('PETALSHADE',0,.008*n,n*.90);g.restore();
   for(let i=0;i<7;i++){
    const q=(ms/750+i*.17)%1;
    dot(g,-.073+Math.cos(q*6.28+i*2)*.43,-.75-.35*Math.sin(q*3.14159),.021,'#efffff')
   }
  }));
  // Loose windblown petals. Positions are calculated in map space, never tied to screen width.
  for(const [x,y,id,w,h,dx] of orchard){
   if(x<x0-4||x>x1+3||y<y0-3||y>y1+5||(id!=='cherry'&&id!=='pear'))continue;
   add(x,y,1.04,()=>{
    for(let i=0;i<10;i++){
     const q=(ms/(4960+148*i)+hash(x+i,y,19))%1;
     c.save();c.globalAlpha*=Math.sin(q*Math.PI)*.91;
     c.translate(dx+(i-4.5)*.30+Math.sin(q*7+i)*.35+1.12*q,-h*.8+(h+1.27)*q);
     c.rotate(i+q*4.52);c.fillStyle=i%2&&id==='cherry'?'#ffabc6':'#ffefd8';
     c.beginPath();c.ellipse(0,0,.054,.023,0,0,7);c.fill();c.restore()
    }
   })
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
 house(c,b,actors){
  const l=b.x-b.dx-.5,w=b.w,h=b.sprite==='lab'?3.64:b.sprite==='hall'?3.49:3.17;
  const n=this.unit, f=art[b.sprite];
  shadow(c,l+w/2,.018,w*.67,.34,.68);
  this.screened(c,b.dx,b.dy,actors,l,-h,w,h,g=>{
   // Piecewise fit on each side of the doorway. Never move a warp.
   const src=Math.round(f.door*f.w),height=h/f.foot;
   g.drawImage(files[f.file],f.x,f.y,src,f.h,l,-h,-l+.004,height);
   g.drawImage(files[f.file],f.x+src,f.y,f.w-src,f.h,0,-h,w+l,height);
   if(b.label){
    const ww=b.label==='ABILITY HALL'?2.54:1.84;
    const y=b.sprite==='lab'?-1.33:-1.76;
    g.save();g.translate(0,y);g.scale(1/n,1/n);
    const rect=(a,fill)=>{g.fillStyle=fill;g.beginPath();g.roundRect((-ww*.5+a)*n,(-.183+a)*n,(ww-2*a)*n,(.366-2*a)*n,Math.max(1,n*.058));g.fill()};
    rect(0,'#422619');rect(.019,'#f5ca7a');rect(.037,b.sprite==='hall'?'#423066':'#134c4b');
    g.fillStyle='#fff3c7';g.textAlign='center';g.textBaseline='middle';
    g.font='bold '+Math.round(n*.161)+'px "Press Start 2P", monospace';g.fillText(b.label,0,n*.018,(ww-.19)*n);
    for(const s of [-1,1])dot(g,s*(ww*.5-.089)*n,0,n*.019,'#f6cd6c');
    g.restore()
   }
  })
 }
 object(c,k,x,y,get,ms){
  const h=hash(x,y);
  if(k==='S'){
   const txt=y===13?'LAB →':x===26&&y===11?'PETAL PARK':x===28?'FLIGHTS':y===7?'CAMP':y===6?'STABLES':'HALL';
   const w=txt.length>7?1.27:1.06;stamp(c,'sign',0,0,w,1.016);
   const n=this.unit;c.save();c.scale(1/n,1/n);
   c.font='bold '+Math.round(.132*n)+'px monospace';c.textAlign='center';c.textBaseline='middle';
   c.fillStyle='#381b12';c.fillText(txt,.046*n,-.644*n,n*w*.72);
   c.fillStyle='#ffefd2';c.fillText(txt,.041*n,-.66*n,n*w*.72);c.restore();
   stamp(c,'stars',.25,.02,.33,.20)
  }else if(k==='F'){
   const vertical=get(x,y-1)==='F'||get(x,y+1)==='F';
   if(!vertical){stamp(c,'fence',0,-.11,1.035,.64);return}
   const edge=get(x,y-1)==='F'?-1:-.78;
   stamp(c,'hedge',-.04,-.10,.42,1.13);
   c.fillStyle='#604427';c.fillRect(-.086,edge-.32,.18,-edge+.22);
   c.fillStyle='#91633b';c.fillRect(-.068,edge-.32,.11,-edge+.01);
   c.fillStyle='#d39548';c.fillRect(-.114,edge-.33,.07,-edge+.018);
   const f=art.fence;
   for(const dy of [-.66,-.18]){
    c.drawImage(files[f.file],f.x+13,f.y+22,40,157,-.118,dy-.68,.233,.73)
   }
   stamp(c,h>.45?'roses':'stars',.12,-.038,.40,.32)
  }else if(k==='A'){
   stamp(c,'tent',0,-.074,1.39,1.19);glow(c,0,-.46,.35,'255,208,100',.17)
  }else if(k==='e'){
   stamp(c,'fire',0,-.046,1.12,1.04);glow(c,0,-.51,.73+Math.sin(ms/129)*.08,'255,102,26',.31);
   for(let i=0;i<9;i++){
    const q=(ms/(1010+i*86)+i*.388)%1;
    dot(c,Math.sin(15*q+i*24)*.17+q*q*.35,-.67-q*.84,.025*(1-q)+.01,'rgba(255,207,103,'+(1-q)+')')
   }
  }else if(k==='Y'){
   const flip=x%3===0?-1:1;
   c.save();c.scale(flip,1);stamp(c,'lamp',-.01,0,.86,1.46);
   glow(c,-.212,-1.025,.38,'255,208,96',.48);c.restore()
  }else if(k==='n')stamp(c,'bench',0,-.06,1.015,.77);
 }
 // Retain the engine's projected shadow sheet, soften just the square tile edges once.
 shade(src){
  if(this.baked?.source===src)return this.baked.cv;
  const cv=document.createElement('canvas');cv.width=src.width;cv.height=src.height;
  const c=cv.getContext('2d');c.filter='blur('+Math.max(1,Math.round(this.unit*.067))+'px)';
  c.drawImage(src,0,0);this.baked={source:src,cv};return cv
 }
 // Replace the generic straight roof silhouette with dappled hanging foliage.
 canopy(){
  if(this.leaves)return this.leaves;
  const n=this.unit,cv=document.createElement('canvas');cv.width=n*8;cv.height=Math.ceil(n*1.27);
  const p=cv.getContext('2d');p.scale(n,n);
  for(let i=0;i<12;i++){
   const h=hash(i,37,2);
   p.save();p.translate(i*.66+.28,-.25-h*.34);p.rotate(Math.PI);stamp(p,i%3===0?'cherry':'oak',0,0,1.91,1.22);p.restore()
  }
  p.globalCompositeOperation='source-atop';p.fillStyle='rgba(4,28,35,.72)';p.fillRect(0,0,8,2);
  this.leaves=cv;return cv
 }
 lights(lights){
  const {lo,hi,top,bottom,unit:n,step:m,left,up,ms}=this.frame;
  // Fourteen emissive roof cells overlap at Ability Hall. Keep all their pulses,
  // but move the spill onto the stained glass and prevent additive washout.
  for(const light of lights){
   if(light.warm!=='150,140,255')continue;
   const x=(light.x+left)/n,y=(light.y+up+.3*n)/m;
   if(x>=17&&x<24&&y>=14&&y<16){
    light.y+=.39*m;light.a*=.17;light.bloom*=.12
   }
  }
  const put=(x,y,r,a,warm,bloom)=>{
   if(x<lo-r||x>hi+r||y<top-r||y>bottom+r)return;
   lights.push({x:x*n-left,y:y*m-up,r:r*n,a,warm,bloom})
  };
  for(const b of buildings){
   if(b.dy<top-1||b.y>bottom+2)continue;
   for(const nx of [.19,.81])put(b.x+nx*b.w,b.dy+.13,1.67,.46,b.sprite==='hall'?'161,179,246':'255,189,105',.108)
  }
  put(19.5,3.53,2.18,.77,'86,223,255',.149);
  put(20.5,14.54,2.09,.54,'179,128,243',.14);
  put(11.43,11.32,1.32,.42,'119,242,223',.07);
  put(10,2.36,2.37,.54,'251,168,97',.087);
  put(14.9,15,2.09,.27,'254,156,188',.051);
  put(10.7,9.1,2.28,.34,'254,169,200',.064);
  put(30.57,4.17,2.83,.22,'113,224,226',.034);
  for(const x of [27,29])put(x+.5,6.46,1.09,.43+.04*Math.sin(ms/175+x),'255,182,84',.117);
 }
}
// A single static room surface in native tile units. Actors, particles and dialogue
// stay in the host. The upper wall extends two tiles beyond the walkable room.
class Room{
 constructor(map,unit){
  this.layout=map.tiles;this.id=map.id;this.w=map.tiles[0].length;this.h=map.tiles.length;
  this.unit=unit;this.room=true;
 }
 covers(){return true}
 replaces(){return true}
 queue(){}
 lights(){}
 shade(){
  if(!this.empty){this.empty=document.createElement('canvas');this.empty.width=this.empty.height=1}
  return this.empty
 }
 build(){
  counters.builds++;
  const {id,w,h,unit:n}=this,m=w*.5,back=h-1;
  const lab=id==='lab',hall=id==='petalshade-abilityhall',home=id==='home',garden=id==='petalshade-cottage';
  const [deep,paper,rug,thread]=lab?['#18404b','#3d817a','#28676b','#97e1ca']:hall?['#242044','#505291','#50356f','#a7c7ff']:home?['#763d32','#bb6956','#aa4147','#ffc5a8']:garden?['#254943','#589973','#236657','#cfeca3']:['#563252','#b06287','#95436a','#ffd2c2'];
  const surface=document.createElement('canvas');surface.width=(w+2)*n;surface.height=(h+3)*n;
  const c=surface.getContext('2d');c.scale(n,n);c.translate(1,2);
  const rect=(x,y,a,b,col)=>{c.fillStyle=col;c.fillRect(x,y,a,b)};
  const panel=(x,y,a,b,col,r=.06)=>{c.fillStyle=col;c.beginPath();c.roundRect(x,y,a,b,r);c.fill()};
  const gem=(x,y,r,col)=>{c.save();c.translate(x,y);c.rotate(Math.PI/4);rect(-r/2,-r/2,r,r,col);c.restore()};
  const brass='#ecc67d',line='#512c27',rim='#a66338',dark='#321e26';
  // Bleed at each wall edge, including the exit sill.
  c.save();c.beginPath();c.rect(.46,.5,w-.92,h-.51);c.clip();
  for(let a=0;a<w;a+=5)for(let b=0;b<h;b+=5)c.drawImage(files[meta.textures.wood],a,b,5,5);
  rect(0,0,w,h,lab?'#26382f40':hall?'#42223a72':'#813c2928');
  for(let a=0;a<9;a++){
   c.strokeStyle='rgba(47,11,16,.072)';c.lineWidth=.15;c.strokeRect(.65+a*.074,.65+a*.072,w-1.30-a*.148,h-1.30-a*.144)
  }
  c.restore();
  function carpet(x,y,a,b,medal){
   for(let [d,col] of [[-.07,'#481b20a8'],[0,deep],[.052,brass],[.083,rug],[.133,thread],[.16,rug],[.30,deep],[.338,rug]]){
    panel(x+d,y+d,a-2*d,b-2*d,col,Math.max(.025,.19-d*.42))
   }
   for(let i=x+.27;i<x+a-.23;i+=.223)for(let j of [y+.23,y+b-.23])gem(i,j,.078,brass);
   for(let j=y+.46;j<y+b-.4;j+=.21)for(let i of [x+.23,x+a-.23])gem(i,j,.078,brass);
   c.globalAlpha=.22;
   for(let i=x+.53;i<x+a-.4;i+=.37)for(let j=y+.47;j<y+b-.36;j+=.37)gem(i,j,.055,thread);
   c.globalAlpha=.92;
   if(medal==='rose')blossom(c,m,y+b*.5,.77);
   if(medal==='stars'){
    for(const a of [-1,1]){
     c.save();c.translate(m,y+b*.50);c.scale(a,1);
     for(let i=0;i<6;i++)gem(.53+Math.sin(i*1.6)*.31,i*.57-1.47,i%3===0?.14:.072,brass);
     c.restore()
    }
    dot(c,m,y+b*.50,.56,brass);dot(c,m+.18,y+b*.50-.14,.49,rug);gem(m+.24,y+b*.50-.09,.18,brass);
   }
   c.globalAlpha=1;
  }
  if(lab){carpet(3.63,4.91,7.74,2.46);carpet(5.87,7.55,3.26,2.96,'rose')}
  else if(hall){carpet(m-1.52,3.06,3.04,5.51,'stars')}
  else carpet(3.46,3.86,4.08,2.50,'rose');
  // Paneled wall. Highlight the existing warp at the middle of the south wall.
  panel(.38,-1.08,w-.76,2.17,dark);
  rect(.51,-.97,w-1.02,1.87,paper);
  for(let i=.67;i<w-.57;i+=.34){
   rect(i,-.96,.047,1.77,deep+'48');
   for(let j=-.75;j<.8;j+=.47)gem(i+.172,j,.058,brass)
  }
  const beam=(x,y,len,tall=false)=>{
   c.save();c.translate(x,y);if(tall)c.rotate(Math.PI/2);
   for(const [f,s,col] of [[0,.25,dark],[.016,.19,line],[.031,.125,rim],[.049,.043,brass],[.111,.026,'#de9854']])rect(0,f,len,s,col);
   for(let i=.22;i<len-.1;i+=.58)dot(c,i,.097,.022,line);c.restore()
  };
  for(const j of [-1.04,.58,.83])beam(.42,j,w-.84);
  for(let i=.82;i<w-1;i+=1.02)beam(i,-.97,1.85,true);
  for(const x of [.32,w-1]){
   rect(x,-.97,.68,h+.98,dark);rect(x+.066,-.87,.55,h+.76,line);
   for(let j=-.85;j<h-.64;j+=.84){
    panel(x+.087,j,.5,.807,rim);panel(x+.127,j+.054,.41,.696,'#76432e');
    panel(x+.155,j+.108,.35,.56,'#884e2e');gem(x+.33,j+.385,.114,brass);
   }
   beam(x+.18,-1.06,h+1,true);beam(x+.68,-1.02,h+1,true);
  }
  for(const x of [.3,m+.55]){
   const len=m-.85;
   rect(x,back,len,.94,dark);rect(x,back+.13,len,.57,deep);
   for(let i=.18;i<len-.22;i+=.57){panel(x+i,back+.22,.46,.36,paper);gem(x+i+.235,back+.398,.11,brass)}
   beam(x,back-.064,len);beam(x,back+.61,len)
  }
  panel(m-.54,back-.26,1.08,1.06,deep);panel(m-.496,back-.23,.992,1.0,brass);
  panel(m-.45,back-.18,.90,.90,rug);
  c.beginPath();c.moveTo(m-.208,back+.096);c.lineTo(m+.208,back+.096);c.lineTo(m,back+.33);c.fillStyle=brass;c.fill();
  glow(c,m,back+.27,.98,'255,206,105',.21);
  const place=(name,x,y,a,b)=>{
   shadow(c,x,y-.04,a*.63,.26,.76);stamp(c,name,x,y,a,b)
  };
  place(hall||lab?'glass':'window',m,1.027,hall?4.14:3.32,1.82);
  for(const x of [1,w-1]){
   for(const y of [3.87,h-2.29]){
    const side=x===1?1:-1;
    c.save();c.translate(x,y);c.scale(side,1);
    panel(-.41,-.53,.29,.52,line);panel(-.37,-.49,.21,.41,rim);
    rect(-.28,-.34,.44,.087,line);rect(-.28,-.347,.44,.031,brass);
    for(const [r,col] of [[.188,dark],[.154,brass],[.113,'#fff6ce']])dot(c,.08,-.3,r,col);
    glow(c,.08,-.29,1.24,'255,166,60',.47);c.restore()
   }
  }
  if(lab){
   place('books',3.74,2.98,3.49,1.74);place('orrery',m,2.98,3.82,1.92);place('scope',w-3.74,2.98,3.49,1.74);
   // Low worktops occupy the real collision block. The professor remains visible.
   for(const x of [4.72,10.28]){
    panel(x-.72,5.19,1.44,1.69,line);
    for(let j=0;j<3;j++){
     panel(x-.68,6.13+j*.23,1.36,.208,rim);rect(x-.11,6.21+j*.23,.22,.053,brass)
    }
    panel(x-.72,5.18,1.44,.93,brass);panel(x-.68,5.198,1.36,.86,deep);
    place(x<7?'blue':'cosmos',x,5.91,.8,.89);
   }
   place('science',m,6.94,4.29,1.98);
   for(const x of [2.26,w-2.26])place('glass',x+.34*(x<m?1:-1),.78,2.35,1.17);
  }else if(hall){
   for(const x of [2.02,w-2.02])place('books',x,2.99,2.06,1.38);
   place('tome',m,2.99,3.52,1.071);
   for(const x of [4.39,w-4.39])place('blue',x,2.92,.875,.85);
   for(const x of [2.46,w-2.46])place('glass',x,.83,2.35,1.26);
  }else{
   place(home?'bed':garden?'potting':'craft',2.52,2.03,2.96,1.56);
   place(home?'hearth':garden?'books':'tea',8.46,2.956,2.91,1.78);
   if(!home)place(garden?'seedling':'roses',9.53,2.95,.79,.68);
  }
  glow(c,m,.45,3.21,lab||hall?'120,180,251':'255,227,142',.18);
  this.base=surface
 }
 ground(c,jt,F){
  if(!this.base)this.build();
  const {unit:n,step:m,ms}=this.frame;
  c.save();c.fillStyle='#211520';c.fillRect(0,0,c.canvas.width,c.canvas.height);
  c.translate(-jt,-F);c.scale(n,m);
  c.imageSmoothingEnabled=true;c.drawImage(this.base,-1,-2,this.w+2,this.h+3);
  const fire=Math.sin(ms*.0081)*.03+Math.sin(ms*.0124)*.023;
  if(this.id==='home')glow(c,8.45,2.53,1.86,'255,148,57',.35+fire);
  if(this.id==='petalshade-abilityhall')glow(c,6.46,2.51,1.64,'255,190,111',.18+fire);
  if(this.id==='lab'){
   for(const [x,col] of [[7.05,'135,255,143'],[7.6,'92,229,255'],[8.05,'255,169,115']])glow(c,x,5.83,.47,col,.39+fire);
   glow(c,7.54,1.64,1.63,'255,193,78',.29+fire)
  }
  c.restore()
 }
}

})(window);
