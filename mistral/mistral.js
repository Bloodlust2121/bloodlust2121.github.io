// Mistral Port • Salt air and second chances | local Canvas scenery, 1.0
// Classic script. Data-driven: Friday's placement JSON (placement.json)
// and sheet atlas (atlas.json) ship beside this file; the painter below
// is the game's own layer code in the established town-layer pattern —
// chunked ground materials with mirrored-repeat sampling, world-aligned
// trim sections, decals, depth-sorted props with focus fade, the
// moored liner's bob / steam / window lights / animated reflection,
// and a verify-before-paint signature check per map. Any failure —
// missing file, bad sheet, layout mismatch, ?mistralArt=0 — leaves
// the stock renderer completely untouched.
((root)=>{
'use strict';
const here=new URL('.',document.currentScript.src);
const enabled=new URLSearchParams(location.search).get('mistralArt')!=='0';
/* Scenery-cache instrumentation (Dec 31 2026): resets, scene
 * creations, terrain-chunk builds, cache hits/misses and targeted
 * invalidations, exposed via the layer's counters() accessor.
 * reset() is disposal only (map exit, zone release, failed-asset
 * retry); overlay changes go through invalidate(), which drops
 * single chunks and keeps the scene alive. */
const counters={resets:0,scenes:0,builds:0,hits:0,misses:0,invalidated:0};
const api=root.MistralPort={version:'1.0',ready:false,failed:false,begin,reset,preload,release,invalidate,
 counters:()=>({...counters,cached:active?.cache?active.cache.size:0}),
 retry:()=>{reset();if(api.failed){pending=null;api.ready=false;api.failed=false}return preload()},
 stats:()=>active?'mistral '+active.id+(active.room?' room':' '+active.cache.size+' chunks '+active.misses+' builds'):'host'};
let pending,active,denied,DATA=null;
const sheetImgs=Object.create(null),trimImgs=Object.create(null);
const hash=(x,y,s=17)=>{
 let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(s,97531);
 h=Math.imul(h^(h>>>13),1274126177);
 return ((h^(h>>>16))>>>0)/4294967296;
};
const clampN=(v,a,b)=>Math.max(a,Math.min(b,v));
/* Phase 2 port (WS8): async decode via createImageBitmap (off
 * the main thread where supported), Image+decode as fallback —
 * the exact pattern in route1/wind.js. A failed decode still
 * fails the whole preload, preserving the arrival cover's
 * retry/fallback behaviour; size validation accepts bitmap
 * dimensions (naturalWidth ?? width). */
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
async function loadImg(store,key,url,size){
 if(store[key])return;
 const pic=await decodeSheet(new URL(url,here).href);
 if(size&&((pic.naturalWidth??pic.width)!==size[0]||(pic.naturalHeight??pic.height)!==size[1]))throw Error('Invalid sheet '+key);
 store[key]=pic;
}
function preload(){
 if(!enabled||pending)return pending;
 cancelRelease();
 pending=(async()=>{
  if(!DATA){
   const grab=async name=>{const r=await fetch(new URL(name,here));if(!r.ok)throw Error('Missing '+name);return r.json()};
   const [a,p]=await Promise.all([grab('atlas.json'),grab('placement.json')]);
   DATA={sizes:a.sizes,frames:a.frames,materials:p.materials,maps:p.maps};
  }
  const jobs=[];
  for(const [k,size] of Object.entries(DATA.sizes))jobs.push(loadImg(sheetImgs,k,k+'.webp',size));
  const trims=new Set();
  for(const m of Object.values(DATA.maps))for(const t of m.trim)trims.add(t.file);
  for(const f of trims)jobs.push(loadImg(trimImgs,f,f,null));
  await Promise.all(jobs);
  api.ready=true;
 })().catch(e=>{api.failed=true;console.warn('Mistral Port kept the original scenery.',e)});
 return pending;
}
function reset(){counters.resets++;if(active){active.cache&&active.cache.clear();active=null}denied=null}
/* Phase 2 port (WS6): deferred zone-exit release — the exact
 * pattern in route1/wind.js. The decoded sheet/trim images are
 * dropped 30 s after the host reports another zone started,
 * unless this zone is re-entered first (preload()/begin()
 * cancel the timer). The placement/atlas DATA stays resident
 * (small JSON); only the decoded images are released, and
 * re-entry re-runs preload() behind the arrival cover. */
let releaseTimer=0;
function release(){
 if(releaseTimer||!api.ready)return;
 releaseTimer=setTimeout(()=>{
  releaseTimer=0;reset();pending=null;api.ready=false;
  for(const k of Object.keys(sheetImgs))delete sheetImgs[k];
  for(const k of Object.keys(trimImgs))delete trimImgs[k];
 },30000);
}
function cancelRelease(){if(releaseTimer){clearTimeout(releaseTimer);releaseTimer=0}}
/* Targeted invalidation: drop ONLY the cached chunks intersecting
 * the given "x,y" tiles. The Town scene's chunk cache uses the
 * same keying as the other town layers — EDGE=4, key
 * floor(x/EDGE)+128*floor(y/EDGE) (chunk(u,v) keys u+128*v) — so
 * the same math applies here. Room scenes bake a single canvas in
 * their constructor and have no cache (active.cache is undefined),
 * so for them this is a documented no-op: their pixels never
 * depended on overlay state. */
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
 const a=pm.expected;
 if(!m.tiles||!m.warps||m.tiles.length!==pm.size[1]||!!m.indoor!==pm.indoor||m.warps.length!==a.warps.length)return false;
 let sig=5381;
 for(const row of m.tiles){
  if(typeof row!=='string'||row.length!==pm.size[0])return false;
  for(let i=0;i<row.length;i++)sig=(Math.imul(sig,33)^row.charCodeAt(i))>>>0;
 }
 return sig===a.signature&&m.warps.map(warpStr).sort().every((s,i)=>s===a.warps[i]);
}
function begin(frame){
 const m=frame.map;
 if(!enabled||api.failed)return null;
 if(!DATA){preload();return null}
 if(!Object.hasOwn(DATA.maps,m.id)){if(active)reset();return null}
 if(!api.ready){preload();return null}
 cancelRelease();
 if(denied===m.tiles)return null;
 if(!active||active.grid!==m.tiles||active.unit!==frame.unit||active.id!==m.id||active.exits!==m.warps){
  reset();if(!verify(m)){denied=m.tiles;console.warn('Mistral Port map differs. Keeping stock art.');return null}
  try{
   active=m.indoor?new Room(m,frame.unit):new Town(m,frame.unit);
   counters.scenes++;if(active.room)counters.builds++;
   active.exits=m.warps;
  }catch(e){reset();denied=m.tiles;console.warn('Mistral Port kept stock art',e);return null}
 }
 active.frame=frame;return active;
}
function drawF(c,name,x,y,w,h){
 const fr=DATA.frames[name];if(!fr)return;
 const [sheet,l,t,u,v]=fr,img=sheetImgs[sheet];if(!img)return;
 c.drawImage(img,l,t,u,v,x,y,w,h);
}
function oval(c,x,y,u,v,col){c.fillStyle=col;c.beginPath();c.ellipse(x,y,u,v,0,0,Math.PI*2);c.fill()}
function glow(c,x,y,r,col,alpha){
 const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba('+col+','+alpha+')');g.addColorStop(1,'rgba('+col+',0)');
 c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}
const hexRgb=hex=>{const n=parseInt(hex.slice(1),16);return (n>>16&255)+','+(n>>8&255)+','+(n&255)};
// One ground cell of a Friday material: the frame is a mirrored-repeat
// texture (repeat w×h tiles, global origin), sampled per cell with the
// repeat's mirror flip, then the material's source-over tint.
function paintMaterial(c,ch,wx,wy){
 const mat=DATA.materials[ch];if(!mat)return;
 const [fname,rw,rh,tint]=mat,fr=DATA.frames[fname];if(!fr)return;
 const [sheet,l,t,fw,fh]=fr,img=sheetImgs[sheet];if(!img)return;
 const cw=fw/rw,chh=fh/rh;
 const cellX=((wx%rw)+rw)%rw,cellY=((wy%rh)+rh)%rh;
 const flipX=Math.floor(wx/rw)%2!==0,flipY=Math.floor(wy/rh)%2!==0;
 if(flipX||flipY){
  c.save();c.translate(wx+.5,wy+.5);c.scale(flipX?-1:1,flipY?-1:1);c.translate(-.5,-.5);
  c.drawImage(img,l+cellX*cw,t+cellY*chh,cw,chh,0,0,1,1);c.restore();
 }else c.drawImage(img,l+cellX*cw,t+cellY*chh,cw,chh,wx,wy,1,1);
 if(tint){c.fillStyle=tint;c.fillRect(wx,wy,1,1)}
}
// Flat passes shared by town chunks and room sheets: materials for
// every cell of the rect, then the world-aligned trim sections, then
// decals. Context is pre-scaled to tile units in world coordinates.
function paintFlat(c,pm,x0,y0,x1,y1){
 const [mw,mh]=pm.size;
 for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
  const gx=clampN(x,0,mw-1),gy=clampN(y,0,mh-1);
  paintMaterial(c,pm.ground[gy][gx],x,y);
 }
 for(const t of pm.trim){
  const [bx,by,bw,bh]=t.box,img=trimImgs[t.file];
  if(!img||bx+bw<x0||bx>x1||by+bh<y0||by>y1)continue;
  c.drawImage(img,bx,by,bw,bh);
 }
 for(const d of pm.decals){
  const [bx,by,bw,bh]=d.box;
  if(bx+bw<x0||bx>x1||by+bh<y0||by>y1)continue;
  c.save();c.globalAlpha=d.opacity??1;drawF(c,d.frame,bx,by,bw,bh);c.restore();
 }
 // Natural root shadows under the pack's coastal-grass clumps
 // (party67): a soft dark ellipse baked into the ground at each
 // clump's root, so the clumps sit IN the sward. Static ground —
 // it lives in the chunk cache like every other flat pass and
 // never invalidates per frame.
 for(const p of pm.props){
  if(!p.grassCell)continue;
  const [bx,by,bw,bh]=p.box,cx=bx+bw/2,cy=by+bh-.03;
  if(cx<x0-1||cx>x1+1||cy<y0-1||cy>y1+1)continue;
  const rx=Math.max(.18,bw*.55),ry=Math.max(.06,bh*.20);
  const g=c.createRadialGradient(cx,cy,0,cx,cy,rx);
  g.addColorStop(0,'rgba(7,29,17,.40)');g.addColorStop(.7,'rgba(7,29,17,.18)');g.addColorStop(1,'rgba(7,29,17,0)');
  c.save();c.translate(cx,cy);c.scale(1,ry/rx);c.translate(-cx,-cy);
  c.fillStyle=g;c.beginPath();c.arc(cx,cy,rx,0,Math.PI*2);c.fill();c.restore();
 }
}
class Scene{
 constructor(map,unit){
  this.grid=map.tiles;this.id=map.id;this.unit=unit;this.room=!!map.indoor;
  this.pm=DATA.maps[map.id];this.frame=null;this.mask=null;this.baked=null;this.topSheet=null;
  this.get=(x,y)=>this.grid[y]?.[x]??'T';
 }
 // Host ground-loop contract: the layer paints the ground under every
 // cell except the Cut trees ('t') and the beach boulder ('b'), which
 // the pack lists as host-owned dynamics. Structure cells are all
 // replaced (trim + props).
 // Tall grass ('g') is the pack's too (party67 correction): the
 // campsite's 24 encounter cells carry 72 supplied coastal-grass
 // clumps (grassCell props) and the pack's motion spec assigns the
 // grass the "boots" actor mask — so the layer covers 'g' as well
 // and the host's stock tall-grass bed and upright blades never
 // draw here. The chunk paints the sward under the cells, the
 // clumps sway and bend in queue(), and Scene.boots() closes the
 // front clump over a walker's boots. (Before party67 the layer
 // left 'g' to the host, so the legacy bed + blades rendered
 // underneath the custom clumps — the overlap Friday flagged.)
 covers(ch){return ch!=='t'&&ch!=='b'}
 replaces(ch){return ch!=='t'&&ch!=='b'}
 lights(out){
  const {unit:n,step:m,left,up,ms,visible,lo,hi,top,bottom}=this.frame;
  const [x0,x1,y0,y1]=visible||[lo,hi,top,bottom];
  for(const [x,y,r,col,a] of this.pm.lights){
   if(x<x0-2||x>x1+2||y<y0-2||y>y1+2)continue;
   let alpha=a;
   if(Math.abs(x-7.5)<.6&&Math.abs(y-14.5)<.6)alpha*=1+.07*Math.sin(ms*.013)+.04*Math.sin(ms*.029+1.7); // harbour camp fire
   if(Math.abs(x-26.8)<.3&&Math.abs(y-23.96)<.3)alpha*=.78+.22*Math.sin(ms*(Math.PI*2/6200)); // beacon pulse
   out.push({x:x*n-left,y:y*m-up-n*.48,r:n*r,a:alpha,warm:hexRgb(col),bloom:.10});
  }
 }
 shade(source){
  if(this.baked?.src===source)return this.baked.cv;
  const cv=document.createElement('canvas');cv.width=source.width;cv.height=source.height;
  const g=cv.getContext('2d');
  g.filter='blur('+Math.max(1,Math.round(this.unit*.071))+'px)';
  g.drawImage(source,0,0);this.baked={src:source,cv};return cv;
 }
 canopy(){
  if(this.topSheet)return this.topSheet;
  const n=this.unit,cv=document.createElement('canvas');cv.width=n*8;cv.height=Math.ceil(n*1.37);
  const p=cv.getContext('2d');p.scale(n,n);
  for(let i=0;i<10;i++){
   p.save();p.translate(.25+i*.847,-.553-.18*hash(i,5));p.rotate(Math.PI);
   const fr=DATA.frames.pine;p.drawImage(sheetImgs[fr[0]],fr[1],fr[2],fr[3],fr[4],-1.025,-1.24,2.05,1.24);p.restore();
  }
  p.globalCompositeOperation='source-atop';p.fillStyle='#0d2f33a6';p.fillRect(0,0,8,1.37);
  this.topSheet=cv;return cv;
 }
 // The lean (radians) of one coastal-grass clump right now: a
 // gentle per-clump breeze sway, plus a bend away from any actor
 // standing in the clump's cell. Shared by queue() (the standing
 // clumps) and boots() (the front clump over a walker's feet) so
 // both passes always agree. Under reduced motion the host hands
 // the layer ms=0 and the field rests, as everywhere else.
 grassLean(prop,actors){
  const bx=prop.box[0];
  let lean=Math.sin((this.frame?.ms??0)*.0013+hash(prop.grassCell[0]*7+Math.round(bx*10),prop.grassCell[1]*7,733)*6.283)*.05;
  if(actors)for(const a of actors){
   if(Math.round(a.x)===prop.grassCell[0]&&Math.round(a.y)===prop.grassCell[1]){lean+=((bx+prop.box[2]/2)-(a.x+.5))*.22;break}
  }
  return lean;
 }
 // Boot occlusion for the pack's coastal grass (party67): the
 // front clump of the walker's own cell redraws over the lowest
 // band of the figure with the same lean state as the standing
 // clumps. The host calls this instead of its stock pixel tuft
 // whenever this layer is active — the pack motion spec's
 // actorMask: "boots". Orb figures are never grassed over, and
 // airborne / surfing / floating figures get none, exactly as
 // the other layers' boots hooks rule it.
 boots(c,ox,oy,n,who,moving,player){
  if(who.follower==='partner'||who.follower==='remotePartner'||(who.isPlayer&&(player.devFloat||player.hopping||player.surfing)))return;
  if(!this.pm||!this.frame)return;
  const m=this.frame.step??n,x=Math.round(who.x),y=Math.round(who.y);
  const front=[];
  for(const p of this.pm.props)if(p.grassCell&&p.grassCell[0]===x&&p.grassCell[1]===y&&p.depth-y>=.9)front.push(p);
  if(!front.length)return;
  c.save();c.translate(ox,oy);c.scale(n,m);c.beginPath();c.rect(.01,.70,.98,.31);c.clip();
  for(const p of front){
   const [bx,by,bw,bh]=p.box,rx=bx+bw/2-x,ry=by+bh-y;
   c.save();c.translate(rx,ry);c.rotate(this.grassLean(p,[who]));c.translate(-rx,-ry);
   if(p.flipX){c.translate(bx-x+bw,by-y);c.scale(-1,1);drawF(c,p.frame,0,0,bw,bh)}
   else drawF(c,p.frame,bx-x,by-y,bw,bh);
   c.restore();
  }
  c.restore();
 }
 // Depth-sorted placement props, shared by the town and the rooms.
 // sortY is the pack's own depth (world y); the draw origin follows
 // the host convention — bottom-centre of the anchor tile — with the
 // prop's box converted into that local space. focusFade props get
 // the established local cutaway where an actor passes behind them.
 queue(list,project,c,actors){
  const {lo,hi,top,bottom,unit:n,step:m,left,up,ms}=this.frame;
  const [x0,x1,y0,y1]=this.frame.visible||[lo,hi,top,bottom];
  const ship=this.pm.ship;
  const add=(ax,ay,sortY,fn)=>list.push({sortY,draw:project(ax,ay,()=>{
   c.save();c.imageSmoothingEnabled=true;c.translate((ax+.5)*n-left,(ay+1)*m-up);c.scale(n,m);fn();c.restore();
  })});
  for(const prop of this.pm.props){
   const [bx,by,bw,bh]=prop.box;
   if(bx+bw<x0-1||bx>x1+1||by+bh<y0-1||by>y1+2)continue;
   const ax=Math.floor(bx+bw/2),ay=Math.floor(prop.depth);
   const lx=bx-(ax+.5),ty=by-(ay+1);
   let dy=0;
   if(ship&&prop.frame==='liner')dy=Math.sin(ms*(Math.PI*2/4700))*.018;
   if(ship&&prop.frame==='gangway')dy=Math.sin(ms*(Math.PI*2/4700))*.009;
   const paint=(g)=>{
    g.save();g.translate(0,dy);
    if(prop.grassCell){
     // Coastal grass (party67): the clump sways in the harbour
     // breeze and bends away from anyone standing in its cell —
     // the grass movement the pack's motion spec asks for, drawn
     // with the same lean state Scene.boots() closes over a
     // walker's feet, so the two passes never disagree.
     const rx=lx+bw/2,ry=ty+bh;
     g.translate(rx,ry);g.rotate(this.grassLean(prop,actors));g.translate(-rx,-ry);
    }
    if(prop.flipX){g.translate(lx+bw,ty);g.scale(-1,1);drawF(g,prop.frame,0,0,bw,bh)}
    else drawF(g,prop.frame,lx,ty,bw,bh);
    g.restore();
   };
   if(prop.focusFade)add(ax,ay,prop.depth,()=>this.screened(c,ax,ay,actors,lx,ty+dy,bw,bh,paint));
   else add(ax,ay,prop.depth,()=>paint(c));
  }
  if(ship)this.queueShip(list,add,c,ms,x0,x1,y0,y1);
 }
 queueShip(list,add,c,ms,x0,x1,y0,y1){
  const ship=this.pm.ship,wl=ship.waterline;
  if(wl<y0-2||wl>y1+3)return;
  // Steam: four soft puffs cycling off the two stack mouths.
  const sax=Math.floor(ship.stackMouths[0][0]),say=Math.floor(wl);
  add(sax,say,wl+.02,()=>{
   for(const [mx,my] of ship.stackMouths)for(let i=0;i<4;i++){
    const cyc=((ms/2800)+i*.25+(mx%1))%1;
    const px=mx-(sax+.5)+cyc*.38+.07*Math.sin(ms*.0016+i*2.1),py=my-(say+1)-cyc*1.18+Math.sin(ms*(Math.PI*2/4700))*.018;
    const r=.10+cyc*.30,a=.15*(1-cyc)*(cyc<.14?cyc/.14:1);
    oval(c,px,py,r,r*.72,'rgba(244,248,250,'+a.toFixed(3)+')');
    oval(c,px+r*.3,py-r*.2,r*.6,r*.44,'rgba(244,248,250,'+(a*.7).toFixed(3)+')');
   }
  });
  // Beacon: a slow rotating double beam over the cove (period 6.2 s).
  const bx=26.8,by=23.96;
  if(bx>x0-3&&bx<x1+3&&by>y0-1&&by<y1+3)add(Math.floor(bx),Math.floor(by),by+.05,()=>{
   const ang=ms*(Math.PI*2/6200),lx=bx-(Math.floor(bx)+.5),ly=by-(Math.floor(by)+1);
   for(const off of [0,Math.PI]){
    const a=ang+off;
    c.save();c.translate(lx,ly);c.rotate(a);
    const g=c.createLinearGradient(0,0,2.7,0);
    g.addColorStop(0,'rgba(255,219,122,.13)');g.addColorStop(1,'rgba(255,219,122,0)');
    c.fillStyle=g;c.beginPath();c.moveTo(0,0);c.lineTo(2.7,-.34);c.lineTo(2.7,.34);c.closePath();c.fill();c.restore();
   }
   glow(c,lx,ly,.30,'255,219,122',.5);
  });
  // Fountain sparkle at the % cell (2,31).
  if(2>x0-2&&2<x1+2&&31>y0-2&&31<y1+3)add(2,31,31.9,()=>{
   for(let i=0;i<7;i++){
    const ph=((ms*.0007)+i/7)%1;
    oval(c,(i%3-1)*.17*(1-ph),-.55-Math.sin(ph*Math.PI)*.5,.028,.02,'rgba(190,240,255,'+(.55*(1-ph)).toFixed(3)+')');
   }
  });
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
  const g=cv.getContext('2d');g.clearRect(0,0,cv.width,cv.height);g.save();g.scale(n,n);g.translate(-l+.09,-t+.11);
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
const EDGE=4;
class Town extends Scene{
 constructor(map,unit){super(map,unit);this.cache=new Map();this.budget=12;this.misses=0}
 chunk(u,v){
  const key=u+128*v,cache=this.cache;
  if(cache.has(key)){counters.hits++;const saved=cache.get(key);cache.delete(key);cache.set(key,saved);return saved}
  const cv=document.createElement('canvas'),n=this.unit,U=u*EDGE,V=v*EDGE;
  cv.width=cv.height=Math.round(EDGE*n);
  const p=cv.getContext('2d',{alpha:false});p.scale(cv.width/EDGE,cv.height/EDGE);p.translate(-U,-V);p.imageSmoothingEnabled=true;
  p.fillStyle='#0d2f33';p.fillRect(U,V,EDGE,EDGE);
  paintFlat(p,this.pm,U-2,V-2,U+EDGE+2,V+EDGE+2);
  cache.set(key,cv);this.misses++;counters.misses++;counters.builds++;
  while(cache.size>this.budget){const first=cache.keys().next().value;const old=cache.get(first);cache.delete(first);old.width=old.height=1}
  return cv;
 }
 ground(c,jt,F){
  const {lo,hi,top,bottom,unit:n,step:m,ms}=this.frame;
  const [x0,x1,y0,y1]=this.frame.visible||[lo,hi,top,bottom];
  const l=Math.floor((x0-.24)/EDGE),r=Math.floor((x1+.24)/EDGE),t=Math.floor((y0-.24)/EDGE),b=Math.floor((y1+.24)/EDGE);
  this.budget=Math.max(12,(r-l+1)*(b-t+1)+4);
  c.save();c.imageSmoothingEnabled=true;
  for(let v=t;v<=b;v++)for(let u=l;u<=r;u++){
   const x=u*EDGE*n-jt,y=v*EDGE*m-F;
   if(x>=c.canvas.width||y>=c.canvas.height||x+EDGE*n<=0||y+EDGE*m<=0)continue;
   const a=Math.round(x),d=Math.round(y);
   c.drawImage(this.chunk(u,v),a,d,Math.round(x+EDGE*n)-a,Math.round(y+EDGE*m)-d);
  }
  c.translate(-jt,-F);c.scale(n,m);
  // Live water: narrow glints on the open water and shallows. The
  // host's rain, wakes and light pass still run over this.
  const time=ms*.001;
  for(let j=Math.max(0,Math.floor(y0)-1);j<=Math.min(this.pm.size[1]-1,Math.ceil(y1)+1);j++)
  for(let i=Math.max(0,Math.floor(x0)-1);i<=Math.min(this.pm.size[0]-1,Math.ceil(x1)+1);i++){
   const ch=this.get(i,j);
   if(ch!=='W'&&ch!=='~')continue;
   const phase=hash(i,j,589)*6.283,k=Math.sin(2*time+phase);
   c.globalAlpha=.13+.10*k;
   oval(c,i+.51+.245*Math.sin(.77*time+phase),j+.49+.31*Math.cos(phase+time),.11+.05*k,.014,'#d0ffff');
   c.globalAlpha=1;
  }
  // The liner's reflection: the hull band of the liner frame,
  // flipped and squashed into the 0.77-tile band under the waterline,
  // drawn in wave-offset strips so it shimmers instead of mirroring.
  const ship=this.pm.ship;
  if(ship){
   const liner=this.pm.props.find(p=>p.frame==='liner');
   if(liner){
    const [bx,by,bw,bh]=liner.box,bobY=Math.sin(ms*(Math.PI*2/4700))*.018;
    if(bx+bw>x0&&bx<x1&&ship.waterline>y0-1&&ship.waterline<y1+1){
     const fr=DATA.frames.liner,img=sheetImgs[fr[0]];
     if(img){
      const srcY=fr[2]+fr[4]*.52,srcH=fr[4]*.48;
      c.save();c.beginPath();c.rect(bx,ship.waterline+bobY,bw,.77);c.clip();
      c.globalAlpha=.34;c.fillStyle='#0b3d4a';c.fillRect(bx,ship.waterline+bobY,bw,.77);
      for(let s=0;s<6;s++){
       const yy=ship.waterline+bobY+s*.77/6,off=Math.sin(time*2.1+s*1.35+bx)*.035;
       c.drawImage(img,fr[1],srcY+srcH*(1-(s+1)/6),fr[3],srcH/6,bx+off,yy,bw,.77/6+.004);
      }
      c.restore();c.globalAlpha=1;
     }
    }
   }
  }
  c.restore();
 }
}
class Room extends Scene{
 constructor(map,unit){
  super(map,unit);
  const [w,h]=this.pm.size;this.w=w;this.h=h;
  const cv=document.createElement('canvas');cv.width=(w+2)*unit;cv.height=(h+3)*unit;
  const c=cv.getContext('2d');c.scale(unit,unit);c.translate(1,2);c.imageSmoothingEnabled=true;
  c.fillStyle='#0b1620';c.fillRect(-1,-2,w+2,h+3);
  paintFlat(c,this.pm,0,0,w,h);
  this.sheet=cv;
  this.blank=document.createElement('canvas');this.blank.width=this.blank.height=1;
 }
 ground(c,jt,F){
  const {unit:n,step:m,ms}=this.frame;
  c.save();c.translate(-jt,-F);c.scale(n,m);c.imageSmoothingEnabled=true;
  c.drawImage(this.sheet,-1,-2,this.w+2,this.h+3);
  // Live water inside rooms (the Gym pool, the deck's sea border):
  // the same restrained glints as the town's open water.
  const time=ms*.001;
  for(let y=0;y<this.h;y++)for(let x=0;x<this.w;x++){
   const ch=this.get(x,y);
   if(ch!=='W'&&ch!=='~')continue;
   const phase=hash(x,y,589)*6.283,k=Math.sin(2*time+phase);
   c.globalAlpha=.12+.09*k;
   oval(c,x+.51+.245*Math.sin(.77*time+phase),y+.49+.31*Math.cos(phase+time),.11+.05*k,.014,'#d0ffff');
   c.globalAlpha=1;
  }
  c.restore();
 }
 shade(){return this.blank}
 canopy(){return this.blank}
}
})(window);
