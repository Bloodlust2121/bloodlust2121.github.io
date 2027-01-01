// Route 3 • The Dynamo Steps, the Power Plant (Levels 1–3) and
// Zapdos's Lair | local Canvas scenery, 1.0
// Classic script. Data-driven: Friday's placement JSON (placement.json)
// and sheet atlas (atlas.json) ship beside this file; the painter below
// is the game's own layer code in the established town-layer pattern —
// chunked ground (base material, underlay, pre-rendered inlay sections,
// decals), depth-sorted figures, live door / switch / circuit state
// read from the host frame (never baked), animated field motion, the
// hilltop vista twinkles, and a verify-before-paint signature check
// per map. Any failure — missing file, bad sheet, layout mismatch,
// ?route3Art=0 — leaves the stock renderer completely untouched.
//
// Scenery-cache contract (RENDERING-STANDARDS §10): the lifecycle is
// keyed on map identity by the host; reset() is disposal only (map
// exit, zone release, failed-asset retry); cached ground is built
// from the raw tile grid + static pack data alone — Cut/door/switch
// overlays are folded in live per frame — and overlay changes reach
// the layer only as invalidate(tiles), which drops single chunks.
((root)=>{
'use strict';
const here=new URL('.',document.currentScript.src);
const enabled=new URLSearchParams(location.search).get('route3Art')!=='0';
const counters={resets:0,scenes:0,builds:0,hits:0,misses:0,invalidated:0};
const api=root.Route3Dynamo={version:'1.0',ready:false,failed:false,begin,reset,preload,release,invalidate,
 counters:()=>({...counters,cached:active?.cache?active.cache.size:0}),
 retry:()=>{reset();if(api.failed){pending=null;ensuring=null;api.ready=false;api.failed=false}return preload()},
 stats:()=>active?'route3 '+active.id+(active.room?' room':' '+active.cache.size+' chunks '+active.misses+' builds'):'host'};
let pending,active,denied,DATA=null,wantMap=null,ensuring=null;
const sheetImgs=Object.create(null);
const mapReady=new Set();
/* Inlay store: decoded pre-rendered ground sections. Interior maps
 * pin their whole set at preload (their floors are 21×15 and the set
 * is the room's ground truth); Route 3's 39 sections are decoded on
 * demand under a bounded LRU (26 MiB decoded) — a baked chunk keeps
 * its pixels, so eviction only ever costs a re-decode, never a
 * repaint of anything already on screen. */
const INLAY_BUDGET=26*1048576;
const inlayStore=new Map(); // file -> {img,bytes,last,pinned}
let inlayBytes=0,inlayClock=0;
const hash=(x,y,s=17)=>{
 let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(s,97531);
 h=Math.imul(h^(h>>>13),1274126177);
 return ((h^(h>>>16))>>>0)/4294967296;
};
const clampN=(v,a,b)=>Math.max(a,Math.min(b,v));
/* Async decode via createImageBitmap (off the main thread where
 * supported), Image+decode as fallback — the exact pattern in
 * route1/wind.js. A failed decode fails the whole preload for
 * sheets; inlays validate against the pack's file manifest and a
 * bad one is dropped (its ground stays base material) rather than
 * taking the layer down mid-session. */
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
async function loadSheet(key){
 if(sheetImgs[key])return;
 const size=DATA.sizes[key];
 const pic=await decodeSheet(new URL(key+'.webp',here).href);
 if(size&&((pic.naturalWidth??pic.width)!==size[0]||(pic.naturalHeight??pic.height)!==size[1]))throw Error('Invalid sheet '+key);
 sheetImgs[key]=pic;
}
function inlayEntry(file){
 let e=inlayStore.get(file);
 if(!e){e={img:null,bytes:0,last:0,pinned:false,promise:null};inlayStore.set(file,e)}
 return e;
}
function evictInlays(){
 if(inlayBytes<=INLAY_BUDGET)return;
 const free=[...inlayStore.entries()].filter(([,e])=>e.img&&!e.pinned).sort((a,b)=>a[1].last-b[1].last);
 for(const [file,e] of free){
  if(inlayBytes<=INLAY_BUDGET)break;
  inlayBytes-=e.bytes;e.img=null;e.bytes=0;
 }
}
function ensureInlay(file,pinned){
 const e=inlayEntry(file);
 if(e.img){e.last=++inlayClock;if(pinned)e.pinned=true;return e.img}
 if(pinned)e.pinned=true;
 if(!e.promise){
  e.promise=decodeSheet(new URL(file,here).href).then(pic=>{
   const meta=DATA.files[file];
   if(meta&&((pic.naturalWidth??pic.width)!==meta.size[0]||(pic.naturalHeight??pic.height)!==meta.size[1]))throw Error('Invalid inlay '+file);
   e.img=pic;e.bytes=(pic.naturalWidth??pic.width)*(pic.naturalHeight??pic.height)*4;e.last=++inlayClock;
   inlayBytes+=e.bytes;evictInlays();
   if(active&&active.waiting){
    const keys=active.waiting.get(file);
    if(keys){active.waiting.delete(file);for(const k of keys)active.cache.delete(k)}
   }
   e.promise=null;return pic;
  }).catch(err=>{e.promise=null;console.warn('Route 3 inlay unavailable, ground stays base material.',file,err);return null});
 }
 return null;
}
/* Decode everything the wanted map needs before the arrival cover
 * lifts: its sheets (validated, all-or-nothing) and — for the
 * interiors — its full inlay set. Route 3 pre-decodes only the
 * inlays around its arrival landings; the rest stream into the
 * bounded LRU as the ground chunks that need them are built. */
async function ensureMap(mid){
 const pm=DATA.maps[mid];if(!pm)return;
 await Promise.all(pm.sheets.map(loadSheet));
 if(mid==='route3'){
  const jobs=[];
  for(const e of pm.inlay){
   const [px,py,pw,ph]=e.worldPx,rx=px/144,ry=py/144,rw=pw/144,rh=ph/144;
   for(const [,ax,ay] of pm.arrival){
    if(rx<ax+8&&rx+rw>ax-8&&ry<ay+6&&ry+rh>ay-6){jobs.push(ensureInlay(e.file,false));break}
   }
  }
  await Promise.all(jobs.map(async f=>{const e=inlayEntry(f);if(e.promise)await e.promise}));
 }else{
  for(const e of pm.inlay)ensureInlay(e.file,true);
  await Promise.all(pm.inlay.map(async e=>{const en=inlayEntry(e.file);if(en.promise)await en.promise}));
 }
 mapReady.add(mid);
}
function preload(){
 if(!enabled)return pending;
 cancelRelease();
 if(!DATA){
  if(pending)return pending;
  pending=(async()=>{
   const grab=async name=>{const r=await fetch(new URL(name,here));if(!r.ok)throw Error('Missing '+name);return r.json()};
   const [a,p]=await Promise.all([grab('atlas.json'),grab('placement.json')]);
   DATA={sizes:a.sizes,frames:a.frames,maps:p.maps,files:p.files||{}};
   // Frame validation is fail-closed (standards §1.3): a frame that
   // exceeds its sheet throws here, before a pixel is painted.
   for(const [name,fr] of Object.entries(DATA.frames)){
    const size=DATA.sizes[fr[0]];
    if(!size||fr[1]<0||fr[2]<0||fr[1]+fr[3]>size[0]||fr[2]+fr[4]>size[1])throw Error('Bad frame '+name);
   }
  })().catch(e=>{api.failed=true;console.warn('Route 3 kept the original scenery.',e)});
  return pending;
 }
 const mid=wantMap&&DATA.maps[wantMap]?wantMap:'route3';
 if(mapReady.has(mid)){api.ready=true;return Promise.resolve()}
 if(ensuring&&ensuring.mid===mid)return ensuring.p;
 const p=(async()=>{await ensureMap(mid);api.ready=true})().catch(e=>{api.failed=true;console.warn('Route 3 kept the original scenery.',e)});
 ensuring={mid,p};
 p.then(()=>{if(ensuring&&ensuring.p===p)ensuring=null});
 return p;
}
function reset(){counters.resets++;if(active){active.cache&&active.cache.clear();active=null}denied=null}
/* Deferred zone-exit release (standards §4.15): decoded sheets and
 * inlays are dropped 30 s after the host reports another zone
 * started, unless this zone is re-entered first (preload()/begin()
 * cancel the timer). The placement/atlas DATA stays resident
 * (small JSON); re-entry re-runs preload() behind the cover. */
let releaseTimer=0;
function release(){
 if(releaseTimer||!api.ready)return;
 releaseTimer=setTimeout(()=>{
  releaseTimer=0;reset();pending=null;ensuring=null;api.ready=false;mapReady.clear();
  for(const k of Object.keys(sheetImgs))delete sheetImgs[k];
  inlayStore.clear();inlayBytes=0;
 },30000);
}
function cancelRelease(){if(releaseTimer){clearTimeout(releaseTimer);releaseTimer=0}}
/* Targeted invalidation: drop ONLY the cached chunks intersecting
 * the given "x,y" tiles. Chunk content is baked from the raw layout
 * + static pack data, so a rebuilt chunk is pixel-identical; this
 * exists so overlay changes have a bounded, honest cost instead of
 * a full scene reset. Room scenes bake a single canvas and have no
 * chunk cache — for them this is a documented no-op. */
function invalidate(tiles){
 if(!active||!active.cache||!tiles?.length)return;
 for(const t of tiles){
  const [x,y]=t.split(',').map(Number);
  if(!Number.isFinite(x)||!Number.isFinite(y))continue;
  if(active.cache.delete(Math.floor(x/EDGE)+128*Math.floor(y/EDGE)))counters.invalidated++;
 }
}
const warpStr=w=>[w.x,w.y,w.to,w.tx,w.ty].join(',');
function verify(m){
 const pm=DATA.maps[m.id];if(!pm)return false;
 if(!m.tiles||!m.warps||m.tiles.length!==pm.size[1]||!!m.indoor!==pm.indoor||m.warps.length!==pm.warps.length)return false;
 let sig=5381;
 for(const row of m.tiles){
  if(typeof row!=='string'||row.length!==pm.size[0])return false;
  for(let i=0;i<row.length;i++)sig=(Math.imul(sig,33)^row.charCodeAt(i))>>>0;
 }
 if(sig!==pm.tileSignature)return false;
 const want=pm.warps.map(warpStr).sort();
 return m.warps.map(warpStr).sort().every((s,i)=>s===want[i]);
}
function begin(frame){
 const m=frame.map;
 if(!enabled||api.failed)return null;
 if(!DATA||!Object.hasOwn(DATA.maps,m.id)){if(active)reset();return null}
 wantMap=m.id;
 if(!mapReady.has(m.id)){preload();return null}
 cancelRelease();
 if(denied===m.tiles)return null;
 if(!active||active.grid!==m.tiles||active.unit!==frame.unit||active.id!==m.id||active.exits!==m.warps){
  reset();if(!verify(m)){denied=m.tiles;console.warn('Route 3 map differs. Keeping stock art.');return null}
  try{
   active=m.indoor?new Room(m,frame.unit):new Outdoor(m,frame.unit);
   counters.scenes++;if(active.room)counters.builds++;
   active.exits=m.warps;
  }catch(e){reset();denied=m.tiles;console.warn('Route 3 kept stock art',e);return null}
 }
 active.frame=frame;return active;
}
function drawF(c,name,x,y,w,h){
 const fr=DATA.frames[name];if(!fr)return;
 const [sheet,l,t,u,v]=fr,img=sheetImgs[sheet];if(!img)return;
 c.drawImage(img,l,t,u,v,x,y,w,h);
}
/* One pack sprite ([frame, worldX, worldY, worldW, worldH, flip?,
 * opacity?]) drawn in world-tile coordinates on a context already
 * transformed to tile space. */
function drawSprite(c,s){
 const fr=DATA.frames[s[0]];if(!fr)return;
 const img=sheetImgs[fr[0]];if(!img)return;
 const flip=s[5]||0,op=s[6];
 c.save();
 if(op!==undefined&&op!==1)c.globalAlpha=op;
 if(flip){
  c.translate(s[1]+s[3]/2,s[2]+s[4]/2);c.scale(flip&1?-1:1,flip&2?-1:1);c.translate(-s[3]/2,-s[4]/2);
  c.drawImage(img,fr[1],fr[2],fr[3],fr[4],0,0,s[3],s[4]);
 }else c.drawImage(img,fr[1],fr[2],fr[3],fr[4],s[1],s[2],s[3],s[4]);
 c.restore();
}
function oval(c,x,y,u,v,col){c.fillStyle=col;c.beginPath();c.ellipse(x,y,u,v,0,0,Math.PI*2);c.fill()}
function glow(c,x,y,r,col,alpha){
 const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba('+col+','+alpha+')');g.addColorStop(1,'rgba('+col+',0)');
 c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}
const hexRgb=hex=>{const n=parseInt(hex.slice(1),16);return (n>>16&255)+','+(n>>8&255)+','+(n&255)};

/* ---- flat ground: base material, underlay, inlays, decals --------
 * Painted once into chunk canvases (outdoor) or the room sheet, from
 * the raw grid + static pack data only. Door grates, circuits and
 * field motion are NOT here — they are live state, drawn per frame
 * by the scene's ground() (standards §10.31). */
function axisSegs(w,s,mirror){
 const rep=Math.floor(w/s),local=w-rep*s,odd=mirror&&(((rep%2)+2)%2===1);
 const segs=[];let done=0;
 if(!odd){let u=local;while(done<1){const len=Math.min(1-done,s-u);segs.push({u,dst:done,len,flip:false});done+=len;u=0}}
 else{let u=s-local;while(done<1){const len=Math.min(1-done,u);segs.push({u:u-len,dst:done,len,flip:true});done+=len;u=s}}
 return segs;
}
function blit(c,img,sx,sy,sw,sh,dx,dy,dw,dh,fx,fy){
 if(!fx&&!fy){c.drawImage(img,sx,sy,sw,sh,dx,dy,dw,dh);return}
 c.save();c.translate(dx+dw/2,dy+dh/2);c.scale(fx?-1:1,fy?-1:1);
 c.drawImage(img,sx,sy,sw,sh,-dw/2,-dh/2,dw,dh);c.restore();
}
/* The base is a continuous texture repeating every `side` tiles
 * from the map origin (schema: base), sampled per cell with wrap —
 * mirrorXY alternates the repeat on odd columns/rows, grid repeats
 * plainly — then the material's flat tint at its opacity. */
function paintBaseCell(c,pm,wx,wy,dx,dy){
 const [fname,side,tint,tintOp,mode]=pm.base;
 const fr=DATA.frames[fname];if(!fr)return;
 const img=sheetImgs[fr[0]];if(!img)return;
 const mirror=mode==='mirrorXY',pxT=fr[3]/side,pyT=fr[4]/side;
 for(const xs of axisSegs(wx,side,mirror))for(const ys of axisSegs(wy,side,mirror)){
  blit(c,img,fr[1]+xs.u*pxT,fr[2]+ys.u*pyT,xs.len*pxT,ys.len*pyT,dx+xs.dst,dy+ys.dst,xs.len,ys.len,xs.flip,ys.flip);
 }
 if(tint&&tintOp>0){c.save();c.globalAlpha=tintOp;c.fillStyle=tint;c.fillRect(dx,dy,1,1);c.restore()}
}
function spriteHit(s,x0,y0,x1,y1){return s[1]<x1&&s[1]+s[3]>x0&&s[2]<y1&&s[2]+s[4]>y0}
function flatListsFor(pm,x0,y0,x1,y1){
 const under=[],inlays=[],decals=[];
 for(let i=0;i<pm.underlay.length;i++)if(spriteHit(pm.underlay[i],x0,y0,x1,y1))under.push(i);
 for(let i=0;i<pm.inlay.length;i++){const [px,py,pw,ph]=pm.inlay[i].worldPx;
  if(px/144<x1&&(px+pw)/144>x0&&py/144<y1&&(py+ph)/144>y0)inlays.push(i)}
 for(let i=0;i<pm.decals.length;i++)if(spriteHit(pm.decals[i],x0,y0,x1,y1))decals.push(i);
 return {under,inlays,decals};
}
function paintFlat(c,pm,lists,x0,y0,x1,y1,scene){
 const [mw,mh]=pm.size;
 for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)paintBaseCell(c,pm,clampN(x,0,mw-1),clampN(y,0,mh-1),x,y);
 for(const i of lists.under)drawSprite(c,pm.underlay[i]);
 for(const i of lists.inlays){
  const e=pm.inlay[i],img=ensureInlay(e.file,!!scene?.room);
  if(!img){
   if(scene&&scene.waiting){let s=scene.waiting.get(e.file);if(!s)scene.waiting.set(e.file,s=new Set());s.add(scene._chunkKey)}
   continue;
  }
  const [px,py,pw,ph]=e.worldPx,b=e.bleed||0;
  c.drawImage(img,b,b,pw,ph,px/144,py/144,pw/144,ph/144);
 }
 for(const i of lists.decals)drawSprite(c,pm.decals[i]);
}
/* Live overlays, drawn in tile space over the cached ground. */
function drawCircuits(scene,c){
 const pm=scene.pm;if(!pm.circuits)return;
 const flags=scene.frame?.flags||{};
 for(const cir of pm.circuits){
  const on=(!!flags[cir.flag])!==(!!cir.invert);
  if(!on)continue;
  c.save();c.lineJoin='round';c.lineCap='round';c.strokeStyle=cir.color;
  const path=()=>{c.beginPath();cir.at.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))};
  c.globalAlpha=.29;c.lineWidth=.11;path();c.stroke();
  c.globalAlpha=1;c.lineWidth=.036;path();c.stroke();
  c.restore();
 }
}
function drawGrates(scene,c){
 const pm=scene.pm,open=scene.frame?.openTiles;
 if(!open)return;
 for(const d of pm.doors)if(open.has(d.cell[0]+','+d.cell[1]))drawSprite(c,d.on);
}
const EDGE=6;
class Scene{
 constructor(map,unit){
  this.grid=map.tiles;this.id=map.id;this.unit=unit;this.room=!!map.indoor;
  this.pm=DATA.maps[map.id];this.frame=null;this.mask=null;this.baked=null;this.blankS=null;
  this.get=(x,y)=>this.grid[y]?.[x]??'T';
 }
 // The layer paints the ground under every cell except the host's
 // own Cut trees ('t') and Strength boulders ('b'), which stay
 // host-owned dynamics. Tall grass is the pack's (its motion field
 // replaces the host tufts on Route 3; there is no 'g' indoors).
 covers(ch){return ch!=='t'&&ch!=='b'}
 replaces(){return true}
 shade(source){
  if(this.room)return this.blankSheet();
  if(this.baked?.src===source)return this.baked.cv;
  const cv=document.createElement('canvas');cv.width=source.width;cv.height=source.height;
  const g=cv.getContext('2d');
  g.filter='blur('+Math.max(1,Math.round(this.unit*.071))+'px)';
  g.drawImage(source,0,0);this.baked={src:source,cv};return cv;
 }
 canopy(){
  if(this.room)return this.blankSheet();
  // The host's foreground pass asks the active outdoor layer for
  // its top strip (Route 3's stock strip is a rock overhang). The
  // route's own fir crowns, hung upside down and shade-tinted —
  // the quarry.js pattern — keep a near overhang in the pack's art.
  if(this.topSheet)return this.topSheet;
  const n=this.unit,cv=document.createElement('canvas');cv.width=n*8;cv.height=Math.ceil(n*1.37);
  const p=cv.getContext('2d');p.scale(n,n);
  for(let i=0;i<10;i++){
   p.save();p.translate(.25+i*.847,-.553-.18*hash(i,5));p.rotate(Math.PI);
   drawF(p,'fir',-1.025,-1.24,2.05,1.24);p.restore();
  }
  p.globalCompositeOperation='source-atop';p.fillStyle='#10281f9e';p.fillRect(0,0,8,1.37);
  this.topSheet=cv;return cv;
 }
 blankSheet(){
  if(!this.blankS){this.blankS=document.createElement('canvas');this.blankS.width=this.blankS.height=1}
  return this.blankS;
 }
 screened(c,x,y,actors,l,t,w,h,paint){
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
   g.fillStyle=a;g.fillRect(-1,-1,2,2);g.restore();
  }
  g.restore();c.drawImage(cv,0,0,W,H,l-.09,t-.11,W/n,H/n);
 }
}
class Outdoor extends Scene{
 constructor(map,unit){
  super(map,unit);
  this.cache=new Map();this.budget=24;this.misses=0;this.waiting=new Map();this._chunkKey=0;
  this.motionByCell=new Map();
  for(const mo of this.pm.motion){
   const k=mo.cell[0]+','+mo.cell[1];let a=this.motionByCell.get(k);
   if(!a)this.motionByCell.set(k,a=[]);a.push(mo);
  }
 }
 chunk(u,v){
  const key=u+128*v,cache=this.cache;
  if(cache.has(key)){counters.hits++;const saved=cache.get(key);cache.delete(key);cache.set(key,saved);return saved}
  const cv=document.createElement('canvas'),n=this.unit,U=u*EDGE,V=v*EDGE;
  cv.width=cv.height=Math.round(EDGE*n);
  const p=cv.getContext('2d',{alpha:false});p.scale(cv.width/EDGE,cv.height/EDGE);p.translate(-U,-V);p.imageSmoothingEnabled=true;
  p.fillStyle='#16211a';p.fillRect(U,V,EDGE,EDGE);
  this._chunkKey=key;
  paintFlat(p,this.pm,flatListsFor(this.pm,U-2,V-2,U+EDGE+2,V+EDGE+2),U,V,U+EDGE,V+EDGE,this);
  cache.set(key,cv);this.misses++;counters.misses++;counters.builds++;
  while(cache.size>this.budget){const first=cache.keys().next().value;const old=cache.get(first);cache.delete(first);old.width=old.height=1}
  return cv;
 }
 ground(c,jt,F){
  const {lo,hi,top,bottom,unit:n,step:m,ms}=this.frame;
  const [x0,x1,y0,y1]=this.frame.visible||[lo,hi,top,bottom];
  const l=Math.floor((x0-.24)/EDGE),r=Math.floor((x1+.24)/EDGE),t=Math.floor((y0-.24)/EDGE),b=Math.floor((y1+.24)/EDGE);
  this.budget=Math.max(24,(r-l+1)*(b-t+1)+4);
  c.save();c.imageSmoothingEnabled=true;
  for(let v=t;v<=b;v++)for(let u=l;u<=r;u++){
   const x=u*EDGE*n-jt,y=v*EDGE*m-F;
   if(x>=c.canvas.width||y>=c.canvas.height||x+EDGE*n<=0||y+EDGE*m<=0)continue;
   const a=Math.round(x),d=Math.round(y);
   c.drawImage(this.chunk(u,v),a,d,Math.round(x+EDGE*n)-a,Math.round(y+EDGE*m)-d);
  }
  c.translate(-jt,-F);c.scale(n,m);
  drawCircuits(this,c);
  this.drawMotion(c,x0,x1,y0,y1,ms);
  drawGrates(this,c);
  c.restore();
 }
 /* The field: rooted sprites leaning on a world-locked wind (the
  * pack's motion profile: phase gradient per tile, one wave period,
  * a smaller secondary wave). Pure function of the frame timestamp;
  * under reduced motion the host hands ms=0 and the field rests. */
 drawMotion(c,x0,x1,y0,y1,ms){
  const pm=this.pm,prof=pm.motionProfile;
  if(!prof)return;
  const ph=prof.phaseRadPerTile,per=prof.wavePeriodMs;
  for(let j=Math.max(0,Math.floor(y0)-1);j<=Math.min(pm.size[1]-1,Math.ceil(y1)+1);j++)
  for(let i=Math.max(0,Math.floor(x0)-1);i<=Math.min(pm.size[0]-1,Math.ceil(x1)+1);i++){
   const list=this.motionByCell.get(i+','+j);if(!list)continue;
   for(const mo of list){
    const s=mo.sprite;
    if(s[1]+s[3]<x0-.7||s[1]>x1+.7||s[2]+s[4]<y0-.2||s[2]>y1+1.1)continue;
    const base=ph[0]*mo.cell[0]+ph[1]*mo.cell[1]+mo.phase*6.2832;
    const wv=Math.sin(base-ms*(6.2832/per))+.38*Math.sin(base*1.7-ms*(6.2832/(per*.63))+mo.phase*12.566);
    this.drawRooted(c,s,mo.bend*wv);
   }
  }
 }
 drawRooted(c,s,shear){
  const fr=DATA.frames[s[0]];if(!fr)return;
  const img=sheetImgs[fr[0]];if(!img)return;
  const flip=s[5]||0;
  c.save();
  if(s[6]!==undefined&&s[6]!==1)c.globalAlpha=s[6];
  c.translate(s[1]+s[3]/2,s[2]+s[4]);c.transform(1,0,-shear,1,0,0);c.translate(-s[3]/2,-s[4]);
  if(flip){c.translate(s[3]/2,s[4]/2);c.scale(flip&1?-1:1,flip&2?-1:1);c.translate(-s[3]/2,-s[4]/2)}
  c.drawImage(img,fr[1],fr[2],fr[3],fr[4],0,0,s[3],s[4]);
  c.restore();
 }
 /* Boot disturbance (host figure pass): this cell's front roots
  * redrawn over the figure's lowest 22% (the pack's bootClip),
  * with the same wind state as the ground plane. The orb and
  * airborne figures are excluded by the profile. */
 boots(c,ox,oy,n,who,moving,player){
  if(who.follower==='partner'||who.follower==='remotePartner'||(who.isPlayer&&(player.devFloat||player.hopping||player.surfing)))return;
  const list=this.motionByCell.get(Math.round(who.x)+','+Math.round(who.y));
  if(!list)return;
  const {ms}=this.frame,prof=this.pm.motionProfile,ph=prof.phaseRadPerTile,per=prof.wavePeriodMs;
  c.save();c.translate(ox,oy);c.scale(n,n);c.beginPath();c.rect(.01,1-(prof.bootClip??.22),.98,prof.bootClip??.22);c.clip();
  for(const mo of list){
   const s=mo.sprite,base=ph[0]*mo.cell[0]+ph[1]*mo.cell[1]+mo.phase*6.2832;
   const wv=Math.sin(base-ms*(6.2832/per))+.38*Math.sin(base*1.7-ms*(6.2832/(per*.63))+mo.phase*12.566);
   c.save();c.translate(s[1]-Math.round(who.x),s[2]-Math.round(who.y));
   c.translate(s[3]/2,s[4]);c.transform(1,0,-mo.bend*wv,1,0,0);c.translate(-s[3]/2,-s[4]);
   const fr=DATA.frames[s[0]];
   if(fr){const img=sheetImgs[fr[0]];if(img)c.drawImage(img,fr[1],fr[2],fr[3],fr[4],0,0,s[3],s[4])}
   c.restore();
  }
  c.restore();
 }
}
class Room extends Scene{
 constructor(map,unit){
  super(map,unit);
  const [w,h]=this.pm.size;this.w=w;this.h=h;
  const cv=document.createElement('canvas');cv.width=(w+4)*unit;cv.height=(h+5)*unit;
  const c=cv.getContext('2d');c.scale(unit,unit);c.translate(2,3);c.imageSmoothingEnabled=true;
  c.fillStyle='#0b0e18';c.fillRect(-2,-3,w+4,h+5);
  paintFlat(c,this.pm,flatListsFor(this.pm,-2,-3,w+2,h+2),-2,-3,w+2,h+2,null);
  this.sheet=cv;
 }
 ground(c,jt,F){
  const {unit:n,step:m}=this.frame;
  c.save();c.translate(-jt,-F);c.scale(n,m);c.imageSmoothingEnabled=true;
  c.drawImage(this.sheet,-2,-3,this.w+4,this.h+5);
  drawCircuits(this,c);
  drawGrates(this,c);
  c.restore();
 }
}

/* ---- depth-sorted pass: figures, closed doors, switches, cables --
 * Everything here is drawn live per frame from pack data + host
 * state (openTiles / save flags handed in on the frame), so a door
 * that opens or a lever that throws changes on the next frame
 * without touching any cache. */
function drawLocalOn(g,s,ax,ay){
 const fr=DATA.frames[s[0]];if(!fr)return;
 const img=sheetImgs[fr[0]];if(!img)return;
 const lx=s[1]-(ax+.5),ty=s[2]-(ay+1),flip=s[5]||0;
 g.save();
 if(s[6]!==undefined&&s[6]!==1)g.globalAlpha=s[6];
 if(flip){
  g.translate(lx+s[3]/2,ty+s[4]/2);g.scale(flip&1?-1:1,flip&2?-1:1);g.translate(-s[3]/2,-s[4]/2);
  g.drawImage(img,fr[1],fr[2],fr[3],fr[4],0,0,s[3],s[4]);
 }else g.drawImage(img,fr[1],fr[2],fr[3],fr[4],lx,ty,s[3],s[4]);
 g.restore();
}
Scene.prototype.queue=function(list,project,c,actors){
 const {lo,hi,top,bottom,unit:n,step:m,left,up}=this.frame;
 const [x0,x1,y0,y1]=this.frame.visible||[lo,hi,top,bottom];
 const flags=this.frame.flags||{},open=this.frame.openTiles;
 const add=(ax,ay,sortY,fn)=>list.push({sortY,draw:project(ax,ay,()=>{
  c.save();c.imageSmoothingEnabled=true;c.translate((ax+.5)*n-left,(ay+1)*m-up);c.scale(n,m);fn();c.restore();
 })});
 if(!this.figBuckets){
  this.figBuckets=new Map();this.figSeen=new Int32Array(this.pm.figures.length);this.figStamp=0;
  this.pm.figures.forEach((f,i)=>{
   const s=f.sprite,bx0=Math.floor(s[1]/EDGE),bx1=Math.floor((s[1]+s[3])/EDGE),by0=Math.floor(s[2]/EDGE),by1=Math.floor((s[2]+s[4])/EDGE);
   for(let by=by0;by<=by1;by++)for(let bx=bx0;bx<=bx1;bx++){
    const k=bx+128*by;let a=this.figBuckets.get(k);if(!a)this.figBuckets.set(k,a=[]);a.push(i);
   }
  });
 }
 const stamp=++this.figStamp;
 for(let by=Math.floor((y0-1)/EDGE);by<=Math.floor((y1+2)/EDGE);by++)
 for(let bx=Math.floor((x0-1)/EDGE);bx<=Math.floor((x1+1)/EDGE);bx++){
  const bucket=this.figBuckets.get(bx+128*by);if(!bucket)continue;
  for(const i of bucket){
   if(this.figSeen[i]===stamp)continue;this.figSeen[i]=stamp;
   const f=this.pm.figures[i],s=f.sprite;
   // The two travel arches belong to the host's road-gate pass
   // (slot: queueRoads) — the layer does not duplicate them.
   if(f.slot==='queueRoads')continue;
   if(s[1]+s[3]<x0-1||s[1]>x1+1||s[2]+s[4]<y0-1||s[2]>y1+2)continue;
   const ax=Math.floor(s[1]+s[3]/2),ay=Math.floor(f.sortY);
   if(f.crown!==undefined){
    const lx=s[1]-(ax+.5),ty=s[2]-(ay+1);
    add(ax,ay,f.sortY,()=>this.screened(c,ax,ay,actors,lx,ty,s[3],s[4],g=>drawLocalOn(g,s,ax,ay)));
   }else add(ax,ay,f.sortY,()=>drawLocalOn(c,s,ax,ay));
  }
 }
 for(const d of this.pm.doors){
  if(open&&open.has(d.cell[0]+','+d.cell[1]))continue; // open: the grate is in the ground pass
  const s=d.off;
  if(s[1]+s[3]<x0-1||s[1]>x1+1||s[2]+s[4]<y0-1||s[2]>y1+2)continue;
  add(d.cell[0],Math.floor(d.sortY),d.sortY,()=>drawLocalOn(c,s,d.cell[0],Math.floor(d.sortY)));
 }
 for(const sw of this.pm.switches){
  const on=sw.flag?!!flags[sw.flag]:false,s=on?sw.on:sw.off;
  if(s[1]+s[3]<x0-1||s[1]>x1+1||s[2]+s[4]<y0-1||s[2]>y1+2)continue;
  const ax=sw.cell[0],ay=sw.cell[1],sortY=s[2]+s[4]-.05;
  add(ax,ay,sortY,()=>{
   drawLocalOn(c,s,ax,ay);
   if(on&&sw.signalUV){
    const gx=s[1]+sw.signalUV[0]*s[3]-(ax+.5),gy=s[2]+sw.signalUV[1]*s[4]-(ay+1);
    glow(c,gx,gy,.16,'255,196,96',.55);
   }
  });
 }
 if(this.pm.cables)for(const cb of this.pm.cables){
  const [ax0,ay0]=cb.a,[bx0,by0]=cb.b;
  if(Math.max(ax0,bx0)<x0-1||Math.min(ax0,bx0)>x1+1||Math.max(ay0,by0)+cb.sag<y0-1||Math.min(ay0,by0)>y1+2)continue;
  const mx=(ax0+bx0)/2,my=(ay0+by0)/2,ax=Math.floor(mx),ay=Math.floor(cb.depth);
  add(ax,ay,cb.depth,()=>{
   const ox=ax+.5,oy=ay+1;
   c.save();c.lineCap='round';
   c.beginPath();c.moveTo(ax0-ox,ay0-oy);c.quadraticCurveTo(mx-ox,my+2*cb.sag-oy,bx0-ox,by0-oy);
   c.strokeStyle='#1f1922';c.lineWidth=.049;c.stroke();
   c.beginPath();c.moveTo(ax0-ox,ay0-oy);c.quadraticCurveTo(mx-ox,my+2*cb.sag-oy,bx0-ox,by0-oy);
   c.strokeStyle='#cb813e';c.lineWidth=.018;c.stroke();
   c.restore();
  });
 }
 // The Roost: two opposing glints travel the storm seal's inlaid
 // band (pack effects), under the room's dark mask like everything
 // else in the chamber.
 if(this.id==='dungeon-zapdos'){
  const seal=this.pm.decals.find(s=>s[0]==='seal');
  if(seal){
   const cx=seal[1]+seal[3]/2,cy=seal[2]+seal[4]/2,ms=this.frame.ms;
   for(let k=0;k<2;k++){
    const ang=ms*.0004+k*Math.PI,gx=cx+Math.cos(ang)*seal[3]*.30,gy=cy+Math.sin(ang)*seal[4]*.30;
    const ax=Math.floor(gx),ay=Math.floor(gy);
    add(ax,ay,cy+.9,()=>glow(c,gx-(ax+.5),gy-(ay+1),.5,'150,225,255',.20));
   }
  }
 }
};
/* ---- lights -------------------------------------------------------
 * The pack's local light anchors join the host's light list (hook
 * 7) in flat screen coordinates, exactly like the other layers.
 * Anchors carrying a hostCell are skipped: the host already emits
 * its own torch light at that cell, and the pack's rule is one
 * contribution total. Modes: steady / pulse / fire are always on;
 * dusk and twinkle anchors wake only in the dark phases. */
const STYLE_RGB={amber:'255,190,92',cyan:'120,235,255',red:'255,96,72',violet:'178,140,255'};
Scene.prototype.lights=function(out){
 const {unit:n,step:m,left,up,ms,phase,visible,lo,hi,top,bottom}=this.frame;
 const [x0,x1,y0,y1]=visible||[lo,hi,top,bottom];
 const darkish=phase!=='morning'&&phase!=='midday'&&phase!=='afternoon';
 for(const L of this.pm.lights){
  if(L.hostCell)continue;
  const [lx,ly]=L.at;
  if(lx<x0-L.radius||lx>x1+L.radius||ly<y0-L.radius||ly>y1+L.radius)continue;
  let a=L.strength;
  if(L.mode==='pulse')a*=.82+.18*Math.sin(ms*.004+lx*3.1+ly*1.7);
  else if(L.mode==='fire')a*=.9+.07*Math.sin(ms*.011+lx*7+ly*5)+.04*Math.sin(ms*.023+lx*3);
  else if(L.mode==='dusk'){if(!darkish)continue}
  else if(L.mode==='twinkle'){if(!darkish)continue;a*=.55+.45*Math.sin(ms*.003+lx*12.9+ly*7.7)}
  if(a<=.01)continue;
  out.push({x:lx*n-left,y:ly*m-up,r:n*L.radius,a,warm:STYLE_RGB[L.style]||'255,190,92',bloom:.16});
 }
 const v=this.pm.vista;
 if(v&&darkish){
  const strip=this.pm.decals.find(s=>s[0]===v.frame);
  if(strip)for(const [ux,uy] of v.hilltop.twinkleUV){
   const lx=strip[1]+ux*strip[3],ly=strip[2]+uy*strip[4];
   if(lx<x0-1||lx>x1+1||ly<y0-1||ly>y1+1)continue;
   out.push({x:lx*n-left,y:ly*m-up,r:n*.5,a:.30+.25*Math.sin(ms*.002+ux*37+uy*17),warm:'255,214,140',bloom:.08});
  }
 }
};
})(window);
