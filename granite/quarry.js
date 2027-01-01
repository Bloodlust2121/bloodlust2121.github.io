// Granite Hollow • A town carved from living rock | local Canvas scenery, 1.0
// Classic script. Uses only its two-dimensional host renderer and the existing clock.
((root)=>{
'use strict';
const here=new URL('.',document.currentScript.src);
const enabled=new URLSearchParams(location.search).get('graniteArt')!=='0';
/* Scenery-cache instrumentation (Dec 31 2026): resets, scene
 * creations, terrain-chunk builds, cache hits/misses and targeted
 * invalidations, read by the host's perf probe. reset() is
 * disposal only (map exit, zone release, failed-asset retry);
 * overlay changes go through invalidate(), which drops single
 * chunks and keeps the scene alive. */
const counters={resets:0,scenes:0,builds:0,hits:0,misses:0,invalidated:0};
const api=root.GraniteHollow={version:'1.0',ready:false,failed:false,begin,reset,preload,release,invalidate,
 counters:()=>({...counters,cached:active?active.cache.size:0}),
 stats:()=>active?active.room?active.id:'granite '+active.cache.size+'/'+active.budget+' chunks '+active.misses+' builds':'host'};
let pending,active,denied;

const cuts={"sizes":{"north":[1536,1024],"south":[1536,1024],"civic":[1536,1024],"rooms":[1536,1024],"crag":[1536,1024],"trade":[1536,1024],"floor":[1536,1024],"works":[1472,888]},"frames":{"gym":["north",5,6,759,498],"clinic":["north",778,70,748,412],"station":["north",17,507,734,505],"home":["north",768,527,768,476],"freight":["south",11,11,746,482],"dome":["south",778,6,747,479],"mart":["south",8,522,752,481],"crane":["south",768,512,760,491],"founder":["civic",82,1,326,503],"basin":["civic",533,27,463,460],"shaft":["civic",1030,93,500,376],"brazier":["civic",143,507,233,507],"board":["civic",546,520,444,491],"wild":["civic",1027,527,495,481],"orrery":["rooms",65,7,383,494],"meds":["rooms",543,12,450,476],"bounty":["rooms",1041,12,477,480],"stove":["rooms",42,523,426,481],"shop":["rooms",518,520,498,484],"scale":["rooms",1038,535,487,462],"bluff":["crag",13,15,488,483],"gorge":["crag",520,13,491,485],"timber":["crag",1035,27,487,464],"juniper":["crag",13,515,484,497],"cart":["crag",527,577,481,379],"crown":["crag",1050,522,460,493],"cask":["trade",65,11,374,489],"pane":["trade",544,5,438,497],"tools":["trade",1034,13,490,489],"bunk":["trade",78,532,348,482],"bench":["trade",522,633,493,286],"plinth":["trade",1065,515,428,493],"sage":["floor",5,5,502,502],"stone":["floor",517,5,502,502],"pit":["floor",1029,5,502,502],"slate":["floor",5,517,502,502],"plank":["floor",517,517,502,502],"cream":["floor",1029,517,502,502],"sunTent":["works",2,2,299,292],"seaTent":["works",370,2,328,292],"hearth":["works",738,2,364,211],"rail":["works",1106,2,364,248],"blades":["works",2,298,364,213],"shale":["works",370,298,364,198],"wall":["works",738,298,364,200],"heather":["works",1106,298,364,282],"register":["works",2,594,364,157],"books":["works",370,594,364,176],"desk":["works",738,594,364,154],"care":["works",1106,594,364,154]}}, expected={"granite":{"dataSHA256":"51fa6fbc7b2d3c3d0a7630e5c5e8a1cc0b61a9731bd268793a88b5e086007c0e","size":[26,32],"indoor":false,"signature":2207232825,"tilesSHA256":"e4dc4f8ee3e26469528e054b906967e6ea3232dac033aaa56c60abf61ee5e370","warps":["12,11,granite-station,6,8","12,31,route1,12,1","13,31,route1,13,1","16,29,granite-freight,7,9","20,11,granite-gym,7,11","20,21,granite-mart,6,8","25,16,route2,1,10","25,17,route2,1,11","6,11,granite-center,6,8","6,21,granite-house,5,7","6,29,granite-abilityhall,6,8"],"signs":["11,15","11,3","16,3","18,30","2,14","23,8","24,14","24,26","8,30"],"npcs":["cq-chansey-may,6,13","cq-quarry-giver,15,17","cq-quarry-witness,8,16","flight-granite,20,27","flight-granite-pidgeot,21,27","gate-granite,24,15","granite-contest,15,4","granite-hank,6,5","granite-kid,20,15","granite-meowth,10,15","granite-miner,10,19","granite-ruth,20,4","granite-salesman,8,13","granite-tess,19,5","granite-wren,16,7","hpetra-pail,20,15","lunar-portal,19,14","p30-piet,21,30","q25-bram,14,7","q25-marta,10,16","tablet-quarry,21,14"]},"granite-center":{"dataSHA256":"e72811eeb02fc1d04546d13d4b63049e84ff1c96be77154aee9e7159fb52ee63","size":[13,10],"indoor":true,"signature":2793256139,"tilesSHA256":"dfe1bb4d6ac61b56232d6a5e8a7965980decbe1a624c52d1772b6a4dd325179a","warps":["6,9,granite,6,12"],"signs":["2,2"],"npcs":["granite-alakazam,4,1","granite-guest,3,6","granite-link,2,1","granite-nurse,6,1","granite-pc,10,1"]},"granite-station":{"dataSHA256":"bd9642505d1b001f42d4d8e9cae33c3c41ee961881aa885b0007583a16245377","size":[13,10],"indoor":true,"signature":1298433607,"tilesSHA256":"ef0d840aeb96a3de172793e2282e1f4bcaf06302a92b676b2d6fe042f16b4618","warps":["6,9,granite,12,12"],"signs":["10,2"],"npcs":["granite-detainee,2,2","granite-jenny,6,1"]},"granite-gym":{"dataSHA256":"b622301fb7e4fd0549bf16b90ac1a59647a084d5c27f9603fb83ca3d036be59e","size":[15,13],"indoor":true,"signature":4239069838,"tilesSHA256":"97eccec69e2fb1bd4f62896151be975995e6caa734ec5b8ef2bc40d83da3c486","warps":["7,12,granite,20,12"],"signs":[],"npcs":["granite-guide,5,11","gym1-t1,4,7","gym1-t2,10,5","mara,7,2"]},"granite-house":{"dataSHA256":"ea22d0e746b8986ce047310beeeeed5f986028e7c65e75a9b6d05a582ee218bd","size":[11,9],"indoor":true,"signature":3395324577,"tilesSHA256":"ab8aeb48aa5091a0474a6c4296be114a39ae3e5b22c059e77f7117643d713e31","warps":["5,8,granite,6,22"],"signs":[],"npcs":["granite-wife,4,3"]},"granite-mart":{"dataSHA256":"8c30118405a72025f0e3fb5dc7392517ae719125b263e7d2952226c227ef1591","size":[13,10],"indoor":true,"signature":69958494,"tilesSHA256":"0c8022e81aa074eb78a9c6db1b9643c2a5b6a44de5e63877a1beec870e44d175","warps":["6,9,granite,20,22"],"signs":[],"npcs":["granite-clerk,3,1","granite-shopper,9,6"]},"granite-abilityhall":{"dataSHA256":"1d648e25d0b91a88b5d5092c80e982306ec51993bcfc3072e78cc521a98603ee","size":[13,10],"indoor":true,"signature":3110592198,"tilesSHA256":"e55fd6067a595f1cb37e37030904fb74b6abc17018a354957d5f4b763f6c0039","warps":["6,9,granite,6,30"],"signs":["2,2"],"npcs":["granite-abilitystudent,3,6","granite-abilitytrainer,6,1"]},"granite-freight":{"dataSHA256":"2dae8b667c62a0453f81823e6280fc0cb5a9fa249e9c0919d4d370889c9f40e8","size":[15,11],"indoor":true,"signature":253245325,"tilesSHA256":"9a5128bc9f1002267998e8562f2d562ee8806f5003a9602c0d5f2b936de6bfa0","warps":["7,10,granite,16,30"],"signs":["13,9"],"npcs":["lair-deepworks,13,2","p30-freight-clerk,7,6","p30-freight-foreman,11,8","p30-freight-watchman,3,3"]}},images=Object.create(null);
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
 })).then(()=>api.ready=true).catch(e=>{api.failed=true;console.warn('Granite Hollow kept the original scenery.',e)});
 return pending;
}
function reset(){counters.resets++;if(active){active.cache.clear();active=null}denied=null}
/* Targeted invalidation: drop ONLY the cached chunks intersecting
 * the given "x,y" tiles. Town scenes keep every other chunk;
 * Room scenes are a single baked canvas with no per-chunk cache,
 * so there is nothing sectional to drop — the room is untouched
 * (its pixels never depended on overlay state). */
function invalidate(tiles){
 if(!active||active.room||!tiles?.length)return;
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
 const a=expected[m.id];
 if(!m.tiles||!m.warps||m.tiles.length!==a.size[1]||m.warps.length!==a.warps.length||!!m.indoor!==a.indoor)return false;
 let h=5381;
 for(let r of m.tiles){
  if(r.length!==a.size[0])return false;
  for(let i=0;i<r.length;i++)h=(Math.imul(h,33)^r.charCodeAt(i))>>>0
 }
 return h===a.signature&&m.warps.map(w=>[w.x,w.y,w.to,w.tx,w.ty].join(',')).sort().every((s,i)=>s===a.warps[i])
}
function begin(frame){
 const m=frame.map;
 if(!enabled||api.failed||!Object.hasOwn(expected,m.id)){if(active)reset();return null}
 if(!api.ready){preload();return null}
 cancelRelease();
 if(denied===m.tiles)return null;
 if(!active||active.grid!==m.tiles||active.unit!==frame.unit||active.id!==m.id||active.exits!==m.warps){
  reset();if(!verify(m)){denied=m.tiles;console.warn('Granite Hollow map differs. Keeping stock art.');return null}
  try{
   active=m.indoor?new Room(m,frame.unit):new Town(m,frame.unit);
   counters.scenes++;if(active.room)counters.builds++;
   active.exits=m.warps;
  }catch(e){reset();denied=m.tiles;console.warn('Granite Hollow kept stock art',e);return null}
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

const tau=Math.PI*2;
function rect(c,x,y,w,h,fill){c.fillStyle=fill;c.fillRect(x,y,w,h)}
function line(c,col,w,...pts){
 c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(pts[0],pts[1]);
 for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);c.stroke()
}
function ring(c,x,y,r,t,col){c.beginPath();c.arc(x,y,r,0,tau);c.strokeStyle=col;c.lineWidth=t;c.stroke()}
function diamond(c,x,y,r,col){c.save();c.translate(x,y);c.rotate(Math.PI/4);rect(c,-r,-r,2*r,2*r,col);c.restore()}
function seal(c,x,y,r,n,metal='#d99a4e',fill='#1e2a3a'){
 c.save();c.translate(x,y);c.scale(r,r);
 oval(c,0,0,1,1,fill);
 for(const [z,t,col] of [[1,.063,'#25182d97'],[.978,.022,'#f4c389'],[.92,.053,metal],[.80,.016,metal],[.55,.012,metal]])ring(c,0,0,z,t,col);
 for(let i=0;i<n;i++){
  diamond(c,0,-.70,.048,metal);line(c,metal,.009,0,-.50,0,-.27);c.rotate(tau/n)
 }
 for(let [r,col] of [[.36,metal],[.315,fill],[.208,metal],[.157,fill],[.08,metal]])diamond(c,0,0,r,col);
 c.restore()
}
function scatter(c,x,y,r,k=1){
 for(let i=0;i<r;i++){
  const a=hash(x,y,17+i),b=hash(x,y,i+53);
  chip(c,x+.9*a+.05,y+.9*b+.05,hash(i,y,38)*k,k>.5)
 }
}
function sparks(c,x,y,r,ms,power=1){
 const a=.5+.5*Math.sin(ms*.003+x*5.2+y*.29);
 c.save();c.globalAlpha*=power*a*a;glow(c,x,y,r*2.1,'255,157,51',.48);
 oval(c,x,y,r*.12,r,'#fff8af');oval(c,x,y,r*.68,r*.12,'#ffec84');c.restore()
}
function label(c,txt,x,y,w,h,col='#ffeab0'){
 c.save();c.translate(x,y);c.scale(.01,.01);c.textAlign='center';c.textBaseline='middle';c.font='bold '+Math.round(h*100)+'px monospace';c.lineWidth=2.1;
 c.strokeStyle='#251b25';c.strokeText(txt,0,0,w*100);c.fillStyle=col;c.fillText(txt,0,0,w*100);c.restore()
}
// The host supplies a continuously updated foot position for each Strength stone.
class Layer{
 constructor(map,n){this.grid=map.tiles;this.id=map.id;this.unit=n;this.cache=new Map()}
 covers(){return true}
 replaces(){return true}
 boulder(c,x,y,n){
  c.save();c.translate(x+.5*n,y);c.scale(n,n);
  shadow(c,.04,-.126,.65,.176,.98);oval(c,0,-.137,.40,.091,'#120f24b4');
  c.beginPath();c.moveTo(-.455,-.26);
  for(const [u,v] of [[-.398,-.61],[-.243,-.797],[.125,-.884],[.355,-.751],[.467,-.463],[.38,-.17],[.147,-.093],[-.257,-.125]])c.lineTo(u,v);
  c.closePath();c.clip();
  stamp(c,'bluff',.013,.034,1.17,.979);
  const grad=c.createLinearGradient(0,-.78,0,-.08);grad.addColorStop(0,'#c3af8d15');grad.addColorStop(.68,'#463c590b');grad.addColorStop(1,'#0d1226cc');rect(c,-.5,-1,1,1,grad);
  line(c,'#61402b',.032,-.37,-.35,-.20,-.494,-.132,-.466,.04,-.65,.12,-.674);
  line(c,'#f3bb6d',.012,-.37,-.37,-.20,-.5,-.132,-.486,.04,-.65,.12,-.69);
  c.restore()
 }
}
const fronts=[
 // Door column and row, sheet key, projected width and height, doorstep masonry
 [6,11,'clinic',5.83,3.267],[12,11,'station',5.89,3.43],[20,11,'gym',7.77,3.84],
 [6,21,'home',5.90,3.32],[20,21,'mart',5.857,3.29],[6,29,'dome',6.87,3.67],[16,29,'freight',6.95,3.45]
];
const plaques={'11,15':'HOLLOW','11,3':'QUARRY','16,3':'DIG','2,14':'CAMP','8,30':'HALL','24,26':'AIR','24,14':'STOP','18,30':'ORE CO.','23,8':'HOLLIS'};

class Town extends Layer{
 constructor(map,unit){
  super(map,unit);this.budget=16;this.misses=0;this.room=false;
  this.clumps=Array.from({length:32},()=>[]);
  for(let y=0;y<32;y++)for(let x=0;x<26;x++){
   if(this.grid[y][x]!=='g')continue;
   for(let i=0;i<5;i++){
    const a=hash(x,y,101+i),b=hash(x,y,115+i),w=.75+a*.27;
    const j=x+.21+.535*(i%2)+.189*(b-.5),t=y+.34+.531*Math.floor(i/2)+.21*(a-.5);
    this.clumps[y].push({x:i===4?x+.506:j,y:i===4?y+.61:t,w,h:w*(.76+.22*b),art:a<.094?'blades':'wild',phase:b})
   }
  }
  for(let row of this.clumps)row.sort((a,b)=>a.y-b.y)
 }
 chunk(u,v){
  const key=u+128*v,cache=this.cache;
  if(cache.has(key)){counters.hits++;const saved=cache.get(key);cache.delete(key);cache.set(key,saved);return saved}
  counters.misses++;counters.builds++;
  const cv=document.createElement('canvas'),n=this.unit,U=u*EDGE,V=v*EDGE;
  cv.width=cv.height=EDGE*n;
  const p=cv.getContext('2d',{alpha:false});p.scale(n,n);p.translate(-U,-V);p.imageSmoothingEnabled=true;
  const each=fn=>{for(let j=V-2;j<V+EDGE+2;j++)for(let i=U-2;i<U+EDGE+2;i++)fn(i,j,this.grid[j]?.[i])};
  texture(p,'sage',U,V,5);
  const dust=p.createLinearGradient(0,0,0,32);
  for(const [stop,ink] of [[0,'#65543d62'],[.23,'#61634a82'],[.6,'#3771616e'],[1,'#75634582']])dust.addColorStop(stop,ink);
  rect(p,U,V,4,4,dust);
  // The pit and loading aprons use the same crushed stone. Fade to grass by the road.
  p.save();p.beginPath();p.rect(-100,-100,200,107);p.rect(-100,25,200,75);p.moveTo(16.55,16.24);for(let i=0;i<=34;i++){const x=16.45+i*.263;p.lineTo(x,13.44+Math.cos(x*2.15)*.144+hash(i,3)*.289)}p.lineTo(25.44,16.22);p.closePath();p.clip();
  p.globalAlpha=.75;texture(p,'pit',U,V,5);p.globalAlpha=1;rect(p,U,V,4,4,'#8a70584b');p.restore();
  const path=(x,y)=>this.grid[y]?.[x]===','||(y>31&&(x===12||x===13))||(x>25&&(y===16||y===17))||(y===7&&x>=17&&x<24);
  each((x,y,k)=>{
   let a=hash(x,y),b=hash(x,y,36);
   if(!path(x,y)&&!k?.match(/[ZQBRHIUD]/)){
    if(a<.58)scatter(p,x,y,3,.67);
    if(k==='.'&&y>6&&y<25&&b<.24){
     shadow(p,x+.47,y+.848,.4,.122,.46);
     stamp(p,b<.079?'shale':'wild',x+.4,y+.848,.41+a*.38,.17+a*.271)
    }
    if(k==='f'){
     stamp(p,'heather',x+.25+.54*b,y+.713+.28*a,.98,.69);
     stamp(p,'wild',x+.72,y+.915,.46,.415)
    }
    if(k==='.'&&y===13&&x>=17&&x<25){
     stamp(p,(x%3?'wild':'shale'),x+.329,y+.789,.64,.426);
     scatter(p,x,y,5,.73)
    }
    if(k==='g'){
     oval(p,x+.486,y+.563,.668,.575,'#2d55547c');
     shadow(p,x+.55,y+.55,.79,.69,.57)
    }
   }
  });
  // Long unbroken runs of quarried stone and flush brass boundary strips.
  p.save();p.beginPath();
  each((x,y,k)=>{if(path(x,y))p.rect(x-.007,y-.007,1.014,1.014)});
  for(const [x,y,,w] of fronts){
   p.rect(x+.5-w*.48,y+.26,w*.96,.937);
   p.rect(x-.182,y+1.09,1.354,.35);
  }
  p.clip();texture(p,'stone',U,V,2.68);rect(p,U,V,4,4,'#b79c794a');
  p.restore();
  each((x,y,k)=>{
   if(!path(x,y))return;
   for(let [dx,dy] of [[1,0],[0,1],[-1,0],[0,-1]]){
    if(path(x+dx,y+dy))continue;
    p.save();p.translate(x+.5,y+.5);p.rotate(Math.atan2(dy,dx)-Math.PI/2);
    rect(p,-.502,.418,1.004,.105,'#372e32af');
    rect(p,-.501,.408,1.002,.026,'#d9b074');
    rect(p,-.501,.474,1.002,.019,'#b8885c');
    for(let i=0;i<5;i++){
     const t=hash(x,y,64+i);
     chip(p,t-.5,.526+i*.029,t*.75,true)
    }
    if(hash(x,y)>.84)diamond(p,0,.457,.026,'#ffe6ab');
    p.restore()
   }
  });
  // Two steel tracks set into the freight apron. The west side is left open for the entrance.
  if(V>=24&&U>=12){
   for(let i=0;i<4;i++)rect(p,15.24,30.53+i*.24,2.5,.115,'#4b362cce');
   for(let i of [15.72,17.22]){rect(p,i,30.42,.124,1.005,'#3c3231');rect(p,i+.03,30.42,.047,1.005,'#ac9982')}
  }
  // A cut-stone compass. The fourteen pins by the tablet remain visible before the event.
  if(U<15&&U>6&&V<19&&V>10)seal(p,13,17,.799,8,'#c0884c','#383a3eeb');
  if(U<=24&&U>=16&&V>=8&&V<=16){
   seal(p,21.5,14.57,1.28,14,'#ad9269','#41434b96');
   line(p,'#292731c2',.044,20.36,13.7,20.8,14.16,21.38,14.52,21.89,14.53,22.27,14.85,22.71,15.3);
  }
  if(V>=24&&U>=16){
   seal(p,21.15,27.85,1.12,8,'#dbb178','#3c4851bc');
   for(let i=0;i<3;i++)line(p,'#f8d49a',.057,20.07-i*.211,27.43+.16*i,19.72,27.43+.16*i);
  }
  each((x,y,k)=>{
   if(k==='#')shadow(p,x+.54,y+1.04,1.14,.47,.71);
   if(k==='T')shadow(p,x+.686,y+.75,1.13,.59,.78);
   if('FeYSAn%E&'.includes(k||' '))shadow(p,x+.54,y+.92,.836,.31,.79)
  });
  for(const [x,y,,w] of fronts){
   if(x+w/2<U-2||x-w/2>U+6||y+3<V||y-3>V+4)continue;
   shadow(p,x+.55,y+.686,w*.70,1.42,.914);
   shadow(p,x+.55,y+.98,w*.62,.406,.86);
   for(let j=0;j<3;j++){
    rect(p,x-.112-.06*j,y+1.02+.122*j,1.218+.12*j,.131,'#625043');
    rect(p,x-.104-.06*j,y+1.008+.122*j,1.215+.12*j,.095,j%2?'#ba9982':'#dbc4a3')
   }
  }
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
  for(let j=Math.max(0,Math.floor(y0)-1);j<=Math.min(Math.floor(y1)+1,31);j++){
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

  for(const [x,y,kind,w,h] of fronts){
   if(x+w/2+1<x0||x-w/2>x1||y+2<y0||y-h>y1)continue;
   add(x,y,.03,()=>{
    this.screened(c,x,y,actors,-w/2,-h,w,h,g=>{
     stamp(g,kind,0,.021,w,h);
     if(kind==='gym'){
      for(const d of [-1,1]){
       glow(g,d*w*.32,-h*.207,.81,'255,140,29',.33+.085*wind(x*d,y,ms));
       sparks(g,d*w*.316,-h*.237,.128,ms)
      }
      sparks(g,.015,-h*.574,.294,ms,.77)
     }else if(kind==='dome'){
      glow(g,0,-h*.58,1.33,'134,129,255',.16);
      sparks(g,0,-h*.93,.217,ms)
     }else if(kind==='home'||kind==='freight'){
      for(let i=0;i<4;i++){
       const v=(ms*.00031+i/4)%1;
       glow(g,(kind==='home'?-2.04:2.38)+v*.40,-h-h*.22*v,.13+v*.465,'222,211,209',.36*(1-v))
      }
     }else if(kind==='station'){
      const t=ms/14800;
      line(g,'#4a2b21',.022,0,-2.537,Math.sin(t)*.143,-2.537-Math.cos(t)*.143)
     }
    })
   })
  }
  if(y0<=5.8&&y1>=.4&&x0<10&&x1>1.8){
   add(5.48,4,.02,()=>{
    this.screened(c,5.48,4,actors,-3.11,-4.03,6.22,4.03,g=>{
     stamp(g,'crane',0,.013,6.22,4.02);
     stamp(g,'cart',.53,.11,1.56,1.16);
     glow(g,.43,-.731,.75,'255,144,25',.26);
     sparks(g,.74,-.87,.184,ms,.84)
    })
   })
  }
  for(let y=Math.floor(y0)-2;y<=Math.ceil(y1)+3;y++){
   for(let x=Math.floor(x0)-3;x<=Math.ceil(x1)+2;x++){
    const k=get(x,y),h=hash(x,y),p=hash(x,y,9),outside=x<0||x>25||y<0||y>31;
    if(outside){
     if((x+y)%2===0||y>31&&x>=11&&x<=14||x>25&&y>=15&&y<=18)continue;
     add(x,y,.05,()=>{
      const w=1.98+.5*p;
      stamp(c,h>.65?'juniper':'gorge',0,.07,w,1.5+h*1.13)
     });continue
    }
    if(k==='#'){
     if(y>=2&&y<=4&&x>=3&&x<=8)continue;
     if(y===14&&x===23){add(x,y,.83,()=>stamp(c,'shaft',-.03,.016,1.36,1.04));continue}
     const vert=x===0||x===25, gate=x===11||x===14, inside=y===6||y===25;
     const wood=inside&&[4,10,15,21].includes(x);
     add(x,y,.55,()=>{
      if(!wood&&h>.61)c.scale(-1,1);
      const w=vert?1.32:1.12,t=inside?.849+h*.17:1.15+h*.578;
      stamp(c,wood?'timber':p>.41?'bluff':'gorge',0,-.012,w,t);
      if(inside&&gate)stamp(c,'plinth',0,.023,.747,1.07);
      if(!gate&&p>.75)stamp(c,'shale',.123,.076,.77,.327)
     })
    }else if(k==='T'){
     const tiny=y===7||y===12||x===15&&y===3, w=tiny?1.02:2.39+p*.68,t=tiny?1.23:2.55+h*.63;
     add(x,y,.925,()=>this.screened(c,x,y,actors,-w/2,-t,w,t,g=>{
      if(h>.42)g.scale(-1,1);stamp(g,'juniper',0,.025,w,t)
     }))
    }else if(k==='S'){
     add(x,y,.81,()=>{stamp(c,'board',0,-.02,1.01,1.04);label(c,plaques[x+','+y]||'',.006,-.784,.785,.17)})
    }else if(k==='A'){
     add(x,y,.74,()=>stamp(c,x<4?'sunTent':'seaTent',0,.047,1.73,1.332))
    }else if(k==='F'){
     const vertical=(get(x,y-1)==='F'||get(x,y+1)==='F')&&get(x+1,y)!=='F'&&get(x-1,y)!=='F';
     add(x,y,.818,()=>{
      if(vertical){
       for(const a of [-.16,.13]){rect(c,a-.037,-1.04,.092,1.095,'#422e23');rect(c,a-.037,-1.04,.041,1.095,'#ae7a47')}
       rect(c,-.206,-.36,.42,.098,'#5e442c');rect(c,-.206,-.388,.42,.053,'#bd9657');
       for(const a of [-.16,.13]){oval(c,a,-.276,.084,.077,'#291e16');oval(c,a,-.292,.065,.058,'#cca159')}
      }
      else stamp(c,'rail',0,-.008,1.134,.585+.053*h)
     })
    }else if(k==='Y'){
     add(x,y,.945,()=>{stamp(c,'brazier',0,-.018,.62,1.474);
      glow(c,0,-1.23,.536,'255,139,14',.38+.067*Math.sin(ms*.007+x));sparks(c,.02,-1.21,.116,ms+x*345)})
    }else if(k==='e'){
     add(x,y,.99,()=>this.fire(c,ms))
    }else if(k==='&'){
     add(x,y,.9,()=>this.screened(c,x,y,actors,-.86,-2.43,1.72,2.52,g=>{stamp(g,'founder',0,.025,1.72,2.428);sparks(g,.44,-2.185,.16,ms)}))
    }else if(k==='%'){
     add(x,y,.78,()=>{
      stamp(c,'basin',0,-.01,1.35,1.41);
      for(let i=0;i<2;i++){const t=(ms/1470+i/2)%1;c.save();c.translate(.01,-.676);c.scale(1,.308);c.globalAlpha*=.74*(1-t);ring(c,0,0,.085+t*.379,.024,'#affff5');c.restore()}
     })
    }else if(k==='n')add(x,y,.82,()=>stamp(c,'bench',-.069,-.04,1.08,.683));
    else if(k==='E')add(x,y,.847,()=>stamp(c,'cask',0,-.028,.74,.916))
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


 lights(out){
  const {unit:n,step:m,ms,left,up,lo,hi,top,bottom}=this.frame;
  const kindle=(x,y,r,a,warm)=>{
   if(x<lo-r||x>hi+r||y<top-r||y>bottom+r)return;
   out.push({x:x*n-left,y:y*m-up,r:r*n,a,warm,bloom:.067})
  };
  kindle(4.5,14.605,2.77,.441+Math.cos(ms*.015)*.04,'255,132,38');
  for(const x of [18.02,22.98])kindle(x,11.36,2.23,.37+.048*Math.sin(.011*ms+x),'255,159,49');
  kindle(6.52,29.29,2.57,.32,'151,163,255');kindle(6.4,4.41,2.12,.25,'248,164,73')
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
   p.save();p.translate(.25+i*.847,-.553-.18*hash(i,5));p.rotate(Math.PI);stamp(p,'juniper',0,0,2.05,1.24);p.restore()
  }
  p.globalCompositeOperation='source-atop';p.fillStyle='#2b233aad';p.fillRect(0,0,8,1.37);
  this.topSheet=cv;return cv
 }
}

// Isolated room backing. Furniture anchors stay on existing solid cells.
// NPCs, scripted objects, healing flags, camera movement and exits stay with the game.
class Room extends Layer{
 constructor(map,n){
  super(map,n);this.room=true;this.type=map.id.slice(8);
  this.w=this.grid[0].length;this.h=this.grid.length;
  this.build()
 }
 queue(){}
 lights(){}
 shade(){return this.blank}
 build(){
  const {w,h,unit:n,type:t}=this,l=w*.5,end=h-1;
  const cv=document.createElement('canvas');cv.width=(w+2)*n;cv.height=(h+3)*n;
  const c=cv.getContext('2d');c.scale(n,n);c.translate(1,2);
  const gym=t==='gym',hall=t==='abilityhall',office=t==='freight',house=t==='house',clinic=t==='center',shop=t==='mart',station=t==='station';
  const [fabric,trim,ink,floor,body]={
   center:['#14707a','#f3c986','#7cdcc7','cream','#a7cdca'],
   station:['#1d354e','#d79c4d','#80b7c5','slate','#213b57'],
   abilityhall:['#3b2959','#f4be6f','#c89fff','slate','#312942'],
   gym:['#602c24','#ffc06d','#ff9032','slate','#353346'],
   house:['#81372b','#daa862','#ffa871','plank','#733f32'],
   mart:['#22497a','#e1b05d','#8fc3e7','cream','#274577'],
   freight:['#564333','#db9348','#ff9443','plank','#493636']
  }[t];
  const put=(key,x,y,s,h)=>{
   shadow(c,x+.042,y-.057,s*.673,Math.min(.38,h*.35),.87);stamp(c,key,x,y,s,h)
  };
  function tiles(key,x,y,u,v,z){
   c.save();c.beginPath();c.rect(x,y,u,v);c.clip();
   for(let a=0;a<u/z;a++)for(let b=0;b<v/z;b++){
    c.save();c.translate(x+(a+(a&1))*z,y+(b+(b&1))*z);c.scale(a&1?-1:1,b&1?-1:1);draw(c,key,0,0,z+.002,z+.002);c.restore()
   }c.restore()
  }
  function inlay(x,y,u,v,pigment,inside=trim){
   rect(c,x-.04,y-.021,u+.08,v+.096,'#24151d98');
   rect(c,x,y,u,v,pigment);
   for(const p of [.051,.131]){c.strokeStyle=inside;c.lineWidth=p<.1?.047:.019;c.strokeRect(x+p,y+p,u-2*p,v-2*p)}
   for(let j=0;j<2;j++)for(let i=0;i<2;i++)diamond(c,x+.158+(u-.316)*j,y+.158+(v-.316)*i,.067,inside)
  }
  function counter(x,y,u,wood=body){
   shadow(c,x+u/2,y+1,u*.707,.39,.85);
   rect(c,x,y+.154,u,.836,'#191c2a');rect(c,x+.04,y+.294,u-.08,.64,wood);
   for(let a=.1;a<u-.16;a+=.84){
    const wd=Math.min(u-a-.1,.756);rect(c,x+a,y+.636,wd,.235,'#080d223f');
    rect(c,x+a,y+.633,wd,.022,trim);diamond(c,x+a+wd*.5,y+.746,.038,trim)
   }
   rect(c,x+.03,y+.872,u-.06,.046,trim);
   tiles(clinic?'cream':station?'slate':'plank',x-.04,y+.008,u+.08,.524,2.3);
   rect(c,x-.056,y+.513,u+.112,.078,'#32232a');
   rect(c,x-.05,y+.522,u+.10,.027,trim);
   for(let a=0;a<2;a++){rect(c,x+a*(u-.047),y+.068,.053,.38,trim)}
  }
  function sconce(x,y,k=1){
   shadow(c,x,y,.68*k,.244);stamp(c,'brazier',x,y,.54*k,1.21*k);
   glow(c,x,y-.996*k,1.462*k,'255,139,36',.417)
  }
  function cap(x,y,u,v){
   rect(c,x,y,u,v,'#171526');rect(c,x+.05,y+.03,u-.1,v-.105,'#484049');
   rect(c,x+.059,y+.036,u-.123,.057,trim);
   for(let i of [.08,v-.24])for(let a of [.143,u-.14])oval(c,x+a,y+i+.06,.036,.034,'#e4ac5c')
  }
  this.night=gym?'#100f1d':house?'#21191f':'#141723';
  rect(c,-1,-2,w+2,h+3,this.night);
  tiles(floor,.91,.77,w-1.82,h-1.71,gym?3.68:hall?3.2:2.851);
  rect(c,.91,.78,w-1.82,h-1.69,station?'#5c82a23c':house?'#50192d30':office?'#312a33a9':hall?'#14104d78':clinic?'#f4fff330':shop?'#e2cdac34':'#0e13252d');
  const vign=c.createRadialGradient(l,h/2,1.4,l,h/2,w*.599);
  vign.addColorStop(0,'#0f132300');vign.addColorStop(.61,'#1d132717');vign.addColorStop(1,'#060918bf');rect(c,.94,.86,w-1.88,h-1.80,vign);
  if(!gym){
   for(const x of [.097,w-1.045]){
    tiles(house||office?'plank':'slate',x,.115,.947,h-.353,2.286);
    rect(c,x,.08,.942,h-.288,body+'6c');
    for(let i=.64;i<h-.59;i+=2.66)cap(x-.04,i,1.009,.374);
    const u=x<1?x+.865:x+.056;
    rect(c,u,.9,.049,h-1.1,trim);
    for(let yy=1.84;yy<h-.52;yy+=2.7)diamond(c,u,yy,.078,trim)
   }
   // Dressed-stone wainscot with iron battens. The windows sit entirely over the rear wall.
   tiles(house||office?'plank':clinic?'cream':'slate',.11,-1.14,w-.22,2.23,3.423);
   rect(c,.105,-1.14,w-.216,2.196,body+'a3');
   for(let i=.48;i<w;i+=2){
    rect(c,i-.09,-1.14,.219,2.132,'#14203687');rect(c,i-.064,-.982,.072,1.906,trim);
   }
   rect(c,.10,.75,w-.2,.317,'#211827');
   rect(c,.10,.801,w-.2,.041,trim);rect(c,.10,.972,w-.2,.042,'#ba8d56');
   for(const x of [1.66,l,w-1.66]){if(office)continue;
    if(clinic&&x!==l)continue;
    if(shop||station&&x!==l){
     inlay(x-.672,-.71,1.344,1.449,shop?'#365c76':'#25384b');
     if(shop){for(let i=0;i<5;i++)rect(c,x-.54+i*.216,-.54,.209,.655,i%2?'#e3d7b8':'#234b78');label(c,'TRADE',x,.386,.95,.224)}
     else put('bounty',x,.685,1.286,1.304)
    }else if(house&&x!==l){put(x<l?'books':'tools',x,.833,1.835,1.29)}
    else put('pane',x,.855,1.337,1.795);
    glow(c,x,.321,1.4,hall?'116,119,249':'255,164,44',.257)
   }
   for(const x of [1.24,w-1.24])if(!station&&!office)glow(c,x,1.47,2.15,'255,177,75',.167)
  }
  if(gym){
   // Drill lines and the open aisle. The live boulders are never baked here.
   for(let i=0;i<9;i++){
    const z=i+3;tiles('stone',7.01,z,1,.994,2.4);rect(c,7,z,1,1,'#ba62265c');
    for(const x of [6.91,7.934]){rect(c,x,z,.141,1,'#292738');rect(c,x+.05,z,.038,1,'#fdac5a');diamond(c,x+.068,z+.55,.038,trim)}
   }
   for(const x of [1.98,w-1.98])line(c,'#aa7750',.041,x,1.571,x,11.17);
   for(let i=0;i<2;i++){
    const x=i?10.92:1.937;
    for(let j of [1.971,7.98]){
     inlay(x,j,2.141,2.097,'#201d2b','#ac7455');
     for(let s=0;s<2;s++)for(let d=0;d<2;d++)scatter(c,Math.round(x)+s,Math.round(j)+d,13,.75)
    }
   }
   for(let i of [0,1])for(let j of [0,1]){
    const dx=i?1:-1,dy=j?1:-1;
    line(c,'#b5835f',.047,l+dx*3.33,6.602,l+dx*4.127,6.602,l+dx*4.633,6.602+.54*dy,l+dx*4.633,6.602+1.222*dy);
    line(c,'#764745',.062,l+dx*.905,6.602+2.20*dy,l+dx*2.35,6.602+dy*1.60,l+dx*2.91,6.602+dy*.88);
   }
   seal(c,l,6.585,2.21,8,'#c8854c','#1d2433d9');
   ring(c,l,6.585,2.365,.024,'#f8b75b');ring(c,l,6.585,2.42,.016,'#d69555');
   for(let i=0;i<8;i++){
    const a=tau*i/8;diamond(c,l+2.43*Math.cos(a),6.585+2.43*Math.sin(a),.082,'#ffd587')
   }
   for(let j=-1;j<w+2;j+=2.081)stamp(c,'gorge',j,1.13,2.494,2.72+.35*hash(j,11));
   for(const side of [0,1]){
    const x=side?w-.37:.37;
    for(let i=.741;i<h+1;i+=1.35){
     stamp(c,hash(i,side)<.5?'gorge':'bluff',x,i,1.456,1.767);rect(c,x-.737,i-1.448,1.46,1.473,'#1417285e')
    }
    for(const y of [2.01,6.93,12.029]){
     const p=side?w-(y===6.93?.524:1.52):(y===6.93?.524:1.52);
     put('crown',p,y,1.31,1.725);glow(c,p,y-1,1.91,'255,162,58',.31)
    }
    put('plinth',side?8.556:6.444,1.987,1.034,2.05);
    put('brazier',side?10.04:4.96,1.11,.70,1.612)
   }
   put('pane',7.5,1.92,1.351,2.616);
   for(let y of [2.015,2.153,2.295]){
    const u=(y-2)*1.229;rect(c,6-u,y,3+2*u,.155,'#28202c');rect(c,6-u,y,3+2*u,.089,'#ac8a73')
   }
   for(let [x,y] of [[5,4],[9,10]]){
    put('bluff',x+.50,y+1.00,1.094,1.153);
    put('crown',x+.29,y+.98,.586,.708)
   }
   for(let i=0;i<62;i++)scatter(c,hash(i,16)*12+1,hash(i,15)*10+1,2,.44)
  }else if(hall){
   inlay(5.865,2.872,1.27,6.109,'#281e4b');
   // A lunar chart with three inclined orbits, rather than the Gym's angular crest.
   c.save();c.translate(6.5,6.115);
   oval(c,0,0,2.466,2.466,'#13143de5');
   for(let [r,t,col] of [[2.46,.076,'#987658'],[2.388,.019,'#fff2a5'],[2.201,.021,'#c1a26e'],[1.981,.011,'#7469b7']])ring(c,0,0,r,t,col);
   for(let j=0;j<84;j++){
    if(j%6===0){diamond(c,0,-2.288,.069,'#e6be76');diamond(c,0,-2.288,.042,'#292443')}
    else line(c,'#d0a870',.018,0,-2.363,0,-2.308);
    c.rotate(tau/84)
   }
   for(let j=0;j<3;j++){
    c.save();c.rotate(tau*j/3-.67);
    c.beginPath();c.ellipse(0,0,1.888,.726,0,0,tau);c.strokeStyle=['#bb9e6c','#8687c8','#bc7264'][j];c.lineWidth=.035;c.stroke();
    const a=1.1*j-.73;oval(c,1.888*Math.cos(a),.726*Math.sin(a),.106,.106,'#ffd780');
    c.restore()
   }
   glow(c,0,0,.814,'253,180,103',.53);oval(c,0,0,.449,.449,'#edc061');oval(c,.162,-.085,.406,.405,'#25254d');c.restore();
   for(let i=0;i<76;i++){
    const x=1.2+hash(i,51)*10.46,y=3.11+hash(i,42)*5.77;
    const q=hash(i,15)*.047+.009;diamond(c,x,y,q,'#d5d4ffb9')
   }
   for(const x of [2.025,10.975]){
    put('orrery',x,2.983,1.835,2.298);
    glow(c,x,1.85,1.774,'255,180,51',.25)
   }
   inlay(5.038,3.006,2.926,.956,'#452762');
   counter(4.014,2.002,4.96);
   put('desk',6.5,2.971,4.025,1.107)
  }else if(house){
   inlay(3.994,3.942,3.031,2.099,'#87352b');
   inlay(4.284,4.235,2.437,1.513,'#393343');
   for(const x of [4.63,5.50,6.37])diamond(c,x,5,.161,'#d89546');
   put('tools',3.04,2.019,1.817,1.578);
   put('stove',1.77,2.06,1.565,1.78);
   put('books',8.45,2.00,2.832,1.36);
   put('bunk',9.079,3.06,1.748,2.394);
   put('scale',7.627,2.991,1.324,1.095)
  }else if(office){
   // The only route through to the back store remains the passage at the west.
   for(let i of [1.224,2.776]){rect(c,i,1.13,.054,7.48,'#d49947');for(let j=0;j<16;j++)rect(c,i,1.135+j*.469,.047,.099,'#3d2832')}
   for(let i=3;i<14;i++)put('timber',i+.5,5.018,1.035,1.14);
   for(const x of [3.52,8.535,13.5]){
    cap(x-.44,4.204,.883,.65);diamond(c,x,4.477,.102,'#d79c53')
   }
   for(let i=0;i<4;i++)rect(c,4.12+i*2.09,4.16,1.77,.122,'#f7bc626a');
   put('tools',6.998,2.044,2.033,1.758);put('cask',12.45,1.98,.839,1.038);
   for(const y of [5.32,5.74]){rect(c,4.44,y,9.58,.11,'#201a17');rect(c,4.44,y,9.58,.032,'#9e836c')}
   for(const x of [4.44,5.06,5.685,6.31,6.94,7.566,8.19,8.808,9.443,10.07,10.673,11.298,11.92,12.52,13.1,13.7])rect(c,x,5.28,.041,.614,'#b78a59ab');
   put('scale',10.49,2.981,1.054,1.015);put('cart',3.464,7.028,1.352,1.031);
   put('cask',2.496,7.02,.939,1.07);put('scale',12.503,6.99,1.279,1.341);
   put('scale',2.444,7.956,1.068,1.004);
   counter(6.014,7.0,2.962);put('register',7.5,7.986,2.858,1.016);
   put('board',13.44,9.924,1.066,1.169);label(c,'FREIGHT',13.46,9.086,.836,.175);
   sconce(.59,4.98);sconce(14.419,5.301)
  }else if(station){
   tiles('stone',4.88,3.2,3.24,5.73,2.854);inlay(5.081,3.393,2.84,5.64,'#183653');
   ring(c,l,5.671,.973,.045,trim);ring(c,l,5.671,1.052,.018,trim);
   c.beginPath();for(let i=0;i<10;i++){const a=i*tau/10,r=i%2?.353:.873;c.lineTo(l+Math.sin(a)*r,5.671-Math.cos(a)*r)}c.closePath();c.fillStyle='#cfa368';c.fill();
   for(let y=1;y<=3;y++)for(let x=1;x<=3;x++)if(this.grid[y][x]==='F'){
    for(let j=.077;j<1;j+=.21){
     rect(c,x+j,y-.147,.087,1.112,'#171927');rect(c,x+j+.025,y-.124,.022,1.083,'#a8aaba')
    }
    rect(c,x,y+.77,1.017,.141,'#191c27');rect(c,x,y+.787,1.017,.035,'#7d7270')
   }
   counter(4,2,5);put('register',6.499,3.044,3.41,1.036);put('bounty',10.507,3,1.858,1.993);
   inlay(5,3,3,.913,'#49617a')
  }else if(shop){
   inlay(5.627,3.12,1.744,5.89,'#234d70');
   for(let i=0;i<6;i++)diamond(c,6.499,3.59+.927*i,.102,'#e7b966');
   for(const x of [9.065,10.948])put('shop',x,2.995,1.964,1.89);
   counter(1.022,2.02,3.98);put('register',3,3,3.321,1.056);
   put('shop',2.046,5.998,2.026,1.658);put('scale',3.45,5.965,1.232,1.137)
  }else if(clinic){
   inlay(4.998,3,3,.991,'#187f85');
   for(let x of [2.02,10.035])counter(x,2.003,.966,'#40878c');
   for(let x of [1.467,11.522])put('meds',x,1.009,1.155,1.679);
   for(let x of [2.618,10.356]){
    ring(c,x,5.048,.65,.04,'#d4a569');oval(c,x,5.048,.552,.552,'#286b6dcd');
    for(const d of [-.139,.139])oval(c,x+d,4.971,.202,.206,'#ffeacc');
    c.fillStyle='#ffeacc';c.beginPath();c.moveTo(x-.317,5.058);c.lineTo(x,5.372);c.lineTo(x+.317,5.058);c.fill()
   }
   rect(c,6.268,4.018,.464,4.832,'#3185913c');
   for(let j of [4.86,6.861,8.496]){diamond(c,l,j,.153,'#388383');diamond(c,l,j,.086,'#ffe8bd')}
   counter(4.015,2.006,4.971,'#2c7079');
   for(let x of [4.4,8.608])put('meds',x,2.873,.737,.789)
  }
  // All seven doors share a pale, legible threshold and a downward chevron.
  if(gym){for(let i=0;i<w;i++)if(i!==7)stamp(c,i%4?'bluff':'gorge',i+.5,13.092,1.096,1.056)}
  else{tiles(house||office?'plank':'slate',.094,end,w-.188,.856,2.331);rect(c,.094,end,w-.18,.912,body+'a6');rect(c,.092,end,w-.175,.047,trim)}
  for(let i=0;i<4;i++){rect(c,l-.52,end+.226*i,1.04,.24,'#251b26');rect(c,l-.516,end+.223*i,1.032,.16,'#ccab8b')}
  for(let x of [l-.617,l+.617])rect(c,x-.057,end,.114,.97,trim);
  line(c,'#4a2825',.109,l-.3,end+.284,l,end+.584,l+.3,end+.284);
  line(c,'#fffbdc',.067,l-.3,end+.261,l,end+.556,l+.3,end+.261);
  this.sheet=cv;this.blank=document.createElement('canvas');this.blank.width=this.blank.height=1;
  if(c.isContextLost?.())throw Error('Invalid room surface')
 }
 ground(c,jt,F){
  const {unit:n,step:m,ms,healing,party}=this.frame,t=this.type;
  c.save();rect(c,0,0,c.canvas.width,c.canvas.height,this.night);c.translate(-jt,-F);c.scale(n,m);
  c.imageSmoothingEnabled=true;c.drawImage(this.sheet,-1,-2,this.w+2,this.h+3);
  const fl=.04*Math.sin(ms*.00603)+.023*Math.sin(ms*.011);
  if(t==='gym'){
   for(let x of [1.52,13.48])for(let y of [.987,11.055]){
    glow(c,x,y,1.442,'255,125,16',.31+fl);sparks(c,x+.125,y-.181,.17,ms)
   }
   glow(c,7.5,1.978,2.184,'255,161,56',.255+fl);
   for(let i=0;i<12;i++){
    const t=(ms*.00021+i*.618)%1;
    const a=6.28*hash(i,3);
    const r=(1-t*.19)*2.43,x=7.5+Math.cos(a)*r,y=6.585+Math.sin(a)*r-t*.42;
    c.save();c.globalAlpha=.82*Math.sin(Math.PI*t);diamond(c,x,y,.015+.016*t,'#ffdc7b');glow(c,x,y,.098,'255,131,20',.5);c.restore()
   }
  }else if(t==='abilityhall'){
   for(let x of [2.02,10.98]){glow(c,x,1.843,.953,'255,183,71',.19+fl);sparks(c,x+Math.cos(ms/1430)*.332,1.76+Math.sin(ms/1430)*.204,.123,ms)}
   for(let i=0;i<3;i++){const a=tau*i/3+ms/13120;glow(c,6.5+Math.cos(a)*1.741,6.11+Math.sin(a)*1.741,.231,'249,198,89',.67+fl)}
  }else if(t==='center'){
   const k=Math.min(6,Math.max(0,party||0));
   for(let i=0;i<6;i++){
    const x=5.119+i*.553,on=i<k&&healing&&Math.floor(ms/240)%6>=i;
    oval(c,x,2.226,.166,.127,'#423746');oval(c,x,2.194,.128,.101,on?'#fffab1':i<k?'#ef5753':'#779c9b');
    oval(c,x-.042,2.149,.028,.022,'#fff4da');
    if(on){glow(c,x,2.21,.482,'255,212,57',.691+fl);sparks(c,x,2.017,.163,ms)}
   }
   if(healing)glow(c,6.5,2.32,1.43,'105,255,208',.22+fl)
  }else if(t==='house'){
   glow(c,1.762,1.398,1.55,'255,119,23',.395+fl)
  }else if(t==='freight'){
   for(let x of [.59,14.419])glow(c,x,4.17,2.11,'255,119,26',.247+fl)
  }else if(t==='station')glow(c,10.545,1.97,1.2,'255,185,72',.2+fl);
  c.restore()
 }
}

 })(window);