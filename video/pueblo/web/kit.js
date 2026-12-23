import * as T from './three.module.min.js';
export {T};
export const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
export const seg=(t,a,b)=>cl((t-a)/(b-a));
export const ez=x=>x*x*(3-2*x);
export const eo=x=>1-Math.pow(1-x,3);
export const back=x=>x<=0?0:x>=1?1:1+2.7*Math.pow(x-1,3)+1.7*Math.pow(x-1,2);
export const mix=(a,b,k)=>a+(b-a)*k;
export const v3=(a,b,k)=>a.map((x,i)=>mix(x,b[i],k));
export function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const mats={};
export function mat(c,o={}){const k=c+JSON.stringify(o);return mats[k]||(mats[k]=new T.MeshLambertMaterial({color:c,...o}))}
const geos={};
// Rounded block: the basic brick of every body, house and prop.
export function rbox(w,h,d,r=.12){const k=[w,h,d,r].map(x=>x.toFixed(3)).join();if(geos[k])return geos[k];
  r=Math.min(r,w/2.01,h/2.01,d/2.01);const x=w/2-r,y=h/2-r,q=Math.min(r*.8,x*.9,y*.9),pt=[];
  [[x-q,-y+q,-1],[x-q,y-q,0],[-x+q,y-q,1],[-x+q,-y+q,2]].forEach(([a,b,k])=>{for(let i=0;i<4;i++){const u=(k+i/3)*Math.PI/2;pt.push(new T.Vector2(a+q*Math.cos(u),b+q*Math.sin(u)))}});const s=new T.Shape(pt);
  // corners come from the bevel of a sharp core, so faces stay flat
  const g=new T.ExtrudeGeometry(s,{depth:d-2*r,bevelEnabled:true,bevelThickness:r,bevelSize:r,bevelSegments:3,curveSegments:3});g.translate(0,0,-(d-2*r)/2);
  return geos[k]=g}
export function M(g,m,x=0,y=0,z=0,p){const o=new T.Mesh(g,typeof m==='number'||typeof m==='string'?mat(m):m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;if(p)p.add(o);return o}
export const B=(w,h,d,c,x,y,z,p,r=.06)=>M(rbox(w,h,d,r),c,x,y,z,p);
const box=new T.BoxGeometry(1,1,1);
export const Q=(w,h,d,c,x,y,z,p)=>{const o=M(box,c,x,y,z,p);o.scale.set(w,h,d);return o};
export function tex(w,h,f,rep){const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;if(rep){t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(...rep)}return t}

// ---------- faces ----------
export const FACES={
 calm:{b:0,m:'smile'},happy:{b:.1,m:'grin'},bored:{b:0,m:'flat',lid:.5},sad:{b:.35,m:'frown'},worried:{b:.4,m:'wavy',px:0},
 shifty:{b:.3,m:'wavy',px:16},shiftyL:{b:.3,m:'wavy',px:-16},shock:{b:.25,m:'o',big:1,up:14},angry:{b:-.35,m:'frown'},effort:{b:-.35,m:'teeth'},
 proud:{b:.05,m:'smirk',closed:1},tired:{b:.2,m:'flat',lid:.6,bags:1},smug:{b:-.02,m:'smirk',lid:.2,up:6},up:{b:.2,m:'o2',py:-14,up:8},talk:{b:.1,m:'o2'},blink:{b:0,m:'smile',closed:1},phone:{b:0,m:'smile',py:12,lid:.35}};
const fcache={};
function face(name,o={}){const k=name+JSON.stringify(o);if(fcache[k])return fcache[k];const f=FACES[name];
 return fcache[k]=new T.MeshLambertMaterial({transparent:true,map:tex(320,320,(c)=>{c.lineCap='round';c.lineJoin='round';const ink='#1c1720';
  for(const s of[-1,1]){const x=160+s*52,y=138;
   if(o.glasses){c.strokeStyle='#3a2a20';c.lineWidth=7;c.beginPath();c.arc(x,y,36,0,7);c.stroke()}
   if(f.closed){c.strokeStyle=ink;c.lineWidth=11;c.beginPath();c.arc(x,y+4,17,Math.PI*1.1,Math.PI*1.9);c.stroke()}
   else if(f.big){c.fillStyle='#fff';c.strokeStyle=ink;c.lineWidth=8;c.beginPath();c.ellipse(x,y,31,37,0,0,7);c.fill();c.stroke();c.fillStyle=ink;c.beginPath();c.arc(x,y,10,0,7);c.fill()}
   else{c.save();c.beginPath();const lid=(f.lid||0)*46;c.rect(0,y-27+lid,320,90);c.clip();c.fillStyle=ink;const X=x+(f.px||0),Y=y+(f.py||0);c.beginPath();c.ellipse(X,Y,17,26,0,0,7);c.fill();c.fillStyle='#fff';c.beginPath();c.arc(X+6,Y-10,6.5,0,7);c.fill();c.restore();
    if(lid){c.strokeStyle=ink;c.lineWidth=9;c.beginPath();c.moveTo(X-22,y-27+lid);c.lineTo(X+22,y-27+lid);c.stroke()}}
   if(o.lash&&!f.big){c.strokeStyle=ink;c.lineWidth=7;c.beginPath();c.moveTo(x+s*16,y-14);c.lineTo(x+s*30,y-25);c.stroke()}
   if(f.bags){c.strokeStyle='rgba(90,50,90,.55)';c.lineWidth=7;c.beginPath();c.arc(x,y+22,19,.3,2.84);c.stroke()}
   c.strokeStyle=o.brow||ink;c.lineWidth=o.lash?10:14;const by=y-50-(f.up||0);c.beginPath();c.moveTo(x-s*24,by-f.b*34);c.lineTo(x+s*24,by+f.b*34);c.stroke()}
  c.strokeStyle=ink;c.fillStyle=ink;c.lineWidth=11;const my=226;c.beginPath();
  ({smile(){c.arc(160,my-26,36,.45,Math.PI-.45);c.stroke()},grin(){c.moveTo(116,my-14);c.quadraticCurveTo(160,my+50,204,my-14);c.closePath();c.fillStyle='#7a1f2b';c.fill();c.stroke();c.fillStyle='#fff';c.fillRect(130,my-11,60,11)},
   flat(){c.moveTo(134,my);c.lineTo(186,my);c.stroke()},frown(){c.arc(160,my+30,34,Math.PI+.5,-.5);c.stroke()},wavy(){c.moveTo(122,my);c.quadraticCurveTo(135,my-15,148,my);c.quadraticCurveTo(160,my+14,173,my);c.quadraticCurveTo(186,my-15,198,my);c.stroke()},
   o(){c.ellipse(160,my+6,23,32,0,0,7);c.fillStyle='#7a1f2b';c.fill();c.stroke()},o2(){c.ellipse(160,my,14,17,0,0,7);c.fillStyle='#7a1f2b';c.fill();c.stroke()},
   teeth(){c.rect(120,my-14,80,32);c.fillStyle='#fff';c.fill();c.stroke();c.lineWidth=5;c.beginPath();for(let i=1;i<4;i++){c.moveTo(120+i*20,my-14);c.lineTo(120+i*20,my+18)}c.moveTo(120,my+2);c.lineTo(200,my+2);c.stroke()},
   smirk(){c.moveTo(130,my+2);c.quadraticCurveTo(168,my+20,196,my-14);c.stroke()}})[f.m]();
  if(o.stache){c.fillStyle=o.stache;c.beginPath();c.moveTo(160,190);c.bezierCurveTo(130,176,104,196,88,214);c.bezierCurveTo(120,222,146,220,160,206);c.bezierCurveTo(174,220,200,222,232,214);c.bezierCurveTo(216,196,190,176,160,190);c.fill()}
 })})}

// ---------- characters ----------
const shirtTex=(c,o)=>new T.MeshLambertMaterial({map:tex(128,128,(g)=>{g.fillStyle=c;g.fillRect(0,0,128,128);o(g)})});
export class Guy{
 constructor(o){this.o=o;const g=this.g=new T.Group(),s=o.skin||0xf1c39b,sh=o.shirt,pa=o.pants||0x2c3550,sl=o.sleeve||sh;
  this.body=new T.Group();g.add(this.body);
  this.tor=new T.Group();this.tor.position.y=2;this.body.add(this.tor);B(2,2,1.05,sh,0,1,0,this.tor,.1);
  if(o.stripe)B(2.03,.42,1.08,o.stripe,0,1.05,0,this.tor,.1);
  if(o.apron){B(1.5,1.7,.12,o.apron,0,.75,.54,this.tor,.05);B(.18,.6,.1,o.apron,-.55,1.75,.54,this.tor,.04);B(.18,.6,.1,o.apron,.55,1.75,.54,this.tor,.04)}
  if(o.sash){const q=B(.42,2.5,.1,o.sash,0,1,.56,this.tor,.04);q.rotation.z=.72}
  if(o.tie)B(.26,1.1,.1,o.tie,0,1.3,.56,this.tor,.04);
  if(o.overall){B(1.4,1.1,.1,o.overall,0,.6,.54,this.tor,.05);for(const x of[-.55,.55]){B(.24,1.1,.1,o.overall,x,1.5,.54,this.tor,.04);B(.2,.2,.12,0xf2c14b,x,1.05,.58,this.tor,.08)}}
  if(o.poncho){const p=B(2.9,1.7,1.7,o.poncho,0,1.2,0,this.tor,.25);B(2.94,.2,1.74,0xf3e3c3,0,.75,0,this.tor,.08);B(2.94,.2,1.74,0x1f2a44,0,1.15,0,this.tor,.08)}
  if(o.hood){B(1.5,.5,.6,sh,0,2.02,-.45,this.tor,.2);for(const x of[-.22,.22])B(.07,.6,.07,0xffffff,x,1.55,.55,this.tor,.03);B(1.2,.6,.1,sl,0,.45,.55,this.tor,.05)}
  if(o.bag){const q=B(.2,2.6,.1,0x7a4a2a,0,1,.56,this.tor,.04);q.rotation.z=-.7;B(1.1,.9,.5,0x9c6238,1.25,.2,.1,this.tor,.1)}
  this.neck=new T.Group();this.neck.position.y=2;this.tor.add(this.neck);this.hd=new T.Group();this.neck.add(this.hd);
  M(rbox(1.36,1.3,1.3,.26),s,0,.65,0,this.hd);
  this.face=new T.Mesh(new T.PlaneGeometry(1.24,1.24),face('calm',o.face));this.face.position.set(0,.62,.668);this.hd.add(this.face);
  hair(o,this.hd);
  const limb=(w,x,y,c,c2,k,shoe)=>{const p=new T.Group();p.position.set(x,y,0);B(w,k,1,c,0,-k/2,0,p,.09);if(c2)B(w*.98,2-k,.98,c2,0,-k-(2-k)/2,0,p,.09);if(shoe)B(w*1.04,.35,1.16,shoe,0,-1.83,.07,p,.08);return p};
  this.aL=limb(.98,1.5,1.85,sl,s,1.35);this.aR=limb(.98,-1.5,1.85,sl,s,1.35);this.tor.add(this.aL,this.aR);
  this.lL=limb(.98,.5,2,pa,0,2,o.shoe||0x2a2024);this.lR=limb(.98,-.5,2,pa,0,2,o.shoe||0x2a2024);this.body.add(this.lL,this.lR);
  this.num=new Num(o.n,o.nc);g.add(this.num.g);this.reset()}
 reset(){const g=this.g;g.visible=false;g.position.set(0,0,0);g.rotation.set(0,0,0);g.scale.setScalar(1);this.body.position.set(0,0,0);this.body.rotation.set(0,0,0);this.tor.rotation.set(0,0,0);this.neck.rotation.set(0,0,0);for(const l of[this.aL,this.aR,this.lL,this.lR])l.rotation.set(0,0,0);this.num.plain();return this}
 at(x,z,ry=0,y=0){this.g.visible=true;this.g.position.set(x,y,z);this.g.rotation.y=ry;return this}
 f(n){this.face.material=face(n,this.o.face);return this}
 walk(p,k=1){const s=Math.sin(p)*.75*k;this.lL.rotation.x=s;this.lR.rotation.x=-s;this.aL.rotation.x=-s*.8;this.aR.rotation.x=s*.8;this.body.position.y=Math.abs(Math.cos(p))*.13*k;this.tor.rotation.z=Math.sin(p)*.03;return this}
 idle(t,ph=0){this.tor.rotation.x=Math.sin(t*1.7+ph)*.015;this.neck.rotation.z=Math.sin(t*1.1+ph)*.03;this.aL.rotation.z=.06+Math.sin(t*1.7+ph)*.02;this.aR.rotation.z=-.06-Math.sin(t*1.7+ph)*.02;return this}
 look(y,x=0,z=0){this.neck.rotation.set(x,y,z);return this}
 arms(l,r){this.aL.rotation.set(-l[0],0,l[1]||0);this.aR.rotation.set(-r[0],0,-(r[1]||0));return this}
}
function hair(o,h){const c=o.hc||0x2b1d18,b=(w,H,d,x,y,z,rx=0,rz=0,C=c,r=.12)=>{const q=B(w,H,d,C,x,y,z,h,r);q.rotation.set(rx,0,rz);return q};
 switch(o.hair){
 case'messy':b(1.5,.5,1.45,0,1.36,-.04);b(.6,.42,.5,-.42,1.5,.5,.25,.3);b(.62,.42,.5,.1,1.55,.55,.35,-.15);b(.5,.4,.5,.52,1.46,.45,.2,-.4);b(.5,.55,.6,-.2,1.68,-.1,-.2,.35);b(.5,.5,.6,.32,1.68,-.25,-.3,-.35);b(1.5,.8,.4,0,.95,-.62);b(.22,.55,.7,.7,1.02,-.2);b(.22,.55,.7,-.7,1.02,-.2);break;
 case'bun':b(1.5,.5,1.45,0,1.32,-.04);b(1.5,1,.4,0,.85,-.62);b(.7,.65,.7,0,1.1,-1);b(.22,.8,.8,.7,.9,-.2);b(.22,.8,.8,-.7,.9,-.2);break;
 case'long':b(1.52,.45,1.48,0,1.36,-.02);b(1.52,1.9,.45,0,.45,-.6);b(.26,1.6,.85,.72,.6,-.15);b(.26,1.6,.85,-.72,.6,-.15);b(1.2,.3,.25,.1,1.22,.62,0,-.12);break;
 case'short':b(1.5,.4,1.45,0,1.38,-.04);b(1.5,.7,.4,0,1,-.6);b(1.1,.3,.3,-.1,1.38,.58,.1,.1);break;
 case'curly':for(let i=0;i<16;i++){const a=i*2.4;b(.55,.55,.55,Math.cos(a)*.55*(i%3?1:.5),1.35+(i%4)*.13,Math.sin(a)*.5-.12,a,a,c,.22)}break;
 case'bald':b(.24,.5,.9,.68,.75,-.2);b(.24,.5,.9,-.68,.75,-.2);b(1.4,.5,.3,0,.75,-.62);break}
 switch(o.hat){
 case'chef':b(1.45,.4,1.45,0,1.42,0,0,0,0xffffff);b(1.75,.75,1.75,0,1.9,0,0,0,0xffffff,.32);break;
 case'cap':b(1.5,.55,1.5,0,1.42,0,0,0,o.hatc,.16);b(1.3,.14,.8,0,1.24,.95,.08,0,o.hatc);b(.4,.3,.1,0,1.46,.76,0,0,0xf2c14b,.04);break;
 case'straw':{const m=mat(0xe2b95b),q=M(new T.CylinderGeometry(1.5,1.55,.12,28),m,0,1.32,0,h);M(new T.CylinderGeometry(.72,.78,.6,24),m,0,1.62,0,h);M(new T.CylinderGeometry(.79,.8,.18,24),0x7c2230,0,1.45,0,h);break}
 case'top':{M(new T.CylinderGeometry(1.05,1.05,.1,28),0x1c1b22,0,1.34,0,h);M(new T.CylinderGeometry(.68,.62,1.1,28),0x1c1b22,0,1.88,0,h);M(new T.CylinderGeometry(.66,.65,.22,28),0xb3202c,0,1.5,0,h);break}
 case'beanie':b(1.5,.6,1.5,0,1.42,-.02,0,0,o.hatc,.22);b(1.54,.24,1.54,0,1.2,-.02,0,0,0xffffff,.1);b(.42,.42,.42,0,1.88,0,0,0,0xffffff,.2);break}
 if(o.beard){b(1.2,.6,.3,0,.1,.58,0,0,o.beard,.14);b(.7,.5,.3,0,-.25,.55,0,0,o.beard,.14);b(.22,.6,.6,.68,.4,.3,0,0,o.beard);b(.22,.6,.6,-.68,.4,.3,0,0,o.beard)}
 if(o.phones){b(.24,.6,.6,.8,.05,0,0,0,0xf4f4f4,.12);b(.24,.6,.6,-.8,.05,0,0,0,0xf4f4f4,.12)}}

// ---------- numbers ----------
let D;export async function loadDigits(){D=await(await fetch('digits.json')).json()}
const dg={};
export function digit(ch){if(dg[ch])return dg[ch];const cs=[];let p;for(const[k,...a]of D[ch].c){if(k==='M')cs.push(p=new T.Path());({M:()=>p.moveTo(...a),L:()=>p.lineTo(...a),Q:()=>p.quadraticCurveTo(...a),C:()=>p.bezierCurveTo(...a)})[k]()}
 const P=cs.map(c=>{const v=c.getPoints(7).filter((q,i,A)=>!i||q.distanceTo(A[i-1])>1e-4);if(v[0].distanceTo(v[v.length-1])<1e-4)v.pop();return v}).sort((a,b)=>Math.abs(T.ShapeUtils.area(b))-Math.abs(T.ShapeUtils.area(a)));
 const sh=new T.Shape(P[0]);sh.holes=P.slice(1).map(v=>new T.Path(v));
 const g=new T.ExtrudeGeometry(sh,{depth:.2,bevelEnabled:true,bevelThickness:.04,bevelSize:.03,bevelSegments:3});g.computeBoundingBox();const b=g.boundingBox;g.translate(-(b.min.x+b.max.x)/2,-b.min.y,-(b.min.z+b.max.z)/2);const k=1/(b.max.y-b.min.y);g.scale(k,k,k);return dg[ch]=g}
const cg=new T.IcosahedronGeometry(1,3),cm=new T.MeshLambertMaterial({color:0xffffff,emissive:0x8fa0b8,emissiveIntensity:.35});
export function cloud(seed=1,n=9){const r=rng(seed),g=new T.Group();for(let i=0;i<n;i++){const a=i/n*6.28,m=new T.Mesh(cg,cm),s=.5+r()*.28;m.position.set(Math.cos(a)*(.75+r()*.25),r()*.22,Math.sin(a)*.42);m.scale.set(s,s*.82,s);g.add(m)}const c=new T.Mesh(cg,cm);c.scale.set(.85,.75,.7);c.position.y=.3;g.add(c);return g}
const ncol={g:[0x7be04a,0x2f8f1e],o:[0xffa62b,0xb85a06],r:[0xff4d4d,0x9c1522],c:[0x39e6ff,0x0a86b0],y:[0xffe04a,0xb98a08]};
const nm={};const numat=c=>nm[c]||(nm[c]=[new T.MeshLambertMaterial({color:ncol[c][0],emissive:ncol[c][0],emissiveIntensity:.38}),new T.MeshLambertMaterial({color:ncol[c][1],emissive:ncol[c][1],emissiveIntensity:.2})]);
let ns=3;
export class Num{ // digits stack upwards: the last one is at the bottom, the rest hides in the cloud
 constructor(s='12',c='g'){const[full,show]=Array.isArray(s)?s:[s,s.length];this.full=full;this.show=show;this.g=new T.Group();this.d=[...full].reverse().map(ch=>{const m=new T.Mesh(digit(ch),numat(c));m.castShadow=true;this.g.add(m);return m});this.c=cloud(ns++);this.g.add(this.c);this.plain()}
 plain(){this.g.visible=true;this.g.position.set(0,5.95,0);this.g.rotation.set(0,0,0);this.lay(this.d.map((_,i)=>i<this.show?1:0));return this}
 // ks: how far out each digit is; sz: its size
 lay(ks,sz=()=>1.5,cs=1.15){let y=0;this.d.forEach((m,i)=>{const k=ks[i]||0,s=sz(i);m.visible=k>.01;m.scale.setScalar(Math.max(.001,s*Math.min(1.25,k)));m.position.y=y;m.rotation.set(0,0,0);y+=s*Math.min(k,1)*1.07});this.top=y;this.c.visible=true;this.c.position.y=y+.42*cs;this.c.scale.setScalar(cs);return this}
 bob(t,p=0){this.g.position.y=5.95+Math.sin(t*2+p)*.09;this.g.rotation.y=Math.sin(t*1.3+p)*.12;return this}}
