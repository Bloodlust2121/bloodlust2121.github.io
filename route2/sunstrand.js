// Route 2 | From Granite Hollow to Mistral Port. All coordinates are zero-based.
// Classic script. Uses only its two-dimensional host renderer and the existing clock.
((root)=>{
'use strict';
const here=new URL('.',document.currentScript.src);
const enabled=new URLSearchParams(location.search).get('route2Sunstrand')!=='0';
/* Scenery-cache instrumentation (Dec 31 2026): resets, scene
 * creations, terrain-chunk builds, cache hits/misses and targeted
 * invalidations, read by the host's perf probe. This layer's
 * lifecycle was already keyed on map identity (the pattern the
 * other layers were aligned to); invalidate() gives overlay
 * changes the same bounded path everywhere. */
const counters={resets:0,scenes:0,builds:0,hits:0,misses:0,invalidated:0};
const api=root.Route2Sunstrand={version:'1.0',ready:false,failed:false,begin,reset,preload,release:reset,invalidate,
 counters:()=>({...counters,cached:active?active.cache.size:0}),
 stats:()=>active?'route2 '+active.cache.size+'/'+active.budget+' chunks '+active.misses+' builds':'host'};
let pending,active,denied;
const cuts={"sizes":{"apiary":[1536,1024],"grove":[1536,1024],"shore":[1536,1024],"quarry":[1536,1024],"floor":[1536,1024],"field":[1536,1024]},"frames":{"hive":["apiary",69,40,414,447],"skep":["apiary",563,49,407,437],"sun":["apiary",1041,42,456,442],"lupin":["apiary",21,535,462,458],"white":["apiary",512,634,504,328],"honey":["apiary",1081,526,389,474],"cypress":["grove",28,52,469,420],"linden":["grove",534,36,465,444],"pine":["grove",1033,46,489,429],"oat":["grove",18,572,479,369],"dune":["grove",536,586,488,349],"ledge":["grove",1024,688,506,203],"pool":["shore",18,152,470,324],"stack":["shore",556,19,432,479],"flag":["shore",1102,28,409,467],"drift":["shore",23,632,457,311],"thrift":["shore",538,620,459,334],"lily":["shore",1053,581,459,370],"fall":["quarry",5,73,507,361],"warning":["quarry",512,184,428,231],"quartz":["quarry",1037,97,461,338],"fence":["quarry",10,681,501,239],"lamp":["quarry",655,534,229,456],"board":["quarry",1106,556,351,428],"turf":["floor",9,9,494,494],"road":["floor",521,9,494,494],"sand":["floor",1033,9,494,494],"mint":["floor",9,521,494,494],"sea":["floor",521,521,494,494],"pond":["floor",1033,521,494,494],"blush":["field",10,39,490,436],"olive":["field",520,25,501,449],"bluff":["field",1031,17,494,472],"blades":["field",9,592,493,353],"poppy":["field",525,600,472,337],"bramble":["field",1030,603,487,339]}},expected=["0,10,granite,24,17","0,9,granite,24,16","39,10,mistral,1,11","39,9,mistral,1,10"],images=Object.create(null);
const surface=new Set([...'.T,gfF#vSWP=D~']),props=new Set([...'TF#vSDP=']);
const hash=(x,y,s=17)=>{
 let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(s,97531);
 h=Math.imul(h^(h>>>13),1274126177);
 return ((h^(h>>>16))>>>0)/4294967296;
};
let generation=0;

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
 if(!enabled||api.failed||pending)return pending;
 const ticket=generation;
 pending=Promise.all(Object.entries(cuts.sizes).map(async([k,size])=>{
  const pic=await decodeSheet(new URL(k+'.webp',here).href);
  if((pic.naturalWidth??pic.width)!==size[0]||(pic.naturalHeight??pic.height)!==size[1])throw Error('Invalid '+k+' sheet');
  return [k,pic]
 })).then(pairs=>{
  if(ticket!==generation)return;
  for(const [k,pic] of pairs)images[k]=pic;
  api.ready=true
 }).catch(e=>{if(ticket===generation){api.failed=true;console.warn('Route 2 kept the original scenery.',e)}})
 return pending;
}
function clear(){if(active){active.cache.clear();active=null}denied=null}
function reset(){
 counters.resets++;
 clear();generation++;pending=null;api.ready=false;api.failed=false;
 for(const k of Object.keys(images))delete images[k]
}
/* Targeted invalidation: drop ONLY the cached chunks intersecting
 * the given "x,y" tiles; the scene and all other chunks survive. */
function invalidate(tiles){
 if(!active||!tiles?.length)return;
 for(const t of tiles){
  const [x,y]=t.split(',').map(Number);
  if(!Number.isFinite(x)||!Number.isFinite(y))continue;
  if(active.cache.delete(Math.floor(x/EDGE)+128*Math.floor(y/EDGE)))counters.invalidated++;
 }
}
function verify(m){
 if(m?.tiles?.length!==33||m.warps?.length!==4)return false;
 let sig=5381;
 for(const row of m.tiles){
  if(typeof row!=='string'||row.length!==40)return false;
  for(let i=0;i<40;i++)sig=(Math.imul(sig,33)^row.charCodeAt(i))>>>0
 }
 return sig===755164379&&m.warps.every(w=>expected.includes([w.x,w.y,w.to,w.tx,w.ty].join(',')))&&new Set(m.warps.map(w=>w.x+64*w.y)).size===4
}
function begin(frame){
 const m=frame.map;
 if(!enabled||api.failed||m.id!=='route2'||m.indoor){if(active||pending)reset();return null}
 if(!api.ready){preload();return null}
 if(denied===m.tiles)return null;
 if(!active||active.grid!==m.tiles||active.unit!==frame.unit||active.warps!==m.warps){
  clear();if(!verify(m)){denied=m.tiles;console.warn('Route 2 layout differs. Keeping the host art.');return null}
  active=new Route(m.tiles,frame.unit);active.warps=m.warps;counters.scenes++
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
const wind=(x,y,ms)=>Math.sin((x-.67*y)*1.38-ms*.00225)+.38*Math.sin((x-.39*y)*2.34-ms*.00368);
// Continuous contours in map coordinates. Adjacent cells share their inside
// edges, exterior corners taper and world-space waves break the outline.
const deck=ch=>ch==='P'||ch==='='||ch==='D';
const water=ch=>ch==='W';
const dirs=[[0,-1],[1,0],[0,1],[-1,0]];
const bump=(x,y)=>.046*Math.sin(11*x+6*y)+.027*Math.sin(38*y-14*x)+.033*Math.cos(6*x-8*y)+.021*Math.sin(x*82+y*49);
function contour(path,x,y,test,margin=0,rough=.5){
 const out=dirs.map(([a,b])=>!test(x+a,y+b));
 const [u,r,d,l]=out;
 const L=x+(l?margin:-.04),R=x+1-(r?margin:-.04),T=y+(u?margin:-.04),B=y+1-(d?margin:-.04);
 const rad=.24+hash(x,y,22)*.16,round=[l&&u?rad:0,u&&r?rad:0,r&&d?rad:0,d&&l?rad:0];
 const ends=[[L,T],[R,T],[R,B],[L,B]];
 const sides=[[1,0],[0,1],[-1,0],[0,-1]];
 for(let k=0;k<4;k++){
  const [dx,dy]=sides[k],q=(k+1)%4,[a,b]=ends[k],[c,d]=ends[q];
  const sx=a+dx*round[k],sy=b+dy*round[k],ex=c-dx*round[q],ey=d-dy*round[q];
  if(k===0)path.moveTo(sx,sy);
  if(out[k])for(let j=1;j<16;j++){
   const t=j/16,X=sx+(ex-sx)*t,Y=sy+(ey-sy)*t,o=bump(X,Y)*rough*Math.min(1,6*t,6-6*t);
   path.lineTo(X+dy*o,Y-dx*o)
  }
  path.lineTo(ex,ey);
  if(round[q])path.quadraticCurveTo(c,d,c+sides[q][0]*round[q],d+sides[q][1]*round[q])
 }
 path.closePath()
}
function line(p,col,width,...points){
 p.beginPath();p.strokeStyle=col;p.lineWidth=width;p.moveTo(points[0],points[1]);
 for(let i=2;i<points.length;i+=2)p.lineTo(points[i],points[i+1]);
 p.stroke()
}
function boardwalk(p,x,y,get){
 // Five planks per tile. Every support is just outside the walking strip.
 const horizontal=get(x,y)==='='||get(x,y)==='D'||deck(get(x-1,y))||deck(get(x+1,y));
 p.save();p.translate(x+.5,y+.5);
 if(!horizontal)p.rotate(Math.PI*.5);
 const n=horizontal?get(x,y-1):get(x+1,y),s=horizontal?get(x,y+1):get(x-1,y);
 p.fillStyle='#432f2a';p.fillRect(-.507,-.503,1.014,1.009);
 for(let i=0;i<5;i++){
  const a=-.5+i*.2,k=hash(x,y,470+i),w=.192;
  const grad=p.createLinearGradient(a,-.49,a,.49);
  grad.addColorStop(0,'#936047');grad.addColorStop(.19,['#dba974','#c49267','#e8b577'][Math.floor(k*3)]);
  grad.addColorStop(.82,k<.5?'#b97d51':'#cb9968');grad.addColorStop(1,'#895937');
  p.fillStyle=grad;p.fillRect(a,-.496,w,.991);
  p.fillStyle='#ffda9277';p.fillRect(a+.004,-.48,.016,.95);
  p.fillStyle='#6741338b';p.fillRect(a+w-.014,-.5,.013,1);
  for(let q=0;q<8;q++){
   const s=a+.02+.14*hash(x+i*3,y,25+q),v=-.47+hash(x+i,y,78+q)*.7;
   line(p,q%2?'#633d294e':'#ffdd9477',.005+hash(x,y,4+q)*.005,s,v,s+.009,v+.09,s-.003,v+.15+k*.049)
  }
  if(k>.57)oval(p,a+.09,k-.76,.028,.048,'#68362396');
  for(const b of [-.35,.35]){oval(p,a+.10,b,.018,.017,'#483934');oval(p,a+.095,b-.007,.01,.008,'#ffeabb')}
 }
 for(const [ch,sy]of[[n,-1],[s,1]]){
  if(deck(ch))continue;
  const a=sy*.47;
  p.fillStyle='#4f3830';p.fillRect(-.51,a-.048,1.02,.103);
  p.fillStyle='#ac7450';p.fillRect(-.505,a-.05,1.01,.066);
  line(p,'#ffd697',.014,-.5,a-.047,.5,a-.047);
  if(ch==='W'){
   const rope=a-.124;
   line(p,'#4a3024',.034,-.4,rope,-.23,rope+.08,0,rope+.103,.23,rope+.08,.4,rope);
   line(p,'#ffe2a5',.015,-.4,rope,-.23,rope+.08,0,rope+.103,.23,rope+.08,.4,rope);
  }
  for(const u of [-.395,.395]){
   if(ch==='W'){p.fillStyle='#604436';p.fillRect(u-.058,a-.141,.12,.205);p.fillStyle='#cc935f';p.fillRect(u-.044,a-.127,.033,.17)}
   const lift=ch==='W'?.123:0;p.save();p.translate(0,-lift);
   oval(p,u+.018,a+.029,.07,.054,'#362b26aa');oval(p,u,a,.058,.054,'#5a3a2a');oval(p,u,a-.02,.055,.045,'#ebbe80');oval(p,u,a-.023,.032,.024,'#b67d4a');p.restore()
  }
 }
 p.restore()
}
const lamps=[[31.1,8.1],[32.89,10.9],[36.09,11.9],[37.91,11.1],[39.13,9.06],[13.13,22.85],[4.22,20.85],[9.44,27.64],[13.54,29.72]];
const plantBanks=[[14.35,23.63],[17.62,22.58],[18.63,23.66],[2.4,20.91],[3.52,21.89],[24.38,31.7],[26.62,30.72]];
class Route{
 constructor(grid,unit){
  this.grid=grid;this.unit=unit;this.cache=new Map();this.budget=12;this.misses=0;this.room=false;
  this.get=(x,y)=>grid[y]?.[x]??'T';
  this.clumps=Array.from({length:33},()=>[]);
  for(let y=0;y<33;y++)for(let x=0;x<40;x++){
   const k=grid[y][x];if(k!=='g'&&k!=='f')continue;
   const flowers=k==='f';
   for(let t=0;t<4;t++){
    const a=hash(x,y,100+t),b=hash(x,y,110+t),h=hash(x,y,120+t);
    const xx=x+.24+(t%2)*.501+(a-.50)*.333,yy=y+.37+(t>>1)*.599+(b-.5)*.246;
    const art=flowers?(x>20?(h>.83?'poppy':'lupin'):h<.61?'sun':h<.82?'poppy':'lupin'):x>=28?(h>.32?'dune':'blades'):h<.28||h<.46&&y<=9?'oat':'blades';
    const w=flowers?.32+a*.26:.72+a*.31;
    this.clumps[y].push({x:xx,y:yy,w,h:w*(flowers?.76:art==='oat'?.816:.665),art,phase:b})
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
  const cv=document.createElement('canvas'),n=this.unit,U=u*EDGE,V=v*EDGE,get=this.get;
  cv.width=cv.height=Math.round(EDGE*n);
  const p=cv.getContext('2d',{alpha:false});p.scale(cv.width/EDGE,cv.height/EDGE);p.translate(-U,-V);p.imageSmoothingEnabled=true;
  const each=fn=>{for(let j=V-2;j<V+EDGE+2;j++)for(let i=U-2;i<U+EDGE+2;i++)fn(i,j,get(i,j))};
  const flat=(color)=>{p.fillStyle=color;p.fillRect(U,V,EDGE,EDGE)};
  const rock=(x,y)=>x>=28&&y>=2&&y<=31&&get(x,y)==='#';
  const pool=(x,y)=>get(x,y)==='W'||rock(x,y)||deck(get(x,y));
  const beach=(x,y)=>x>=28&&x<=39&&y>=3&&y<=31||x>=26&&x<=27&&[',','~'].includes(get(x,y));
  const path=(x,y)=>get(x,y)===','&&x<28||x<0&&[9,10].includes(y);
  const wild=(x,y)=>get(x,y)==='g';
  texture(p,'turf',U,V,5.91);
  const grad=p.createLinearGradient(0,5,30,16);
  grad.addColorStop(0,'#10534b80');grad.addColorStop(.43,'#14593f6f');grad.addColorStop(.79,'#2c784456');grad.addColorStop(1,'#6a95706e');flat(grad);
  if(V+EDGE>19){const g=p.createLinearGradient(0,19,0,31);g.addColorStop(0,'#16776600');g.addColorStop(.4,'#0c81714a');g.addColorStop(1,'#adae3247');flat(g)}
  // Wind-shaped patches stay fixed to world positions through camera movement.
  each((x,y,k)=>{
   const h=hash(x,y,31),b=hash(x,y,27);
   if(k==='T'||k==='#')glow(p,x+.5,y+.56,1.3,'5,53,53',.48);
   else if(h>.62)glow(p,x+.2,y+.85,.59+h*.64,b>.49?'205,218,92':'4,90,66',.27);
  });
  function mask(test,art,size,tint,edge,rough){
   const outline=new Path2D();let count=0;
   each((x,y)=>{if(test(x,y)){contour(outline,x,y,test,edge,rough);count++}});
   if(!count)return;
   p.save();p.clip(outline);
   if(art)texture(p,art,U,V,size);
   if(tint)flat(tint);
   p.restore()
  }
  mask(wild,null,0,'#1a533c85',.041,.84);
  mask(path,null,0,'#61402391',-.063,.77);
  mask(path,'road',4.7,'#cd925827',.001,.69);
  mask(beach,'sand',4.2,'#ffdd9415',-.074,1.14);
  mask((x,y)=>get(x,y)==='~',null,0,'#6ab8ae65',-.018,1.3);
  mask(pool,'sea',5.7,null,-.022,.71);
  mask((x,y)=>x<28&&pool(x,y),'pond',3.87,'#0070715a',-.022,.71);
  // Soft turquoise shallows frame the channels, while the land stays legible.
  if(U+EDGE>=28&&U<=40&&V+EDGE>=3&&V<=32){
   const tide=document.createElement('canvas');tide.width=tide.height=cv.width;
   const q=tide.getContext('2d');q.scale(tide.width/EDGE,tide.height/EDGE);q.translate(-U,-V);
   let coast=new Path2D();
   each((x,y,k)=>{
    if(x>=28&&pool(x,y))contour(coast,x,y,pool,-.022,.71)
   });
   q.clip(coast);
   for(let y=Math.max(3,V-3);y<Math.min(32,V+EDGE+3);y++)for(let x=Math.max(27,U-3);x<Math.min(40,U+EDGE+3);x++){
    const k=get(x,y);
    if(k==='W')continue;
    const r=k==='T'?1.26:deck(k)?1.82:2.91;
    glow(q,x+.5,y+.5,r,'255,255,255',k==='T'?.37:.65)
   }
   q.globalCompositeOperation='source-in';
   // One draw under source-in, even when this chunk straddles a texture period.
   const layer=document.createElement('canvas');layer.width=layer.height=tide.width;
   const g=layer.getContext('2d');g.scale(layer.width/EDGE,layer.width/EDGE);g.translate(-U,-V);texture(g,'mint',U,V,4.67);
   q.drawImage(layer,U,V,EDGE,EDGE);
   p.drawImage(tide,U,V,EDGE,EDGE);tide.width=layer.width=1;
  }
  each((x,y,k)=>{
   let a=hash(x,y,28),b=hash(x,y,32),h=hash(x,y,67);
   const shore=x>=28;
   if(k===','||k==='~'){
    for(let j=0;j<(k==='~'?4:3);j++){
     const q=x+.04+.92*hash(x,y,340+j),r=y+.04+.92*hash(x,y,300+j);
     chip(p,q,r,.09+.42*hash(x,y,205+j),j===4&&!shore)
    }
    if(shore&&k==='~'&&h<.12&&x%2===0)stamp(p,'drift',x+.50,y+.68,.58,.33);
    if(x<27){
     for(let j=0;j<4;j++){
      const [dx,dy]=dirs[j];if(path(x+dx,y+dy)||'gWP=#'.includes(get(x+dx,y+dy)))continue;
      const q=x+.5+dx*.543+dy*(a-.5)*.65,r=y+.63+dy*.53+dx*(b-.5)*.68;
      const w=.21+.28*b;stamp(p,h<.26?'poppy':x>=22?'dune':'blades',q,r,w,w*.68)
     }
    }
   }
   if(k==='.'||k==='T'){
    if(a<.21||k==='T'){
     const w=k==='T'?.625+.4*b:.24+b*.36;
     const art=k==='T'&&b>.52?'bramble':h>.79?(y<20?'poppy':'lupin'):x>=24?'thrift':'blades';
     stamp(p,art,x+.34+.38*h,y+.39+b*.49,w,w*.61)
    }
    if(k==='.'&&b>.82)for(let i=0;i<4;i++)chip(p,x+.49+.36*hash(i+x,y),y+.38+.3*hash(x,i+y),a*.35,true);
   }
   if(k==='g'){
    stamp(p,shore?'dune':b<.59?'oat':'blades',x+.35+.32*h,y+.83,.97,.83);
    if(get(x,y+1)!=='g')stamp(p,shore?'dune':'blades',x+.22+.52*b,y+1.051,.69,.45)
   }
   if(k==='f'){
    glow(p,x+.5,y+.5,.821,'38,81,37',.74);
    for(let j=0;j<3;j++){
     const ox=hash(x,y,10+j),oy=hash(x,y,40+j);
     const size=.35+.36*oy;
     stamp(p,ox<.39?'poppy':j===1?'blades':'oat',x+.06+.91*ox,y+.31+.67*oy,size,size*.59)
    }
   }
   if(k==='v'){shadow(p,x+.5,y+.944,.84,.30,.67);stamp(p,'ledge',x+.5,y+1,1.09,.68)}
   if(k==='W'){
    if(!shore){
     const bank=get(x,y-1)!=='W'||get(x-1,y)!=='W'||get(x+1,y)!=='W'||get(x,y+1)!=='W';
     if(bank)for(let j=0;j<3;j++){
      const k=hash(x,j,y),sx=x+.15+j*.34;
      if(get(x,y+1)!=='W'&&k>.17)stamp(p,k<.52?'dune':'bramble',sx,y+1.14,.37+.53*k,.21+.28*k);
      if(get(x,y-1)!=='W'&&hash(y,j,x)>.29)stamp(p,k<.58?'blades':'poppy',sx,y+.08,.29+.27*k,.17+.19*k)
     }
    }
    for(const [dx,dy]of dirs){
     if(pool(x+dx,y+dy))continue;
     const sand=shore&&get(x+dx,y+dy)!=='T';
     p.save();p.translate(x+.5+dx*.5,y+.5+dy*.5);p.rotate(Math.atan2(dx,-dy));
     const g=p.createLinearGradient(0,-.06,0,.39);
     g.addColorStop(0,sand?'#fbf1b9cc':'#122f30e8');g.addColorStop(.39,sand?'#76e7cf8c':'#15534f88');g.addColorStop(1,'#4cb5a100');
     p.fillStyle=g;p.fillRect(-.505,-.04,1.01,.43);
     for(let t=0;t<13;t++){
      const q=hash(x+t*13,y,510),r=hash(x,y+t,224);
      if(sand){oval(p,-.49+t*.081,.014+r*.053,.04+.038*q,.022+.035*q,'#f4fffdb3')}
      else {chip(p,-.48+t*.08,r*.08-.01,q,true);if(q>.815)stamp(p,shore?'thrift':'blades',-.48+t*.08,.038,.39,.33)}
     }
     p.restore()
    }
   }
   if(k==='.'&&x<27&&b>.69&&a>.27){
    for(let j=0;j<4;j++){
     const px=x+hash(x+j,y,78),py=y+hash(x-j,y,64),sz=.12+.22*hash(x,y+j,53);
     stamp(p,h>.72?'poppy':h>.59?'lupin':'blades',px,py,sz,sz*.71)
    }
   }
   if(k==='.'&&y>19&&h<.22&&b>.48)stamp(p,y>24?'poppy':'lupin',x+.53,y+.814,.37+.24*h,.25+.25*h);
   if(k==='T'||k==='F'||k==='#'||k==='S')shadow(p,x+.57,y+.87,k==='T'?1.09:.859,k==='T'?.6:.35,.64);
  });
  for(const [x,y]of plantBanks)if(x>=U-1&&x<U+EDGE+1&&y>=V-1&&y<V+EDGE+1)stamp(p,'lily',x,y,.91,.61);
  each((x,y,k)=>{if(deck(k))shadow(p,x+.59,y+1.04,1,.37,.84)});
  each((x,y,k)=>{if(deck(k))boardwalk(p,x,y,get)});
  cache.set(key,cv);this.misses++;
  while(cache.size>this.budget){const first=cache.keys().next().value;const old=cache.get(first);cache.delete(first);old.width=old.height=1}
  return cv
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
   c.drawImage(this.chunk(u,v),a,d,Math.round(x+EDGE*n)-a,Math.round(y+EDGE*m)-d)
  }
  c.translate(-jt,-F);c.scale(n,m);
  // Narrow interference lines and advancing wash on the wet side of a shore.
  // The regular light glints, rain, wakes and reflections still run in the host.
  const get=this.get,time=ms*.001;
  for(let j=Math.max(0,Math.floor(y0)-1);j<=Math.min(32,Math.ceil(y1)+1);j++){
   for(let i=Math.max(0,Math.floor(x0));i<=Math.min(39,Math.floor(x1));i++){
    if(!water(get(i,j)))continue;
    const phase=hash(i,j,589)*6.283;
    const k=Math.sin(2*time+phase),shore=i>=28;
    const a=i+.51+.245*Math.sin(.77*time+phase),y=j+.49+.31*Math.cos(phase+time);
    c.globalAlpha=.14+.11*k;
    oval(c,a,y,(shore?.15:.08)+.056*k,.014,'#d0ffff');
    oval(c,a+.09,y+.045,.055-.028*k,.009,'#f4ffff');
    c.globalAlpha=1;
    if(!shore)continue;
    for(const [dx,dy]of dirs){
     const ch=get(i+dx,j+dy);
     if(!['~',',','g','S'].includes(ch))continue;
     c.save();c.translate(i+.5+dx*.5,j+.5+dy*.5);c.rotate(Math.atan2(dx,-dy));
     const lift=.08+.071*Math.sin(time*2.18+j*.97+i*1.25);
     c.strokeStyle='rgba(251,255,240,'+(.37+lift*2)+')';c.lineWidth=.024;c.beginPath();
     for(let m=0;m<=12;m++){const offset=.034*Math.cos(phase+m*1.02+time*2)+lift;c.lineTo(m/12-.5,offset)}
     c.stroke();c.restore()
    }
   }
   for(const plant of this.clumps[j]){
    const {x,y,w,h,phase,art}=plant;
    if(x<x0-.68||x>x1+.68||y<y0-.14||y>y1+1.04)continue;
    const wave=wind(x,y,ms);
    const lean=.109*wave+.047*Math.sin(ms*.0034+phase*6.28);
    c.save();c.translate(x,y);c.transform(phase<.35?-1:1,0,-lean,1-.034*wave,0,0);stamp(c,art,0,0,w,h);c.restore();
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
   stamp(c,x>27?'dune':'blades',dx,1.03,.48,.247+.022*f)
  }
  c.restore()
 }
 queue(list,project,c,actors){
  const {lo,hi,top,bottom,unit:n,step:m,left,up,get,ms}=this.frame;
  const [x0,x1,y0,y1]=this.frame.visible||[lo,hi,top,bottom];
  const add=(x,y,z,fn)=>list.push({sortY:y+z,draw:project(x,y,()=>{
   c.save();c.imageSmoothingEnabled=true;c.translate((x+.5)*n-left,(y+1)*m-up);c.scale(n,n);fn();c.restore()
  })});
  const sec=ms*.001;
  for(let y=Math.floor(y0)-1;y<=Math.ceil(y1)+3;y++)for(let x=Math.floor(x0)-3;x<=Math.ceil(x1)+2;x++){
   const k=get(x,y);
   if(!props.has(k))continue;
   const h=hash(x,y,35),b=hash(x,y,62),outer=x<0||x>=40||y<0||y>=33;
   if(outer&&((x+y)&1))continue;
   if(k==='T'){
    const strand=x>=27&&y>=2&&y<=31;
    if(strand){
     // Barrier faces behind the coast and on the sea-facing rim.
     const big=(x*7+y*11)%5===0||x===27&&y===7;
     const width=big?1.65:1.21+.31*b,height=big?1.83:1.07+h*.36;
     add(x,y,.06,()=>this.screened(c,x,y,actors,-width/2,-height,width,height,p=>stamp(p,big?'bluff':h<.44?'stack':h<.76?'pool':'quartz',0,0,width,height)));
     continue
    }
    if(outer&&x<0&&(y===9||y===10))continue;
    const south=y>=19,tree=south?(h<.51?'olive':h<.63?'linden':h<.74?'blush':'pine'):(h<.37?'cypress':h<.59?'olive':h<.91?'pine':'bluff');
    const cramped=(y===19||y===25||y===32)&&[9,11,20,22,17,18,19].includes(x);
    const w=(cramped?1.38:outer?2.02:1.76)+b*(cramped?.30:.74);
    const ht=w*(tree==='cypress'?.92:.96+.11*h);
    const dir=h<.17||x===9||x===20?-1:1;
    const shift=dir*(tree==='cypress'?.19:tree==='olive'?.115:tree==='pine'?.096:tree==='blush'?.16:0)*w;
    const anchor=tree==='bluff'?-.025:-.05;
    add(x,y,.045,()=>{
     this.screened(c,x,y,actors,shift-w/2,anchor-ht,w,ht,p=>{
      p.save();p.translate(shift,anchor);p.scale(dir,1);stamp(p,tree,0,0,w,ht);p.restore()
     });
     if(h<.44)stamp(c,south?'lupin':'bramble',-.20,.008,.52,.34)
    });
   }else if(k==='#'){
    if(x>27){
     const w=x===30?1.43:1.27,ht=x===30?1.82:.86;
     add(x,y,.02,()=>this.screened(c,x,y,actors,-w/2,-ht,w,ht,p=>stamp(p,x===30?'stack':'pool',0,-.04,w,ht)))
    }else if(x>=8&&x<=10&&y>=12&&y<=15){
     if(y===13&&x===9){
      add(x,y,.05,()=>this.screened(c,x,y,actors,-1.62,-2.31,3.24,2.31,p=>stamp(p,'fall',0,0,3.24,2.31)))
     }else if(y===14){
      add(x,y,.035,()=>{stamp(c,'quartz',0,-.07,1.21,.85+.24*b);if(x===8)stamp(c,'poppy',-.32,.04,.63,.39)})
     }else if(y===15)add(x,y,.04,()=>{stamp(c,'quartz',0,-.16,1.09,.89);stamp(c,'warning',0,0,1.01,.61)})
    }else{
     if(y===4&&x===13)add(x,y,.04,()=>this.screened(c,x,y,actors,-.53,-1.67,2.12,1.67,p=>stamp(p,'bluff',.53,0,2.12,1.67)));
     if(y!==4)add(x,y,.03,()=>stamp(c,x===15||x===13?'bramble':'quartz',0,-.08,1.27,x===13?.83:1.09))
    }
   }else if(k==='F'){
    const bees=y>24,across=get(x+1,y)==='F'||get(x-1,y)==='F';
    add(x,y,.043,()=>{
     if(bees&&y===26){
      stamp(c,'white',0,-.23,1.14,.62);stamp(c,x%3===0?'skep':'hive',0,-.014,.85,.97+b*.133)
     }else if(across){
      stamp(c,'fence',0,-.09,1.13,.661);
      if(h>.68)stamp(c,'poppy',.22,-.017,.48,.32)
     }else{
      // Side-on fence, keeping the centre of the lane open.
      for(let i=0;i<2;i++){
       const x=i*.115-.064;
       line(c,'#523d32',.1,x,-1.14,x,-.16);line(c,bees?'#f5e4c3':'#c48850',.061,x,-1.14,x,-.16)
      }
      c.fillStyle='#44372d';c.fillRect(-.112,-.848,.212,.709);c.fillStyle=bees?'#dcb07a':'#885035';c.fillRect(-.085,-.823,.131,.626);
      c.fillStyle=bees?'#ffedcc':'#cb8a56';c.fillRect(-.074,-.82,.05,.61);oval(c,0,-.823,.111,.068,'#553d2d');oval(c,0,-.847,.092,.051,bees?'#ffffeb':'#e2ae71');
      line(c,'#e8c69a',.027,-.111,-.63,.108,-.66);line(c,'#c18c57',.025,-.111,-.57,.108,-.593)
      if(bees&&((y===28&&x===9)||(y===29&&x===13)))stamp(c,'skep',0,0,.70,.81);
      else if(h>.48)stamp(c,bees?'lupin':'bramble',-.18,0,.59,.4)
     }
    })
   }else if(k==='S'){
    const label=x===28?'STRAND':x===2?'RTE 2':y===15?'CLOSED':y===26?'HIVES':'POND';
    add(x,y,.055,()=>{
     stamp(c,y===26?'honey':'board',0,-.036,1.05,1.16);
     c.fillStyle='#442d22';c.textAlign='center';c.textBaseline='middle';c.font='bold '+(.156*n)+'px sans-serif';
     c.save();c.scale(1/n,1/n);c.fillText(label,0,-n*(y===26?.648:.754),n*.76);c.restore()
    })
   }
  }
  for(const [a,b]of lamps){
   if(a<x0-.55||a>x1+.55||b<y0||b>y1+1)continue;
   const i=Math.floor(a),j=Math.floor(b);
   add(i,j,.074,()=>{stamp(c,'lamp',a-i-.50,b-j-1,.289,.657)})
  }
  for(const [x,y]of [[29,5],[30,14],[36,16]]){
   if(x<x0-2||x>x1+1||y<y0||y>y1+3)continue;
   add(x,y,.08,()=>{c.save();c.translate(-.18,y===14?-1.38:-.39);c.transform(1,0,-.025*wind(x,y,ms),1,0,0);stamp(c,'flag',.239,0,1.094,1.239);c.restore()})
  }
  // Bees are decorative. Keep the actual quest target and Willa clear.
  if(y1>24&&y0<31&&this.frame.phase!=='night'&&this.frame.phase!=='eclipse')for(let j=0;j<11;j++){
   const phase=sec*(.8+.37*hash(j,3))+j*2.58;
   const x=(j<8?3.51+.48*j:23.75+.65*(j-8))+.487*Math.sin(phase),y=26.98+.97*Math.sin(j*1.57+sec*.63)+Math.sin(phase*2.7)*.14;
   if(x<x0-.4||x>x1+.4)continue;
   const i=Math.floor(x),r=Math.floor(y);
   add(i,r,.14,()=>{
    const dx=x-i-.46,dy=y-r-.95;
    oval(c,dx,dy+.21,.068,.025,'#28192061');oval(c,dx,dy,.059,.038,'#462619');oval(c,dx-.009,dy,.025,.035,'#ffbd21');
    oval(c,dx+.01,dy-.039,.023+.015*Math.sin(sec*35),.031,'#ffffffd4')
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
  const g=cv.getContext('2d');g.clearRect(0,0,cv.width,cv.height);g.save();g.scale(n,n);g.translate(-l+.09,-t+.11);
  paint(g);g.globalCompositeOperation='destination-out';
  for(const [xx,yy] of covers){
   g.save();g.translate(xx,yy);g.scale(.73,1.02);
   const a=g.createRadialGradient(0,0,.22,0,0,1);
   a.addColorStop(0,'rgba(0,0,0,.95)');a.addColorStop(.55,'rgba(0,0,0,.81)');a.addColorStop(1,'rgba(0,0,0,0)');
   g.fillStyle=a;g.fillRect(-1,-1,2,2);g.restore()
  }
  g.restore();c.drawImage(cv,0,0,W,H,l-.09,t-.11,W/n,H/n);
 }
 lights(out){
  const {unit:n,step:m,left,up,ms,visible,lo,hi,top,bottom}=this.frame;
  const [x0,x1,y0,y1]=visible||[lo,hi,top,bottom];
  for(const [x,y]of lamps){
   if(x<x0-2||x>x1+2||y<y0-2||y>y1+2)continue;
   out.push({x:x*n-left,y:y*m-up-n*.48,r:n*(1.65+.024*Math.sin(ms*.007+y)),a:.33+.013*Math.cos(ms*.009+x),warm:'255,172,74',bloom:.107})
  }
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
   p.save();p.translate(.25+i*.847,-.553-.18*hash(i,5));p.rotate(Math.PI);stamp(p,i%3===0?'cypress':'pine',0,0,2.05,1.24);p.restore()
  }
  p.globalCompositeOperation='source-atop';p.fillStyle='#12332c96';p.fillRect(0,0,8,1.37);
  this.topSheet=cv;return cv
 }
}
})(window);
