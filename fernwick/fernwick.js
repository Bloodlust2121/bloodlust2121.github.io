// Fernwick • exterior art layer for the existing Canvas world, using tile units.
// One renderer, one clock, and no changes to game state, controls or collision.
(function installFernwick(root){
'use strict';
const here=new URL('.',document.currentScript?.src||document.baseURI);
const enabled=new URLSearchParams(location.search).get('fernwick')!=='0';
/* Scenery-cache instrumentation (Dec 31 2026): resets, scene
 * creations, terrain-chunk builds, cache hits/misses and targeted
 * invalidations, read by the host's perf probe. reset() is
 * disposal only (map exit, zone release, failed-asset retry);
 * overlay changes go through invalidate(), which drops single
 * chunks and keeps the scene alive. */
const counters={resets:0,scenes:0,builds:0,hits:0,misses:0,invalidated:0};
const api=root.Fernwick={version:'1.0',ready:false,failed:false,begin,preload,reset,release,invalidate,
 counters:()=>({...counters,cached:active?active.tiles.size:0})};
let loading,art,meta,active,denied;
const files={};
const design=[
 // sprite, left, roof row, width, existing entrance, source warp, label
 ['center',3,5,6,6,'fernwick-center','CENTER'],
 ['gym',17,3,8,21,'fernwick-gym','GYM'],
 ['mart',18,13,6,21,'fernwick-mart','MART'],
 ['house',3,13,6,6,'fernwick-house',''],
 ['herbalist',29,15,6,32,'fernwick-cottage',''],
 ['pavilion',3,1,7,6,'fernwick-abilityhall','ABILITY HALL']
];
const buildings=design.map(([sprite,x,y,w,dx,to,label])=>({sprite,x,y,w,dx,to,label,dy:y+2}));
const groundKinds=new Set([...".,TtFSY%eAgnfBUHZIRD"]);
const props=new Set([...'TFSY%eAn']);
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
  if(!response.ok)throw Error('Missing Fernwick atlas');
  meta=await response.json();
  const paths=new Set([...Object.values(meta.frames).map(f=>f.file),...Object.values(meta.textures)]);
  await Promise.all([...paths].map(async f=>{
   files[f]=await decodeSheet(new URL(f,here).href);
  }));
  art=meta.frames;
  for(const [k,f] of Object.entries(art)){
   const im=files[f.file];
   if(f.x<0||f.y<0||!f.w||!f.h||f.x+f.w>im.width||f.y+f.h>im.height)throw Error(k+' exceeds its sprite sheet');
  }
  api.ready=true;
 })().catch(error=>{api.failed=true;console.warn('Fernwick art unavailable. Using the original renderer.',error)});
}
function reset(){counters.resets++;if(active)active.tiles.clear();active=null;denied=null}
/* Targeted invalidation: drop ONLY the cached chunks intersecting
 * the given "x,y" tiles; the scene and all other chunks survive.
 * Chunk pixels are baked from the raw layout, so a dropped chunk
 * rebuilds pixel-identically on next use. */
function invalidate(tiles){
 if(!active||!tiles?.length)return;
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
 return map.tiles.length===20&&map.tiles.every(r=>r.length===37)&&buildings.every(b=>
  map.tiles[b.dy][b.dx]==='D'&&map.warps.some(w=>w.x===b.dx&&w.y===b.dy&&w.to===b.to)&&
  [0,1,2].every(d=>[...map.tiles[b.y+d].slice(b.x,b.x+b.w)].every(k=>'RZUBDHI'.includes(k))));
}
function begin(scene){
 if(!enabled||api.failed)return null;
 const map=scene.map;
 if(map.id!=='fernwick'||map.indoor){
  if(active)reset();
  return null;
 }
 if(!api.ready){preload();return null}
 cancelRelease();
 if(denied===map.tiles)return null;
 if(active?.layout!==map.tiles||active?.unit!==scene.unit){
  reset();
  if(!verify(map)){denied=map.tiles;console.warn('Fernwick map layout changed. Using original artwork.');return null}
  active=new Town(map,scene.unit);counters.scenes++;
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
function medallion(c){
 c.save();c.translate(14,11);c.rotate(-.14);
 // An inlaid stone frond. Flush with the road, with no collision.
 dot(c,0,0,.736,'#735939');dot(c,0,0,.716,'#f1d495');dot(c,0,0,.677,'#9a8057');
 dot(c,0,0,.646,'#ecd2a4');dot(c,0,0,.548,'#ae905c');dot(c,0,0,.519,'#e2c295');
 for(let i=0;i<24;i++){c.rotate(Math.PI/12);dot(c,0,.597,i%3===2?.034:.012,i%3===2?'#607758':'#b08750')}
 c.rotate(.6);
 c.lineWidth=.027;c.strokeStyle='#61644a';c.beginPath();c.moveTo(0,.45);c.quadraticCurveTo(-.055,.21,0,-.37);c.stroke();
 for(let i=0;i<5;i++)for(let side of [-1,1]){
  const r=.22+Math.sin(.65*i)*.1-.026*i,y=.30-i*.122;
  c.save();c.translate(-.018,y);c.scale(side,1);c.fillStyle=i%2?'#6d855a':'#58765c';
  c.beginPath();c.moveTo(0,0);c.bezierCurveTo(.02,-.09,r*.4,-.12,r,-.23);c.quadraticCurveTo(r*.83,-.04,0,0);c.fill();c.restore();
 }
 c.restore()
}
const EDGE=4;
class Town{
 constructor(map,unit){
  this.layout=map.tiles;this.unit=unit;this.tiles=new Map();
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
  p.fillStyle='rgba(16,95,79,.22)';p.fillRect(ox,oy,EDGE,EDGE);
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
  p.save();p.clip(outline);repeat(files[meta.textures.stone],4);
  p.fillStyle='rgba(245,220,152,.07)';p.fillRect(ox,oy,EDGE,EDGE);
  if(ox<15&&ox+EDGE>13&&oy<12&&oy+EDGE>10)medallion(p);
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
   if(k==='.'||k==='f'){
    const a=hash(x,y,1);
    if(a>.59)stamp(p,a>.91?'stars':'fern',x+.16+hash(x,y,6)*.72,y+.2+hash(x,y,10)*.72,.16+hash(x,y,5)*.20,.14+hash(x,y,17)*.088);
    for(let z=0;z<3;z++)if(hash(x,y,20+z)>.56){
     const xx=x+hash(x,y,40+z),yy=y+hash(x,y,60+z);
     p.fillStyle='rgba(187,218,117,.26)';p.fillRect(xx,yy,.042,.017);p.fillRect(xx-.023,yy-.02,.014,.031)
    }
   }
   if(k==='g'){shadow(p,x+.5,y+.63,.81,.53,.67)}
   if(k==='.'&&x>2&&x<8&&y===8&&x!==6){
    const j=x%2===0?'daisies':'roses';stamp(p,j,x+.5,y+.47,.74,.46);
    stamp(p,'fern',x+.22,y+.5,.35,.21)
   }
   if(k==='.'&&x>15&&x<=17&&y===6){
    stamp(p,'blue',x+.41,y+.39,.71,.46);stamp(p,'stars',x+.65,y+.5,.43,.28)
   }
   if(k==='.'&&x===12&&y===8){stamp(p,'lavender',x+.3,y+.92,.55,.46)}
   if(k==='.'&&y===14&&x>=29&&x<35&&x!==31&&x!==33)stamp(p,'fern',x+.4,y+.8,.45,.38);
   if(k==='.'&&y===12&&x>=29&&x<34&&x!==31&&x!==29)stamp(p,'stars',x+.4,y+.72,.43,.29);
   if(k==='T'||k==='t'){shadow(p,x+.6,y+.87,.84,.38,.42);stamp(p,'fern',x+.28,y+.94,.48,.34)}
   if(k==='A'||k==='e'){shadow(p,x+.5,y+.8,.83,.46,.42)}
   if(k==='f')this.flowers(p,x,y);
   if(k==='F'||k==='S'||k==='n'||k==='%')shadow(p,x+.54,y+.89,.62,.18,.48);
  });
  if(this.tiles.size>=this.limit)this.tiles.delete(this.tiles.keys().next().value);
  this.tiles.set(key,c);return c;
 }
 flowers(p,x,y){
  const a=hash(x,y,12),b=hash(x,y,18);
  const trials=x>=28&&y<=7,front=x>=18&&x<=24&&y<=9;
  if(trials){
   // Low leaf clusters keep the entire flower tile traversable.
   const herb=y===3||y===5?'currant':x%3===2?'blue':y===4?'lavender':'roses';
   shadow(p,x+.5,y+.77,.63,.31,.63);
   if((x+y)%4===1||y===5)stamp(p,'berries',x+.49,y+.88,.91,.53);
   else stamp(p,herb,x+.42+(a-.5)*.21,y+.72+a*.12,.62+a*.22,.48+b*.18);
   stamp(p,y%2?'tulips':'daisies',x+.76,y+.88,.35,.34);
   if(a>.54)stamp(p,'stars',x+.19,y+.96,.3,.21);
   return
  }
  const s=front?['daisies','roses','tulips','lavender']:x>27?['lavender','blue','daisies','fern']:['daisies','tulips','marigold','roses'];
  const kind=s[Math.floor(a*s.length)],size=.35+.32*b;
  const fx=x+.42+(hash(x,y,90)-.5)*.26,fy=y+.65+(a-.5)*.32;
  shadow(p,fx,fy,.38,.19,.5);stamp(p,kind,fx,fy,size,size*.86);
  if(b>.21)stamp(p,a<.5?'stars':'fern',fx+.22,fy+.05,size*.6,size*.4);
  if(a>.43)stamp(p,s[(x+y)%s.length],fx+.33,y+.93,size*.46,size*.38)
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
  for(let y=Math.max(top,0);y<=Math.min(bottom,19);y++)for(let x=Math.max(lo,0);x<=Math.min(hi,36);x++){
   if(get(x,y)!=='g')continue;
   for(let i=0;i<3;i++){
    const off=Math.sin(ms*.0018+x*.71+y*.33+i*.3);
    const X=x+.16+i*.34+off*.032,Y=y+.84+(i===1?-.14:.04);
    stamp(c,i===1?'fern':'seedling',X,Y,.53,.51+off*.028);
    stamp(c,'fern',X-.01,Y+.09,.45,.27);
   }
  }
  c.restore()
 }
 covers(k){return groundKinds.has(k)}
 replaces(k,x,y){
  return props.has(k)||buildings.some(b=>x>=b.x&&x<b.x+b.w&&y>=b.y&&y<=b.dy)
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
  for(let y=top;y<=bottom+2;y++)for(let x=lo-1;x<=hi+1;x++){
   if(x<x0-3||x>x1+3||y<y0-2||y>y1+4)continue;
   const k=get(x,y);
   if(!props.has(k))continue;
   if(k==='T'){
    // Use broad crowns on the outskirts and slimmer trees beside the shops.
    const outer=x<=0||x>=36||y<=0||y>=19;
    if((x<0||x>36||y<0||y>19)&&((x+y)&1))continue;
    const h=hash(x,y,83),r=hash(x,y,92);
    const id=outer?(h>.85?'ivory':h<.14?'cypress':h>.73&&x%3===0?'cherry':'oak'):x===10&&y===7||x===25&&y===9||x===26&&y===14||x===8&&y===9?'cherry':(h<.20?'ivory':h<.63?'oak':'cypress');
    const height=outer?(y>=19?1.31+r*.26:2.04+r*.51):(id==='cypress'?1.78+r*.45:1.65+.37*r);
    const w=height*(id==='cypress'?.49:outer?(y>=19?1.11:.94):.82);
    add(x,y,.99,()=>{
     this.screened(c,x,y,actors,-w*.5,-height,w,height,(g)=>{
      stamp(g,id,0,-.05,w,height);
      if(!outer)stamp(g,h>.63?'stars':'fern',-.23,-.015,.40,.23)
     })
    });continue
   }
   add(x,y,.98,()=>this.object(c,k,x,y,get,ms))
  }
  // Particles travel a short distance from the actual tree which releases them.
  for(const [x,y] of [[8,9],[10,7],[25,9],[26,14]]){
   if(x<lo-2||x>hi+2||y<top-2||y>bottom+2||get(x,y)!=='T')continue;
   add(x,y,1.03,()=>{
    for(let i=0;i<6;i++){
     const q=(ms/5600+hash(x+i,y,19))%1;
     c.save();c.globalAlpha*=Math.sin(q*Math.PI)*.9;
     c.translate((i-3)*.32+Math.sin(q*7+i)*.26+.9*q,-1.6+2.52*q);c.rotate(i+q*4.5);
     c.fillStyle=i%2?'#ffbeb6':'#fff2cf';c.beginPath();c.ellipse(0,0,.042,.021,0,0,7);c.fill();c.restore()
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
  const l=b.x-b.dx-.5,w=b.w,h=b.sprite==='gym'?3.51:b.sprite==='mart'?3.15:3.32;
  const n=this.unit, f=art[b.sprite];
  shadow(c,l+w/2,.018,w*.67,.34,.68);
  this.screened(c,b.dx,b.dy,actors,l,-h,w,h,g=>{
   // Piecewise fit on each side of the doorway. Never move a warp.
   const src=Math.round(f.door*f.w),height=h/f.foot;
   g.drawImage(files[f.file],f.x,f.y,src,f.h,l,-h,-l+.004,height);
   g.drawImage(files[f.file],f.x+src,f.y,f.w-src,f.h,0,-h,w+l,height);
   if(b.label){
    const ww=b.label==='ABILITY HALL'?2.54:b.label==='CENTER'?1.54:1.19;
    const y=b.sprite==='gym'?-1.50:b.sprite==='mart'?-1.36:-1.28;
    g.save();g.translate(0,y);g.scale(1/n,1/n);
    const rect=(a,fill)=>{g.fillStyle=fill;g.beginPath();g.roundRect((-ww*.5+a)*n,(-.183+a)*n,(ww-2*a)*n,(.366-2*a)*n,Math.max(1,n*.058));g.fill()};
    rect(0,'#422619');rect(.019,'#f5ca7a');rect(.037,b.sprite==='mart'?'#193753':b.sprite==='center'?'#823332':'#134039');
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
   const txt=x===12?'FERNWICK':x===28?'GARDENS':x===23?'CAMP':x===8?'HALL':'FLIGHT';
   stamp(c,'sign',0,0,.92,.86);
   if(x===12||x===28||x===23){
    const n=this.unit;c.save();c.scale(1/n,1/n);
    c.fillStyle='#4b2a18';c.fillRect(-.344*n,-.54*n,.688*n,.194*n);
    c.font='bold '+Math.round(.121*n)+'px monospace';c.fillStyle='#ffe8a0';c.textAlign='center';c.textBaseline='middle';c.fillText(txt,0,-n*.425,n*.637);c.restore()
   }
   stamp(c,'stars',.32,.01,.31,.20)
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
   c.save();c.scale(flip,1);stamp(c,'lamp',.143,0,.65,1.48);
   glow(c,.295,-1.025,.38,'255,208,96',.48);c.restore()
  }else if(k==='n')stamp(c,'bench',0,-.06,1.015,.77);
  else if(k==='%'){
   stamp(c,'fountain',0,-.04,1.19,1.10);
   for(let i=0;i<4;i++){
    const q=(ms/830+i*.25)%1;
    dot(c,Math.cos(q*5+i*2)*.25,-.64-.21*Math.sin(q*3.14159),.019,'#eaffff')
   }
  }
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
   p.save();p.translate(i*.66+.28,-.25-h*.34);p.rotate(Math.PI);stamp(p,i%3===0?'ivory':'oak',0,0,1.91,1.22);p.restore()
  }
  p.globalCompositeOperation='source-atop';p.fillStyle='rgba(4,28,35,.72)';p.fillRect(0,0,8,2);
  this.leaves=cv;return cv
 }
 lights(lights){
  const {lo,hi,top,bottom,unit:n,step:m,left,up,ms,phase}=this.frame;
  const put=(x,y,r,a,warm,bloom)=>{
   if(x<lo-r||x>hi+r||y<top-r||y>bottom+r)return;
   lights.push({x:x*n-left,y:y*m-up,r:r*n,a,warm,bloom})
  };
  // Use the host's projected light list. The host still provides door, fire and player lights.
  const weight=phase==='eclipse'?.71:.58;
  for(const b of buildings){
   const y=b.dy+.09,w=b.w;
   if(b.dy<top-1||b.y>bottom+1)continue;
   for(const nx of [.22,.807])put(b.x+nx*w,y,1.51,.59*weight,'255,193,111',.116);
   if(b.sprite==='gym')put(b.dx+.5,y-1.37,2.05,.62,'231,233,152',.137);
  }
  put(6.39,8.3,2.75,.24,'255,200,136',.046);
  put(26,14.1,2.09,.19,'255,200,136',.019);
  put(32.8,16.4,3.23,.24,'255,200,136',.042);
  put(12.1,9.4,1.95,.36,'250,192,112',.077);
  put(14,10.6,3.5,.265,'247,224,142',.034);
  put(30.33,6.2,3.55,.31,'255,218,163',.075);
  put(18.9,8,2.28,.27,'254,220,180',.045);
  put(8.28,9.22,2.22,.245,'255,215,167',.044);
  for(let x of [24,26])put(x+.5,16.42,1.09,.39+.034*Math.sin(ms/175+x),'255,183,93',.113);
 }
}
})(window);
