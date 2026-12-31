// Fernwick interiors 1.0 | isolated map art, no game state or input hooks.
// Include as a classic script beside glass.webp and guild.webp.
(() => {
'use strict';
const root=new URL('.', document.currentScript.src);
const disabled=new URLSearchParams(location.search).get('fernwickRooms')==='0';
const anchors={
 "fernwick-gym": [
  15,
  13,
  2575164100,
  "7,12,fernwick,21,6"
 ],
 "fernwick-center": [
  13,
  10,
  2793256139,
  "6,9,fernwick,6,8"
 ],
 "fernwick-mart": [
  13,
  10,
  69958494,
  "6,9,fernwick,21,16"
 ],
 "fernwick-abilityhall": [
  13,
  10,
  3110592198,
  "6,9,fernwick,6,4"
 ],
 "fernwick-house": [
  11,
  9,
  3395324577,
  "5,8,fernwick,6,16"
 ],
 "fernwick-cottage": [
  11,
  9,
  3395324577,
  "5,8,fernwick,32,18"
 ]
};
const frames={"crest":["glass",13,11,482,466],"pane":["glass",589,8,346,473],"stars":["glass",1088,8,379,473],"palm":["glass",25,527,457,481],"post":["glass",639,516,278,489],"basket":["glass",1078,510,413,505],"care":["guild",18,30,479,203],"register":["guild",527,23,481,208],"desk":["guild",1038,31,479,202],"goods":["guild",18,270,474,226],"berries":["guild",525,278,490,216],"herbs":["guild",1045,271,469,226],"still":["guild",10,520,487,228],"books":["guild",532,522,472,228],"seedlings":["guild",1032,530,496,220],"sofa":["guild",22,781,463,221],"seat":["guild",538,774,456,234],"bed":["guild",1045,775,462,227]};
const tau=2*Math.PI, imgs=Object.create(null);
let active=null,ready=false,failed=false,loading=false,builds=0;
function start(){
 if(loading||ready||failed||disabled)return;
 loading=true;
 Promise.all(['glass','guild'].map(async k=>{
  const im=new Image();im.src=new URL(k+'.webp',root).href;await im.decode();
  if(im.naturalWidth!==1536||im.naturalHeight!==1024)throw Error('Unexpected atlas '+k);
  imgs[k]=im;
 })).then(()=>{ready=true}).catch(fail).finally(()=>{loading=false});
}
function release(){if(active){active.sheet.width=1;active.sheet.height=1;active=null}}
function fail(e){release();failed=true;ready=false;console.warn('Fernwick interiors unavailable. Using the original rooms.',e)}
function matches(map){
 const spec=anchors[map?.id];if(!Array.isArray(spec)||!map.indoor||map.warps?.length!==1)return false;
 const [w,h,sig,exit]=spec,warp=map.warps[0];
 if(!warp||[warp.x,warp.y,warp.to,warp.tx,warp.ty].join(',')!==exit||map.tiles?.length!==h)return false;
 let code=5381;
 for(const row of map.tiles){
  if(typeof row!=='string'||row.length!==w)return false;
  for(let j=0;j<w;j++)code=(Math.imul(code,33)^row.charCodeAt(j))>>>0;
 }
 return code===sig;
}
function begin(frame){
 if(disabled||failed||!matches(frame.map)){release();return null}
 if(!ready){start();return null}
 if(!(frame.unit>0&&frame.step>0&&Number.isFinite(frame.unit+frame.step))){release();return null}
 try{
  if(active?.id!==frame.map.id||active.unit!==frame.unit){
   release();active=new Interior(frame);builds++;
  }
  active.frame=frame;return active
 }catch(e){fail(e);return null}
}
function halo(c,x,y,r,color,a){
 c.save();c.globalAlpha=a;
 const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,color+'00');
 c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.restore()
}
function oval(c,x,y,u,v,col,angle=0){
 c.fillStyle=col;c.beginPath();c.ellipse(x,y,u,v,angle,0,tau);c.fill()
}
class Interior{
 constructor({map,unit}){
  const id=this.id=map.id;
  const [w,h]=anchors[id],m=w/2,b=h-1,n=this.unit=unit;
  this.w=w;this.h=h;
  const sheet=this.sheet=document.createElement('canvas');
  sheet.width=Math.ceil((w+2)*n);sheet.height=Math.ceil((h+3)*n);
  const c=sheet.getContext('2d');if(!c||c.isContextLost?.())throw Error('Canvas unavailable');
  c.scale(n,n);c.translate(1,2);c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  const type=id.slice(9);this.type=type;
  const gym=type==='gym',lab=type==='center',hall=type==='abilityhall',market=type==='mart',house=type==='house',herb=type==='cottage';
  const [night,rib,paint,gold,high]=
   hall?['#111526','#292540','#4f4e7b','#d6a251','#ffeda2']:
   lab?['#113039','#33635c','#73ab95','#cb9555','#ffffcc']:
   market?['#212036','#153e4b','#2b7082','#d68f44','#ffe29a']:
   house?['#271722','#613427','#9c572d','#eda863','#ffe1a3']:
   herb?['#1f2026','#483531','#78513e','#cb8047','#ffca82']:
   ['#092728','#124238','#34755a','#d9a44b','#fff4ab'];
  this.night=night;
  let seed=anchors[id][2]^id.charCodeAt(10);
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const rect=(x,y,u,v,col)=>{c.fillStyle=col;c.fillRect(x,y,u,v)};
  const disk=(x,y,r,col)=>oval(c,x,y,r,r,col);
  const line=(x,y,r,s,col,th=.022)=>{c.beginPath();c.moveTo(x,y);c.lineTo(r,s);c.strokeStyle=col;c.lineWidth=th;c.stroke()};
  const poly=(a,col)=>{c.fillStyle=col;c.beginPath();for(const [x,y] of a)c.lineTo(x,y);c.closePath();c.fill()};
  const border=(x,y,a,d,col,k=.02)=>{c.lineWidth=k;c.strokeStyle=col;c.strokeRect(x,y,a,d)};
  const ring=(x,y,r,col,k=.02)=>{c.beginPath();c.arc(x,y,r,0,tau);c.lineWidth=k;c.strokeStyle=col;c.stroke()};
  const grad=(x,y,u,v,...cols)=>{const g=c.createLinearGradient(x,y,u,v);cols.forEach((col,i)=>g.addColorStop(i/(cols.length-1),col));return g};
  const cut=(x,y,u,v)=>{c.save();c.beginPath();c.rect(x,y,u,v);c.clip()};
  const star=(x,y,r,col,inner=.29,points=4)=>{
   const p=[];for(let i=0;i<points*2;i++){const t=i*Math.PI/points,s=r*(i%2?inner:1);p.push([x+s*Math.sin(t),y+s*Math.cos(t)])}poly(p,col)
  };
  const pic=(key,x,y,u,v,flip=false)=>{
   const [name,l,t,sw,sh]=frames[key];if(!v)v=sh/sw*u;
   c.save();c.translate(x,y);if(flip)c.scale(-1,1);c.drawImage(imgs[name],l,t,sw,sh,-u/2,-v,u,v);c.restore()
  };
  const under=(x,y,u,v=.26)=>{
   for(let t=0;t<4;t++)oval(c,x+.045*t,y-.015,u*(.48+.049*t),v*(.57+t*.25),'#1f122929',.014)
  };
  const furniture=(key,x,y,u,v)=>{under(x,y,u*.89);pic(key,x,y,u,v)};
  const fern=(x,y,s,angle,col,shadow)=>{
   c.save();c.translate(x,y);c.rotate(angle);c.scale(s,s);
   for(let pass=0;pass<2;pass++){
    const ink=pass?col:shadow,dy=pass?0:.035;
    line(0,dy+.69,0,dy-.62,ink,.024);
    for(let i=0;i<8;i++)for(const sign of [-1,1]){
     const p=.45-i*.129+dy,q=(.16+.25*Math.sin((i+2)*Math.PI/10))*(1-i*.04)*sign;
     c.fillStyle=ink;c.beginPath();c.moveTo(0,p);
     c.bezierCurveTo(q*.32,p-.15,q*.79,p-.128,q,p-.258);
     c.bezierCurveTo(q*.87,p-.055,q*.4,p+.029,0,p);c.fill()
    }
    oval(c,0,-.72+dy,.044,.135,ink)
   }c.restore()
  };
  const frieze=(x,y,len,depth)=>{
   const stops=[night,paint,rib,night];rect(x,y,len,depth,grad(x,y,x,y+depth,...stops));
   rect(x,y+.03,len,.036,gold);rect(x,y+.07,len,.018,high);
   rect(x,y+depth-.09,len,.028,gold);
   const total=Math.round(len/.42);
   for(let j=0;j<total;j++)star(x+(j+.5)*len/total,y+depth*.5,.064,j%2===0?gold:paint,.44);
  };
  // Floor. Keep quiet walkable stretches between the decorative inlays.
  rect(-1,-2,w+2,h+3,night);
  cut(1,.97,w-2,b-.91);
  if(gym||lab||hall){
   const colors=hall?['#43436c','#393e62','#40456d','#4b4b76','#374463']:
    gym?['#d8d4a1','#cdcda1','#c1c69b','#ddd6a8','#cdd2aa']:['#e6ead8','#ece5c9','#e1e5d1','#ebead9'];
   const size=lab?.72:1,grid=hall?'#232f49':gym?'#959971':'#b0bea7';
   rect(1,0,w-2,b,grid);
   for(let i=-1;i<h/size;i++)for(let j=-1;j<w/size;j++){
    const x=j*size,y=i*size,p=colors[Math.floor(rand()*colors.length)];
    rect(x+.009,y+.009,size-.018,size-.018,p);
    border(x+.022,y+.022,size-.046,size-.046,'#fff7de30',.012);
    for(let k=0;k<32;k++)rect(x+rand()*size,y+rand()*size,.008+rand()*.036,.008+rand()*.014,k%2?'#37332112':'#fffde221');
    star(x,y,size*.094,hall?'#9891ab':gym?'#538571':'#71ae9a',.64)
   }
  }else{
   const wood=market?['#935332','#ba7542','#bb7b4b','#c48b56','#ad7345']:house?['#c4834c','#cc9453','#bf7643','#d1945c','#ce8f53']:['#795137','#865539','#975e43','#9b6849','#875b43'];
   rect(0,.4,w,b,'#573126');
   c.translate(m,4);c.rotate(herb?Math.PI*.25:0);
   for(let j=-29;j<=31;j++){
    const u=1.89,y=j*.343;
    for(let i=-6;i<=5;i++){
     const x=i*u+(j%3)*.628;
     rect(x+.006,y+.01,u-.013,.327,wood[Math.floor(rand()*wood.length)]);
     line(x+.014,y+.02,x+u-.015,y+.02,'#ffde9766',.016);
     for(let k=0;k<7;k++){const xx=x+rand()*1.48,yy=y+.043+rand()*.25;line(xx,yy,xx+rand()*.4,yy,'#66351f30',.009)}
     for(let k=0;k<2;k++)disk(x+.069,y+.076+k*.18,.016,'#6135268c');
    }
   }c.setTransform(n,0,0,n,n,2*n)
  }
  for(const [inset,ink,d] of [[.14,rib,.24],[.188,gold,.028],[.274,rib,.028],[.32,gold,.016]]){
   border(1+inset,1+inset,w-2-2*inset,b-1-2*inset,ink,d);
  }
  const runner=(x,y,u,v,col,thread)=>{
    rect(x+.06,y+.08,u,v,'#3218264d');rect(x,y,u,v,col);
    border(x+.06,y+.055,u-.12,v-.11,thread,.024);border(x+.16,y+.16,u-.32,v-.32,thread,.014);
    for(let j=0;j<(v-.4)*3.2;j++)for(let k of [x+.11,x+u-.11])star(k,y+.26+j*.31,.049,thread,.45);
    for(let i=1;i<u*17;i++)rect(x+i/17,y+v,.029,.09-rand()*.025,thread);
    for(let i=0;i<u*v*26;i++)rect(x+rand()*u,y+rand()*v,.017,.012,'#ffead63c')
  };
  if(gym){
   // Leaded-glass shadows and a brass fern mosaic on the battle court.
   const cy=6.4;
   for(let i of [-1,1]){
    for(let d of [2.64,2.72])line(m+d*i,1,m+d*i,b,'#47846f',.036);
    for(let q=1.52;q<b;q+=.62){star(m+2.68*i,q,.108,'#39685d',.63);disk(m+2.68*i,q,.048,gold)}
    for(let s of [-1,1]){
     const y=cy+s*2.57;line(m+.73*i,y,m+2.59*i,y,rib,.044);
     star(m+.61*i,y,.105,'#498575',.45)
    }
   }
   const surface=grad(m-1.7,cy-1.8,m+.85,cy+2.2,'#39785b','#145749','#215340');
   for(const [r,k] of [[2.42,'#4f7d62'],[2.34,'#e4cb89'],[2.26,'#234e48'],[2.01,'#cea961'],[1.96,surface]])disk(m,cy,r,k);
   for(let j=0;j<64;j++){
    const angle=tau*j/64,s=Math.sin(angle),t=Math.cos(angle);line(m+s*2.03,cy+t*2.03,m+s*2.24,cy+t*2.24,'#c4c277',.016);
    if(j%2===0)star(m+s*2.137,cy+t*2.137,j%4?.082:.137,'#f3d987',.44)
   }
   for(let r of [.83,1.41,1.82])ring(m,cy,r,'#c9bc7455',.02);
   for(let j=0;j<14;j++){
    const a=tau*j/14;line(m+.8*Math.sin(a),cy+.8*Math.cos(a),m+1.93*Math.sin(a),cy+1.93*Math.cos(a),'#ffeb942f',.019)
   }
   for(let d of [-1,1]){
    star(m+1.31*d,cy-.03,.19,high);
    for(let j=0;j<8;j++)oval(c,m+Math.cos(j*.185+.13)*1.7*d,cy+Math.sin(j*.185+.13)*1.68,.057,.17,'#aeaf61',d*(1-j*.19))
   }
   fern(m,cy,1.94,0,grad(m,cy-1.5,m,cy+1.2,'#fff9ac','#efc46a','#c3ab5c'),'#163932');
   for(let j=0;j<2200;j++)rect(1+rand()*(w-2),1+rand()*b,rand()*.028,.015,'#51372726');
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const letter=map.tiles[y][x];if(!'fgT'.includes(letter))continue;
    const flowers=letter==='f';
    rect(x,y,1,1,'#46754c');
    for(let j=0;j<65;j++){
     const X=x+.025+rand()*.95,Y=y+.12+rand()*.89;
     const a=(rand()-.5)*1.75;
     oval(c,X,Y,.079,.128,'#294e37',a);
     oval(c,X-.02,Y-.042,.051,.136,['#46854e','#6ea74c','#9db84c','#427947'][j%4],a);
     line(X,Y+.035,X+Math.sin(a)*.13,Y-.12,'#f7ff9044',.012)
    }
    if(flowers)for(let j=0;j<13;j++){
      const X=x+.12+rand()*.77,Y=y+.1+rand()*.77;
      for(let i=0;i<5;i++)disk(X+Math.sin(i*1.257)*.078,Y+Math.cos(i*1.257)*.078,.055,j%3?'#ffbd48':'#fffad0');
      disk(X,Y,.037,'#a6531f')
    }
   }
  }else if(hall){
   runner(m-1.04,2.92,2.08,6.06,'#222042','#c39b59');
   const sx=m,sy=5.86;
   for(let x of [m-3.2,m+3.2]){
    for(let r of [1.19,1.28])ring(x,sy,r,'#c9bb9349',.014);
    let prev=null;
    for(let i=0;i<10;i++){
     const sign=x>m?1:-1,a=i*.82+.23,r=.15+i*.111;
     const nx=x+sign*Math.sin(a)*r,ny=sy+Math.cos(a)*r;
     if(prev)line(...prev,nx,ny,'#e3ce886e',.015);
     star(nx,ny,i%3?.078:.14,'#ebd9a0');prev=[nx,ny]
    }
   }
   for(let i=0;i<74;i++)star(1.36+rand()*(w-2.72),3.1+rand()*5.54,.024+rand()*.04,'#e8deb3a8');
   for(let r of [.72,.79])ring(sx,sy,r,'#bca57d',.017);
   star(sx,sy,.72,'#f1c75b',.33,8);star(sx,sy,.542,'#fbefa6',.31);disk(sx,sy,.131,'#655da1');
   for(let i of [-1,1]){star(m,sy+i*1.22,.152,'#eacf8e');fern(m,sy+i*1.86,.56,i>0?Math.PI:0,'#a6c5ab','#292443')}
  }else if(lab){
   const l=m-.82;
   for(let i of [-1,1])for(let j=0;j<17;j++){const y=3.26+j*.34;star(m+1.72*i,y,.092,'#509f8b',.62)}
   runner(l,2.68,1.64,b-2.69,'#b24d48','#ffd798');
   disk(m,5.72,1.21,'#b05248');ring(m,5.72,1.115,'#ffdcaa',.035);disk(m,5.72,.97,'#fff6d5');
   c.save();c.translate(m,5.72);c.beginPath();c.moveTo(0,.69);
   for(let k of [-1,1]){
    if(k<0){c.bezierCurveTo(-1.47,-.39,-.37,-1.06,0,-.41)}
    else c.bezierCurveTo(.37,-1.06,1.47,-.39,0,.69)
   }
   c.fillStyle='#bd5048';c.fill();fern(0,-.07,.47,.28,'#ffefa5','#903336');c.restore();
   for(let x of [m-3.32,m+3.32])fern(x,5.72,.93,x<m?-.72:.72,'#88b5a0','#c7d4b8');
  }else if(house){
   runner(m-1.71,4.01,3.42,2.13,'#34634c','#ffcf75');
   for(let i=-1;i<=1;i++)fern(m+i*.88,5.03,i?.8:1.02,i*.4,i?'#a7bb65':'#ffe0a2','#243b2b');
   for(let i=0;i<13;i++)for(let y of [4.36,5.73])star(m-1.26+i*.21,y,.061,'#ffc77c',.49);
  }else if(herb){
   const cy=5.05;
   c.save();c.translate(m,cy);c.scale(1.24,.86);
   for(let i=0;i<31;i++)disk(0,0,1.57-i*.028,['#43303a','#d3a561','#884555','#9e534f','#844449','#b88053','#694153','#563447'][i%8]);
   for(let j=0;j<12;j++){star(0,1.17,.131,'#eec682',.49,6);c.rotate(tau/12)}
   disk(0,0,.915,'#63344a');for(let i=0;i<8;i++){oval(c,0,.45,.106,.313,'#ce985e');c.rotate(tau/8)}disk(0,0,.18,'#fbbb68');c.restore()
  }else{
   // Painted leaf labels mark the aisles.
   for(const [x,y,u] of [[3,3.02,3.55],[10,3.02,3.55],[2.5,6.02,2.65],[m,7.8,3.23]]){
    runner(x-u/2,y,u,.86,'#26606b','#f1bc66');
    for(let j=-1;j<=1;j++)fern(x+.61*j,y+.45,.37,j*.66,high,night)
   }
   for(let s of [-1,1])for(let y=4.1;y<=7.6;y+=.43)star(m+s*1.52,y,.08,'#7c462b',.6);
   for(let s of [-1,1])fern(m+s*.21,5.63,1.06,s*.68,'#efbe77','#875032');
  }
  // Indirect wall shadows.
  rect(1,1,w-2,1.52,grad(1,1,1,2.52,'#241b23bf','#41273438','#41273400'));
  for(let [x,k] of [[1,1],[w-1,-1]])rect(x,1,k*.68,b,grad(x,1,x+k*.68,1,'#2517229a','#1b132200'));
  rect(1,b-.4,w-2,.4,grad(m,b-.4,m,b,'#4a2e2100','#331f2866'));
  if(gym||lab||house){
   c.save();c.translate(m,3.2);c.transform(1,.13,-.42,.93,0,0);
   for(let j=-9;j<=10;j++)rect(j*1.08,-8,.08,22,'#35463123');
   for(let j=-5;j<=9;j++)rect(-12,j*1.59,24,.09,'#35463123');
   for(let x of [-3.25,.03,3.26])rect(x,-3,1.98,10.5,grad(0,-3,0,7.5,'#fff8c545','#fff6b800'));
   c.restore()
  }
  if(gym||house){
   for(let j=0;j<250;j++){
    const X=1+rand()*(w-2),Y=1+rand()*(h-1);
    if(Math.abs(X-m)<2.2||Math.sin(X*2.4+Y*.84)<.2)continue;
    oval(c,X,Y,.08+rand()*.15,.05+rand()*.07,'#fff8ad32',rand()-.36)
   }
  }
  c.restore();
  // North wall. Its top can be seen on approach, subject to the host camera.
  rect(0,-1.85,w,2.85,grad(0,-1.85,0,1,night,paint,rib));
  for(let i=0;i<w;i++){
   border(i+.035,-1.64,.93,2.42,rib,.047);
   border(i+.098,-1.57,.804,2.31,gold+'9c',.018);
   if(herb||house)for(let k=0;k<6;k++)rect(i+.05+k*.15,-1.6,.02,2.35,'#34242a40');
  }
  frieze(0,.74,w,.26);frieze(0,-1.9,w,.27);
  const backlight=hall?'#7ddfff':lab?'#ccffee':'#fff5a0';
  if(gym||hall){
   for(const d of [-1,1]){
    for(let i of [2.57,4.21,5.8])if(i<m-1)pic(hall?'stars':'pane',m+i*d,.76,1.78,2.34,d<0);
   }
   pic(gym?'crest':'stars',m,.95,gym?3.92:2.86,2.84);
   halo(c,m,.27,2.1,backlight,.21)
  }else if(lab){
   for(let i=-2;i<=2;i++)pic('pane',m+i*2.11,.74,2.05,2.3,i<0);
  }else if(market){
   for(let x of [2.8,w-2.8])pic('pane',x,.74,2.1,2.24);
   pic('pane',m,.86,2.11,2.12);
   for(let i=0;i<22;i++){
    const x=1+i*.5,col=i%2?'#fcddab':'#287c80';
    rect(x,-1.3,.503,1.66,grad(x,-.7,x,.38,col,rib,col));oval(c,x+.25,.34,.25,.224,col)
   }
   for(let x of [1.31,w-1.31])pic('basket',x,1.31,1.14,1.42)
  }else{
   if(house)pic('seat',m,1.03,3.03,1.79);
   else {pic('pane',m,.83,2.13,2.46);pic('bed',m,1,2.03,.66)}
   for(let x of [2.4,w-2.4])pic('pane',x,.73,1.54,2.21);
   if(herb)for(let x of [3.997,w-3.997])pic('basket',x,1.08,.92,1.22)
  }
  // Walls and entrance. Mirrored brass uprights mark the room boundaries.
  for(let side=0;side<2;side++){
   const x=side?w-1:0;
   rect(x,-1.64,1,b+1.68,grad(x,0,x+1,0,night,rib,paint,rib,night));
   for(let j of [.12,.17,.83,.88])rect(x+j,-1.55,.019,b+1.56,gold);
   const count=Math.ceil((b+1)/2);
   for(let j=0;j<count;j++){
    const y=-1+(b+1)/count*j,L=(b+1)/count;
    border(x+.24,y+.07,.52,L-.14,gold,.019);
    fern(x+.51,y+L/2,.54,0,paint,night);
    rect(x-.037,y-.034,1.074,.115,night);
    rect(x-.03,y-.04,1.06,.041,gold);star(x+.5,y,.095,high,.55)
   }
   const X=side?m+.5:0;
   rect(X,b,m-.5,.99,grad(0,b,0,b+1,paint,rib,night));
   frieze(X,b,m-.5,.27);
   for(let i=0;i<m-1;i++)border(X+i+.044,b+.31,.912,.39,paint,.024);
   for(let j of [0,m-1]){
    const a=X+j;
    rect(a-.19,b-.13,.38,.96,grad(a-.19,b,a+.19,b,night,paint,night));
    rect(a-.22,b-.17,.44,.14,gold);star(a,b+.26,.117,high,.53)
   }
   for(let t=0;t<2;t++){
    const xx=side?w-.57:.57,yy=t?b-.53:3.16;
    pic('post',xx,yy,1.11,2.11,!!side);
    halo(c,xx+(side?-.34:.34),yy-1.5,1.46,'#ffcc59',.29)
   }
   if(gym||hall||lab){
    for(let y of [b*.62,b-.02])pic('basket',x+.48,y,.92,1.14,!!side)
   }else for(let y of [4.98,b-.18])pic(herb?'basket':'palm',x+.5,y,1.03,1.17,!!side);
  }
  rect(m-.5,b,1,.97,grad(m,b,m,b+1,rib,night));
  for(let j=0;j<4;j++){rect(m-.43,b+j*.23,.86,.18,paint);rect(m-.43,b+j*.23,.86,.021,gold)}
  poly([[m-.274,b+.275],[m,b+.438],[m+.274,b+.275],[m+.274,b+.41],[m,b+.599],[m-.274,b+.41]],high);
  if(gym){
   for(const [x,y] of [[3.43,3.97],[11.57,3.97],[3.43,8.97],[11.57,8.97]]){
    under(x,y,1.28,.37);pic('palm',x,y,1.89,2.16,x<m);
    halo(c,x-.12,y-1.41,1.1,'#fff78b',.15)
   }
   for(let x of [2,w-2]){
    pic('basket',x,1.05,1.31,1.65);pic('bed',x+.06,b+.72,2.15,1.04)
   }
  }else if(lab){
   furniture('care',m,3.04,5.02,1.24);
   for(const x of [2.5,10.5]){
    const blue=x>m;
    under(x,2.98,1.08);
    rect(x-.52,2.33,1.04,.66,rib);rect(x-.56,2.29,1.12,.19,gold);
    rect(x-.48,2.52,.96,.41,paint);border(x-.428,2.553,.856,.317,high,.017);
    rect(x-.489,1.99,.978,.49,night);rect(x-.428,2.035,.856,.36,blue?'#55aaba':'#d15a50');
    if(blue){
     rect(x-.298,2.121,.34,.034,high);rect(x-.298,2.21,.51,.034,high);
     rect(x-.298,2.294,.18,.034,high);
     rect(x-.17,2.684,.34,.05,night)
    }else{
     for(let sign of [1,-1])ring(x+.091*sign,2.218,.112,high,.031);
     star(x,2.727,.116,high,.5)
    }
   }
  }else if(market){
   furniture('goods',10,3.01,4.08,2.1);
   furniture('register',3,3.01,4.03,1.26);
   furniture('berries',2.51,6.01,3.13,1.36)
  }else if(hall){
   for(let x of [2,11])furniture('books',x,3,2.25,1.6);
   furniture('desk',m,3.03,4.39,1.23);
   for(let x of [4.28,w-4.28])furniture('palm',x,3,.85,1.08)
  }else if(house){
   furniture('seedlings',2.51,1.98,3.09,1.44);
   furniture('sofa',8.43,2.95,3.12,1.69);
   // Growth marks on the post beside the blue watering can.
   rect(3.76,.04,.288,1.96,rib);rect(3.783,.07,.236,1.88,'#b9763b');
   for(let i=0;i<9;i++)rect(3.79,.58+i*.138,i%3?.082:.169,.02,high);
   fern(3.9,.32,.23,0,'#e3ea88',night);
   pic('basket',9.54,1.26,.925,1.16)
  }else{
   furniture('herbs',2.49,2.02,3.11,1.75);
   furniture('still',8.5,2.98,3.13,1.66);
   pic('basket',9.58,1.14,.88,1.13);
   halo(c,8.36,2.31,1.53,'#ff8e3a',.28);
  }
  halo(c,m,1.04,gym?3.46:2.6,backlight,.18);
  if(c.isContextLost?.())throw Error('Canvas context lost');
 }
 ground(c,jt,F){
  const {unit,step,ms:time,healing,partyCount}=this.frame;
  const ms=Number.isFinite(time)?time:0,kind=this.type;
  const w=this.w,h=this.h,m=w/2;
  c.save();c.fillStyle=this.night;c.fillRect(0,0,c.canvas.width,c.canvas.height);
  c.translate(-jt,-F);c.scale(unit,step);c.imageSmoothingEnabled=true;
  c.drawImage(this.sheet,-1,-2,w+2,h+3);
  const flicker=.026*Math.sin(ms*.007)+.016*Math.sin(ms*.0114);
  if(kind==='center'){
   // Six botanical cloches line up with the host's six party positions.
   const count=Math.max(0,Math.min(6,partyCount||0));
   for(let j=0;j<6;j++){
    const x=m-1.514+j*.604,lit=healing&&Math.floor(ms/240)%6>=j;
    const col=j<3?m-1.68+j*.504:m+1.68-(5-j)*.504;
    oval(c,col,2.798,.117,.106,'#986034');
    oval(c,col,2.798,.088,.079,j<count?(lit?'#fff792':'#ffe6d1'):'#6b4650');
    if(j<count){
     if(lit){halo(c,x,2.16,.54,'#ffdf69',.82+flicker);halo(c,col,2.79,.26,'#ffff7c',.74)};
     oval(c,x,2.164,.104,.077,lit?'#fffbaa':'#ffd2ae')
    }else oval(c,x,2.167,.226,.182,'#3e3d487f')
   }
   if(healing)for(let k=0;k<8;k++)oval(c,5+(k*1.25)%3.21,1.97-((ms/18+k*23)%55)/55,.034,.034,k%2?'#ffe558':'#fffacd')
  }else if(kind==='cottage'){
   halo(c,8.36,2.31,.56,'#ffc560',.28+flicker*2);
   for(let k=0;k<3;k++){
    const a=((ms/2900+k/3)%1);
    oval(c,8.46+Math.sin(6*a)*.067,1.48-a*.73,.055+.083*a,.068,'rgba(255,238,212,'+(.225*(1-a))+')')
   }
  }else if(kind==='gym'||kind==='abilityhall'){
   const sky=kind==='abilityhall';
   for(let i=0;i<(sky?13:28);i++){
    const t=ms*.00047+i*11.49,x=1.58+i*3.804%(w-3.06)+.18*Math.sin(t),y=1.43+(i*3.296)%(h-3)+.25*Math.cos(t),a=.45+.4*Math.cos(t*1.4);
    c.globalAlpha=a;oval(c,x,y,.022,.03,sky?'#bceaff':'#fff7ae');
   }c.globalAlpha=1;
   halo(c,m,.8,2.84,sky?'#96ccff':'#fffbc0',.105+Math.sin(ms*.001)*.03)
  }else if(kind==='house')halo(c,9.54,1.86,1.28,'#ffcc6c',.27+flicker);
  c.restore()
 }
}
window.FernwickRooms={begin,preload:start,get ready(){return ready},get failed(){return failed},stats(){return active?active.id+' #'+builds:'host'}};
})();
