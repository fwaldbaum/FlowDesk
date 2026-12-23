import {T,cl,seg,ez,eo,back,mix,v3,rng,mat,rbox,M,B,Q,tex,Guy,Num,cloud,loadDigits,digit} from './kit.js';
const W=1080,H=1920,END=68.6;
const R=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});R.setSize(W,H,false);R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;R.toneMapping=T.NoToneMapping;
const S=new T.Scene(),C=new T.PerspectiveCamera(50,W/H,.1,900);S.fog=new T.Fog(0xbfe3f7,70,330);
const sun=new T.DirectionalLight(0xfff0d2,2.7),hemi=new T.HemisphereLight(0xcfe8ff,0xc9a27a,1.55);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0006;sun.shadow.normalBias=.05;S.add(sun,sun.target,hemi);
const lamp=[0,1].map(()=>{const l=new T.PointLight(0xffb45e,0,40,1.4);S.add(l);return l}),fill=new T.PointLight(0xdfe8ff,0,40,1.2);S.add(fill);
// sky dome
const skyM=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{a:{value:new T.Color()},b:{value:new T.Color()}},vertexShader:'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 p;uniform vec3 a,b;void main(){float h=clamp(normalize(p).y*1.7+.05,0.,1.);gl_FragColor=vec4(mix(b,a,pow(h,.7)),1.);\n#include <colorspace_fragment>\n}'});
const sky=new T.Mesh(new T.SphereGeometry(600,24,16),skyM);S.add(sky);
const stars=new T.Points((()=>{const g=new T.BufferGeometry(),r=rng(5),a=[];for(let i=0;i<500;i++){const u=r()*6.28,h=.06+r()*.9;a.push(Math.cos(u)*500*Math.sqrt(1-h*h),h*500,Math.sin(u)*500*Math.sqrt(1-h*h))}g.setAttribute('position',new T.Float32BufferAttribute(a,3));return g})(),new T.PointsMaterial({color:0xffffff,size:5,sizeAttenuation:false,fog:false}));S.add(stars);
const winM=new T.MeshLambertMaterial({color:0x9ed6ee,emissive:0xffc05a,emissiveIntensity:0});
const bulbM=new T.MeshLambertMaterial({color:0xfff1cf,emissive:0xffc766,emissiveIntensity:.2});
let night=0;
function mood(m){night=m==='night'?1:0;const n=night,room=m==='room';
 sun.color.set(n?0x9db8ff:m==='gold'?0xffd6a0:0xfff0d2);sun.intensity=n?1.25:2.6;hemi.color.set(n?0x5a6fc4:0xcfe8ff);hemi.groundColor.set(n?0x2a2450:0xc9a27a);hemi.intensity=n?1.35:1.5;
 skyM.uniforms.a.value.set(n?0x0d1440:0x1f86e0);skyM.uniforms.b.value.set(n?0x4a3f8f:0xc4ebff);S.fog.color.set(n?0x33306e:0xbfe3f7);stars.visible=!!n;winM.emissiveIntensity=n?1.1:0;bulbM.emissiveIntensity=n?1.4:.2;lamp.forEach(l=>l.intensity=0);fill.intensity=0}

// ---------- the town: a port hill with painted tin houses ----------
const town=new T.Group();S.add(town);const r=rng(11);
const cob=tex(512,512,(g)=>{g.fillStyle='#b98f68';g.fillRect(0,0,512,512);const q=rng(3);for(let y=0;y<16;y++)for(let x=0;x<13;x++){const l=62+q()*16;g.fillStyle=`hsl(${26+q()*12} ${32+q()*12}% ${l}%)`;g.beginPath();g.roundRect(x*40+(y%2)*20-20+3,y*32+3,34,26,9);g.fill()}},[5,40]);
const grass=tex(256,256,(g)=>{g.fillStyle='#7fc15a';g.fillRect(0,0,256,256);const q=rng(8);for(let i=0;i<420;i++){g.fillStyle=q()>.5?'#93d069':'#6db04b';g.fillRect(q()*256,q()*256,5,9)}},[60,60]);
const ground=new T.Mesh(new T.PlaneGeometry(700,700),new T.MeshLambertMaterial({map:grass}));ground.rotation.x=-Math.PI/2;ground.position.y=-.06;ground.receiveShadow=true;town.add(ground);
const road=new T.Mesh(new T.PlaneGeometry(17,170),new T.MeshLambertMaterial({map:cob}));road.rotation.x=-Math.PI/2;road.position.set(0,0,-45);road.receiveShadow=true;town.add(road);
for(const s of[-1,1])Q(2.6,.35,170,0xe8d8bd,s*9.6,.12,-45,town);
const tin=c=>new T.MeshLambertMaterial({map:tex(256,64,(g)=>{g.fillStyle=c;g.fillRect(0,0,256,64);for(let i=0;i<16;i++){const k=g.createLinearGradient(i*16,0,i*16+16,0);k.addColorStop(0,'rgba(0,0,0,.16)');k.addColorStop(.5,'rgba(255,255,255,.14)');k.addColorStop(1,'rgba(0,0,0,.16)');g.fillStyle=k;g.fillRect(i*16,0,16,64)}},[2,1])});
const paint=['#e8503f','#f2b632','#2fa7a0','#3f7fd1','#ef7fa4','#8a63c9','#f08a3c','#5fb35a','#e9e2d0'].map(tin);
const roofs=[0x7a3b34,0x51606e,0x8c4a2f,0x3f4f5c];
function win(p,x,y,z,ry,w=1.5,h=1.9){const g=new T.Group();g.position.set(x,y,z);g.rotation.y=ry;p.add(g);Q(w+.4,h+.4,.2,0xfffaf0,0,0,0,g);Q(w,h,.24,winM,0,0,.03,g);Q(.12,h,.3,0xfffaf0,0,0,.03,g);Q(w,.12,.3,0xfffaf0,0,0,.03,g);Q(w+.6,.2,.5,0xfffaf0,0,-h/2-.2,.15,g);return g}
function house(p,x,z,ry,o={}){const g=new T.Group();g.position.set(x,0,z);g.rotation.y=ry;p.add(g);const w=o.w||8.4,d=8,f=o.f||(r()>.45?2:1),h=f*4.6+.6,c=o.c??paint[Math.floor(r()*paint.length)];
 Q(w,h,d,c,0,h/2,0,g);Q(w+.2,.7,d+.2,0x9b8f86,0,.35,0,g);for(const s of[-1,1])Q(.35,h,.35,0xfffaf0,s*w/2,h/2,d/2,g);Q(w+.3,.35,.4,0xfffaf0,0,h,d/2,g);if(f>1)Q(w+.2,.3,.35,0xfffaf0,0,4.9,d/2,g);
 const rf=new T.Mesh((()=>{const s=new T.Shape();s.moveTo(-w/2-.6,0);s.lineTo(w/2+.6,0);s.lineTo(0,3);s.closePath();const q=new T.ExtrudeGeometry(s,{depth:d+1,bevelEnabled:false});q.translate(0,0,-(d+1)/2);return q})(),[c,mat(roofs[Math.floor(r()*4)])]);rf.position.y=h+.1;rf.castShadow=rf.receiveShadow=true;g.add(rf);
 for(const s of[-1,1]){const a=Math.atan2(3,w/2+.6),L=Math.hypot(3,w/2+.6);const q=Q(L+.3,.22,d+1.5,roofs[Math.floor(r()*2)*2],s*(w/4+.3),h+1.7,0,g);q.rotation.z=-s*a}
 M(new T.CylinderGeometry(.55,.55,.3,20),winM,0,h+1.3,d/2+.45,g).rotation.x=Math.PI/2;
 if(!o.shop){const dx=r()>.5?1.7:-1.7;Q(1.9,3.2,.3,0xfffaf0,dx,1.9,d/2,g);Q(1.5,2.9,.36,[0x7a3b2a,0x2d4d6e,0x2f6b4f][Math.floor(r()*3)],dx,1.8,d/2,g);M(new T.SphereGeometry(.1,8,8),0xf2c14b,dx+.5,1.8,d/2+.25,g);win(g,-dx,2.6,d/2+.05,0)}
 if(f>1)for(const s of[-1,1]){win(g,s*2,7.3,d/2+.05,0);if(r()>.5){Q(1.8,.45,.5,0x9c6238,s*2,5.95,d/2+.45,g);for(let i=0;i<5;i++)M(rbox(.34,.34,.34,.12),[0xff5d7a,0xffd84d,0xffffff,0xff8f3c][Math.floor(r()*4)],s*2-.7+i*.35,6.3,d/2+.5,g)}}
 return g}
for(let i=0;i<13;i++)for(const s of[-1,1]){if(i===2&&s===1)continue;const z=12-i*9.4;house(town,s*15.2,z,s>0?-Math.PI/2:Math.PI/2)}
// lamp posts and bunting
const post=(x,z,p=town)=>{const g=new T.Group();g.position.set(x,0,z);p.add(g);M(new T.CylinderGeometry(.13,.2,6.4,10),0x25313d,0,3.2,0,g);M(new T.CylinderGeometry(.4,.45,.3,12),0x25313d,0,.2,0,g);M(rbox(.7,.9,.7,.12),bulbM,0,6.7,0,g).castShadow=false;M(new T.ConeGeometry(.65,.5,4),0x25313d,0,7.4,0,g).rotation.y=.785};
for(let i=0;i<7;i++){post(-8.7,7-i*15);post(8.7,-1-i*15)}
const flagG=new T.BufferGeometry();flagG.setAttribute('position',new T.Float32BufferAttribute([-.35,0,0,.35,0,0,0,-.85,0],3));flagG.computeVertexNormals();
const flagM=[0xff5a4d,0xffd23f,0x35c2b4,0xffffff,0x4d8df0].map(c=>new T.MeshLambertMaterial({color:c,side:T.DoubleSide}));
for(let k=0;k<6;k++){const z=-8-k*17;for(let i=0;i<=22;i++){const u=i/22,m=new T.Mesh(flagG,flagM[i%5]);m.position.set(mix(-10.8,10.8,u),13.6-Math.sin(u*Math.PI)*1.6,z+Math.sin(u*3)*.5);town.add(m)}}
// hills with little houses, sea
const hillM=[0x86c765,0x74b858,0x9bcf73].map(c=>mat(c));
const hs=new T.SphereGeometry(1,28,14);
[[-75,-120,60,34,0],[60,-150,85,48,1],[-10,-215,120,66,2],[95,-60,50,24,2],[-105,-30,55,26,1]].forEach(([x,z,s,h,c],i)=>{const m=new T.Mesh(hs,hillM[c]);m.position.set(x,-4,z);m.scale.set(s,h,s);town.add(m);const q=rng(i+20);for(let k=0;k<46;k++){const a=q()*6.28,e=.15+q()*.75,cx=Math.cos(a)*Math.cos(e),cz=Math.sin(a)*Math.cos(e);if(cz<-.35)continue;const px=x+cx*s*.99,py=-4+Math.sin(e)*h*.97,pz=z+cz*s*.99;const u=3+q()*2.5;const b=Q(u,u*1.1,u,paint[Math.floor(q()*9)],px,py+u*.45,pz,town);b.castShadow=false;const t=M(new T.ConeGeometry(u*.86,u*.6,4),roofs[k%4],px,py+u*1.25,pz,town);t.rotation.y=.785;t.castShadow=false;Q(u*.3,u*.35,.1,winM,px,py+u*.5,pz+u/2,town).castShadow=false}});
// chunky sky clouds
const skyC=new T.Group();S.add(skyC);{const q=rng(4);for(let i=0;i<16;i++){const c=cloud(i+50,8);const a=-1.5+i/16*6.28;c.position.set(Math.cos(a)*(170+q()*60),58+q()*70,-60+Math.sin(a)*(170+q()*60));c.scale.setScalar(9+q()*9);c.rotation.y=-a+1.57;skyC.add(c)}}
// bakery
const bak=new T.Group();town.add(bak);bak.position.set(15.2,0,12-18.8);bak.rotation.y=-Math.PI/2;
house(bak,0,0,0,{shop:1,f:2,c:paint[4]});
Q(7.4,3.6,.3,0x6b3a28,0,2.6,4.05,bak);Q(6.8,3,.35,0xffe2a8,0,2.7,4.08,bak);
for(let y=0;y<2;y++){Q(6.6,.16,.7,0x8a5230,0,2.4+y*1.35,4.4,bak);for(let i=0;i<8;i++)M(rbox(.62,.42,.45,.18),i%3?0xd98a3a:0xe9b15a,-2.8+i*.8,2.72+y*1.35,4.45,bak)}
B(7.2,2.1,1.5,0xf6ead2,0,1.05,8,bak,.08);B(7.6,.25,1.9,0x9c6238,0,2.2,8,bak,.08);for(let i=0;i<9;i++)Q(.4,1.9,.06,i%2?0xef7fa4:0xffffff,-3.2+i*.8,1.02,8.77,bak);
const loaves=[];for(let i=0;i<13;i++){const m=M(rbox(.95,.5,.6,.22),[0xd98a3a,0xe9b15a,0xc9742c][i%3],-3+(i%7)*1,2.56+(i>6?.42:0),7.85+(i%2)*.3,bak);m.userData=m.position.clone();loaves.push(m)}
for(let i=0;i<9;i++){const q=Q(.92,.12,3.4,i%2?0xffffff:0xf0476b,-3.68+i*.92,7.1,5.5,bak);q.rotation.x=.42}
for(const s of[-1,1])M(new T.CylinderGeometry(.09,.09,6.3,8),0xfffaf0,s*3.9,3.15,6.9,bak);
const sign=(t,w,h,bg,fg,fs)=>new T.MeshLambertMaterial({map:tex(1024,Math.round(1024*h/w),(g,a,b)=>{g.fillStyle=bg;g.fillRect(0,0,a,b);g.strokeStyle=fg;g.lineWidth=14;g.strokeRect(20,20,a-40,b-40);g.fillStyle=fg;g.font=`${fs}px Lilita`;g.textAlign='center';g.textBaseline='middle';t.forEach((l,i)=>g.fillText(l,a/2,b*(i+.5+ (t.length>1?0:0))/t.length+6))})});
let signs;
// plaza with the statue at the end of the street
const plaza=new T.Group();town.add(plaza);plaza.position.set(0,0,-62);M(new T.CylinderGeometry(9,9.4,.4,40),0xe8d8bd,0,.15,0,plaza);B(4.6,2.8,4.6,0xcfc4b4,0,1.7,0,plaza,.15);B(5.2,.5,5.2,0xb9ad9c,0,3.1,0,plaza,.12);
// the lonely hill
const hill=new T.Group();S.add(hill);hill.position.set(-400,0,0);{const g=new T.Mesh(new T.PlaneGeometry(900,900),new T.MeshLambertMaterial({map:grass}));g.rotation.x=-Math.PI/2;hill.add(g);const c=new T.Mesh(new T.CylinderGeometry(5.5,34,40,9,6),new T.MeshLambertMaterial({color:0x8fcb68,flatShading:true}));c.position.y=20;c.castShadow=c.receiveShadow=true;hill.add(c);
 const h=house(hill,-1.9,-1.6,.25,{f:1,w:5,c:paint[1]});h.position.y=40;h.scale.setScalar(.62);const q=rng(9);for(let i=0;i<60;i++){const a=q()*6.28,d=70+q()*60,u=4+q()*3;const b=Q(u,u*1.1,u,paint[Math.floor(q()*9)],Math.cos(a)*d,u*.5,Math.sin(a)*d,hill);const t=M(new T.ConeGeometry(u*.86,u*.6,4),roofs[i%4],b.position.x,u*1.35,b.position.z,hill);t.rotation.y=.785}
 for(let i=0;i<30;i++){const y=q(),a=q()*6.28,R0=mix(33,6,y);M(rbox(1.2,.9,1,.3),0xb5ab9f,Math.cos(a)*R0,y*39,Math.sin(a)*R0,hill)}}
// bedroom
const room=new T.Group();S.add(room);room.position.set(400,0,0);let clk;{const wood=new T.MeshLambertMaterial({map:tex(256,256,(g)=>{for(let i=0;i<6;i++){g.fillStyle=['#8f5f3c','#99683f','#875836'][i%3];g.fillRect(0,i*43,256,43);g.fillStyle='#6d4429';g.fillRect(0,i*43,256,3)}},[3,3])});
 Q(20,.4,18,wood,0,-.2,0,room);const wall=new T.MeshLambertMaterial({map:tex(256,256,(g)=>{g.fillStyle='#3e6f8e';g.fillRect(0,0,256,256);g.fillStyle='#4a7e9e';for(let i=0;i<4;i++)g.fillRect(i*64,0,26,256)},[3,1])});
 Q(20,14,.4,wall,0,7,-6,room);Q(.4,14,18,wall,-9,7,0,room);Q(20,.6,.6,0xfffaf0,0,.3,-5.7,room);
 B(6,1.4,9.6,0x8a5230,0,.8,-1,room,.15);B(6.2,4,.5,0x8a5230,0,2.2,-5.6,room,.2);B(5.6,.9,9.2,0xf4f1ea,0,1.75,-1,room,.3);B(3.6,.8,1.9,0xffffff,0,2.5,-4.4,room,.35);
 win(room,-6,7.2,-5.7,0,3,4).children[1].material=new T.MeshLambertMaterial({color:0x1b2766,emissive:0x1b2766,emissiveIntensity:.6});B(2.4,2.2,2.2,0x9c6238,5,1.1,-4.4,room,.1);M(new T.CylinderGeometry(.7,1,1.1,16),bulbM,5,3.6,-4.4,room);M(new T.CylinderGeometry(.1,.3,.9,8),0x25313d,5,2.6,-4.4,room);
 const g=new T.Group();g.position.set(4.6,8.6,-5.65);room.add(g);M(new T.CylinderGeometry(1.7,1.7,.3,36),0xfffaf0,0,0,0,g).rotation.x=Math.PI/2;const ring=M(new T.TorusGeometry(1.7,.18,10,40),0xe8503f,0,0,.1,g);const hh=new T.Group(),mh=new T.Group();Q(.2,.95,.08,0x1c1720,0,.42,.22,hh);Q(.13,1.4,.08,0x1c1720,0,.62,.28,mh);g.add(hh,mh);for(let i=0;i<12;i++){const a=i/12*6.28;const q=Q(.1,i%3?.18:.34,.05,0x1c1720,Math.sin(a)*1.36,Math.cos(a)*1.36,.18,g);q.rotation.z=-a}clk={g,hh,mh}}
const blanket=new T.Group();room.add(blanket);{const m=new T.MeshLambertMaterial({map:tex(256,256,(g)=>{const c=['#d94f4f','#f2b632','#f6ead2','#2fa7a0'];for(let y=0;y<4;y++)for(let x=0;x<4;x++){g.fillStyle=c[(x+y*3)%4];g.fillRect(x*64,y*64,64,64);g.strokeStyle='rgba(255,255,255,.5)';g.setLineDash([6,5]);g.strokeRect(x*64+4,y*64+4,56,56)}},[1,1])});
 const g=new T.PlaneGeometry(6.6,8.4,50,60);const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i);const d=Math.hypot(x/2.1,(y-1.2)/2.3);let h=2.35+Math.pow(Math.max(0,1-d*d),1.4)*3.5+Math.sin(x*3+y)*.05;const e=Math.max(0,Math.abs(x)-2.75);h-=e*3;p.setZ(i,h)}g.computeVertexNormals();const b=new T.Mesh(g,m);b.rotation.x=-Math.PI/2;b.position.set(0,0,0);b.castShadow=b.receiveShadow=true;blanket.add(b)}

let G,crowd=[],towers=[],dogs=[],medal,statue,phone,bag,hero,pan,car,ram,alc;
function cast(){
 hero=new Guy({shirt:0x14a89b,sleeve:0x14a89b,stripe:0xffffff,hood:1,phones:1,hair:'messy',hc:0x2b1b17,pants:0x27324f,shoe:0xf4f4f4,n:['53650',1],nc:'c'});
 pan=new Guy({shirt:0xff8fb0,apron:0xffffff,hair:'bun',hc:0x5a2b1a,hat:'chef',skin:0xd99a6c,pants:0x6b4a7a,n:['48012',2],nc:'g',face:{lash:1}});
 car=new Guy({shirt:0x2f62c9,tie:0xf2c14b,bag:1,hair:'short',hc:0x1d1a1a,hat:'cap',hatc:0x2f62c9,skin:0xb87444,pants:0x1f2f5c,n:['39140',2],nc:'y'});
 ram=new Guy({shirt:0xe9e2d0,poncho:0x9b2a35,hair:'bald',hc:0xe8e8e8,beard:0xe8e8e8,hat:'straw',pants:0x5b4636,n:['99',2],nc:'r',face:{brow:'#b9b9b9'}});
 alc=new Guy({shirt:0x26242e,sash:0xf2c14b,tie:0xffffff,hair:'bald',hc:0x4a3527,hat:'top',pants:0x26242e,n:['61027',2],nc:'g',face:{stache:'#4a3527'}});
 const sk=[0xf1c39b,0xd99a6c,0xb87444,0x8a5230,0xf6d2b0],sh=[0xe05a47,0xf2b632,0x7fb7e8,0x8a63c9,0x5fb35a,0xf4f1ea,0xf08a3c,0x4b5a73,0xd16a9a],hr=['short','long','curly','messy','bun','bald'];const q=rng(77),nn=['27031','18','44052','9','31','52016','24','71','35008','13','60','28045','37','19022','55','8'];
 for(let i=0;i<16;i++){const n=(Math.floor(20000+q()*60000)+'').slice(0,3)+(nn[i].slice(-2).padStart(2,'1')),v=+n.slice(3);crowd.push(new Guy({skin:sk[i%5],shirt:sh[i%9],overall:i%5===2?0x3d5f94:0,apron:0,pants:[0x2c3550,0x5b4636,0x3f5a4a,0x4a4458][i%4],hair:hr[i%6],hc:[0x2b1b17,0x6b3a1e,0xc98a3a,0x1d1a1a,0xa0472a][(i*3)%5],hat:i===3?'beanie':i===9?'straw':0,hatc:0xe8503f,n:[n,2],nc:v>50?'r':v>25?'y':'g',face:{lash:i%6===1||i%6===4?1:0,glasses:i%7===5?1:0}}))}
 for(const g of[hero,pan,car,ram,alc,...crowd])S.add(g.g);
 const dog=(c,c2)=>{const g=new T.Group(),h=new T.Group();B(1,1,1.9,c,0,1.25,0,g,.18);for(const x of[-.32,.32])for(const z of[-.65,.65])B(.34,.9,.36,c2,x,.45,z,g,.1);h.position.set(0,1.75,.95);g.add(h);B(1.05,.95,.95,c,0,.35,.15,h,.2);B(.55,.42,.5,c2,0,.14,.75,h,.14);B(.24,.18,.14,0x1c1720,0,.3,1.02,h,.06);for(const x of[-.27,.27])M(new T.SphereGeometry(.1,10,10),0x1c1720,x,.5,.63,h);for(const x of[-.52,.52]){const e=B(.24,.62,.4,c2,x,.5,.05,h,.1);e.rotation.z=x>0?.25:-.25}const t=B(.24,.24,.85,c2,0,1.75,-1.15,g,.1);t.rotation.x=.7;const n=new Num(c===0xd9a05b?'3':'1','g');n.lay([1],()=>1,.5);n.g.position.set(0,3.35,.5);g.add(n.g);S.add(g);return{g,h,t,n}};
 dogs=[dog(0xd9a05b,0xb87a3a),dog(0xf4efe6,0x4a3a34),dog(0x6b4a35,0x3b2a22)];
 // giant towers above the clouds
 const tq=rng(31);for(let i=0;i<46;i++){const c=['c','r','y','g'][i%4],g=new T.Group();let y=0;const L=2+Math.floor(tq()*3);for(let k=0;k<L;k++){const s=5+k*3.2,m=new T.Mesh(digit(''+Math.floor(1+tq()*9)),(new Num('1',c)).d[0].material);m.scale.setScalar(s);m.position.y=y;y+=s*1.05;m.castShadow=true;g.add(m)}const cc=cloud(i+90);cc.scale.setScalar(3.4);cc.position.y=-.6;g.add(cc);S.add(g);towers.push(g);g.userData={ph:tq()}}
 medal=new T.Group();M(new T.CylinderGeometry(.42,.42,.12,26),0xffcf3a,0,0,0,medal).rotation.x=Math.PI/2;{const z=new T.Mesh(digit('0'),mat(0xb97f0c));z.scale.setScalar(.5);z.position.set(0,-.25,.08);medal.add(z)}for(const s of[-1,1]){const q=B(.2,1.7,.06,s>0?0xe0353f:0x2f62c9,s*.36,1.05,-.02,medal,.02);q.rotation.z=-s*.42}S.add(medal);
 statue=new Guy({shirt:0xe0a526,skin:0xe0a526,pants:0xc98f1a,hood:0,hair:'messy',hc:0xc98f1a,shoe:0xc98f1a,n:'0',nc:'y'});statue.g.traverse(o=>{if(o.isMesh&&o!==statue.face&&!statue.num.g.getObjectById(o.id))o.material=new T.MeshLambertMaterial({color:0xf0b52e,emissive:0x7a4d00,emissiveIntensity:.35})});S.add(statue.g);statue.num.c.scale.setScalar(.001);
 phone=new T.Group();B(.7,1.2,.12,0x1c1720,0,0,0,phone,.05);const sc=new T.Mesh(new T.PlaneGeometry(.58,1.02),new T.MeshBasicMaterial({color:0xbfe9ff}));sc.position.z=.07;phone.add(sc);S.add(phone);
 signs=[[bak,['PANADERÍA'],5.6,1.3,'#fffaf0','#c2305a',190,0,1.15,8.82,0],[plaza,['EL ÚNICO','CON CERO'],4,1.5,'#6b4a1e','#ffd76a',150,0,1.75,2.34,0]].map(([p,t,w,h,bg,fg,fs,x,y,z])=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),sign(t,w,h,bg,fg,fs));m.position.set(x,y,z);p.add(m);return m});
}
// ---------- camera helper ----------
let shake=0;const cam=(p,l,f=50)=>{C.position.set(...p);C.fov=f;C.lookAt(...l)};
const path=(k,A,B2)=>cam(v3(A[0],B2[0],k),v3(A[1],B2[1],k),mix(A[2]||50,B2[2]||50,k));
const bp=(x,y,z)=>[bak.position.x-z,y,bak.position.z+x]; // bakery local -> world
const pops=(t,ts)=>ts.map(a=>t<a?0:back(cl((t-a)/.28)));
const HS=i=>[1.5,2.3,3.4,5,7.4][i],PS=i=>[1.5,1.5,2,2.8,3.8][i];
function street(t,o={}){crowd.forEach((c,i)=>{if(o.skip&&o.skip(i))return;const s=i%2?1:-1,sp=1.5+(i%4)*.45,L=74;let z=((i*13.7+s*t*sp)%L+L)%L-62;const x=s*(2.6+((i*2.3)%4.6));if(z>(o.z??99))return;c.at(x,z,s>0?0:Math.PI).f(['calm','bored','happy','calm','smug','phone'][i%6]).walk(t*sp*1.9+i);c.num.bob(t,i)})}
let emph=0;
// ---------- shots ----------
const shots=[
[0,2.62,(t)=>{mood('day');town.visible=true;const k=ez(seg(t,0,2.6));street(t,{skip:i=>i<4});
  pan.at(-2.1,2.2+t*.9,.12).f('happy').walk(t*5);car.at(1.5,.6+t*.9,-.08).f('calm').walk(t*5+1.4);crowd[2].at(4.6,-3.6+t*.9,-.1).f('bored').walk(t*4.6);crowd[0].at(-5.2,-3+t*.9,.1).f('smug').walk(t*4.8+2);[pan,car].forEach((c,i)=>c.num.bob(t,i));
  path(k,[[-.2,5.6,13.6],[-.2,5.6,1.5],52],[[1.2,7.8,17.5],[0,6.2,-4],56])}],
[2.62,4.86,(t)=>{mood('day');const k=ez(seg(t,2.6,5));street(t);path(k,[[-6,14,13],[1,3.5,-14],56],[[2,24,20],[0,2,-22],58])}],
[4.86,6.45,(t)=>{mood('day');const k=seg(t,4.86,6.4),p=bp(0,0,6.6);pan.at(p[0],p[2],-Math.PI/2).f(t<5.6?'talk':'happy').idle(t);pan.arms([.5+Math.sin(t*9)*.15,.35],[2.3+Math.sin(t*12)*.25,.35]);pan.num.lay([1,1].map((_,i)=>back(cl((t-5.5-i*.12)/.25))*.35+.8));pan.num.bob(t);street(t,{skip:i=>i<16});
  const q=bp(1.2,0,8);path(ez(k),[bp(3.6,6.8,20.5),bp(0,5.4,6),48],[bp(2.2,6.6,18.4),bp(0,5.7,6),46])}],
[6.45,8.1,(t)=>{mood('day');const l=t-6.45;car.at(-3+l*2.6,-24,Math.PI/2-.55).f('happy').walk(t*9);car.arms([2.3+Math.sin(t*10)*.3,.6],[.4,.1]);car.num.bob(t);street(t,{z:-30,skip:i=>i>9});cam([-1.4+l*2.2,6.4,-10.4],[-2.4+l*2.5,5.4,-24],48)}],
[8.1,10.3,(t)=>{mood('day');const l=8.1-6.45,k=ez(seg(t,8.1,9.7));car.at(-3+l*2.6+(t-8.1)*.4,-24,.1).f('calm').idle(t);car.num.bob(t);street(t,{z:-30,skip:i=>i>9});const x=1.3+(t-8.1)*.4;path(k,[[x+.6,7.4,-14],[x,7.4,-24],46],[[x+.3,8.9,-17.6],[x,9.7,-24],42]);car.num.c.scale.multiplyScalar(1+Math.sin(cl((t-9.45)/.5)*Math.PI)*.16)}],
[10.3,11.98,(t)=>{mood('day');const k=seg(t,10.3,12);[4,8,11].forEach((n,i)=>{const c=crowd[n];const w=ez(seg(t,11.0+i*.05,11.22+i*.05));c.at((i-1)*3.6,-20-(i===1?0:.8),0).f(w>.5?'bored':'shiftyL').idle(t,i).look(mix(0,(i-1||.9)*1.05,w),mix(0,-.12,w));c.num.bob(t,i)});street(t+30,{skip:i=>[4,8,11].includes(i)||i%2});path(k,[[0,6.4,-5.4],[0,5.2,-21],50],[[0,6.2,-7],[0,5.3,-21],48])}],
[11.98,15.1,(t)=>{mood('day');const l=t-11.98,c=crowd[7],k=ez(seg(t,12,15));c.at(0,-32+l*2.2,0).f('worried').walk(t*7);c.look(Math.sin(t*3)*.5,.1);c.num.bob(t);
  [1,2,3,5,6,10,12,13].forEach((n,i)=>{const s=i%2?1:-1,z=-29+Math.floor(i/2)*4.2,g=crowd[n].at(s*(4.2+(i%3)*.5),z,0);const a=Math.atan2(-g.g.position.x,c.g.position.z-z);g.g.rotation.y=a*.92;g.f(i%3===0?'shock':'bored').idle(t,i).look(0,-.1);if(i%3===0)g.arms([.2,.2],[2.2,-.35]);g.num.bob(t,i)});
  path(k,[[2.6,9.6,-9],[0,5,-29],54],[[-1.6,7.4,-10.5],[0,5.6,-26],50])}],
[15.1,17.02,(t)=>{mood('day');const k=seg(t,15.1,17);ram.at(0,-26,0).f(t<15.86?'worried':'shock').idle(t);ram.look(0,.1);const b=t<15.86?0:back(cl((t-15.86)/.3));ram.num.lay([.7+.3*b,.7+.3*b],()=>1.5+.5*b);ram.num.bob(t);if(t>15.86)ram.arms([2.6,.25],[2.6,.25]);shake=t>15.86?.25*(1-seg(t,15.86,16.3)):0;street(t+9,{z:-30,skip:i=>i>8});path(ez(k),[[1.6,6.4,-13.6],[0,5.6,-26],48],[[.8,6.6,-12.6],[0,6.2,-26],50])}],
[17.02,18.42,(t)=>{mood('gold');const k=eo(seg(t,17.02,18.4));ram.at(-398.2,2.4,.1,40).f('sad').look(0,.2);ram.body.position.y=-1.55;ram.lL.rotation.x=ram.lR.rotation.x=-1.5;ram.arms([.7,0],[.7,0]);ram.num.lay([1,1],()=>1.9);path(k,[[-396.5,45.5,14],[-398.6,44.4,0],50],[[-384,57,56],[-399,36,0],52])}],
[18.42,19.72,(t)=>{mood('day');const k=seg(t,18.42,19.7);hero.at(0,-26,0).f(t<18.84?'talk':'happy').idle(t);hero.arms([.1,.15],t<19.0?[.1,.15]:[1.5,-.75]);hero.num.bob(t);street(t+4,{z:-30,skip:i=>i>9});path(ez(k),[[1.8,5.6,-14.2],[0,4.9,-26],48],[[.6,5.8,-15],[0,5.3,-26],46])}],
[19.72,20.56,(t)=>{mood('day');const k=back(seg(t,19.72,20.05));hero.at(0,-26,0).f('proud').idle(t);hero.arms([.1,.5],[.1,.5]);hero.num.bob(t);hero.num.lay([1],()=>mix(1.5,2.3,k));street(t+4,{z:-30,skip:i=>i>9});cam([.2,6.8,-17.4],[0,6.7,-26],46);emph=k}],
[20.56,22.18,(t)=>{mood('day');const l=t-20.56,k=ez(seg(t,20.9,21.5));hero.at(1.5,-50,-.42).f(t>21.4?'proud':'happy').idle(t);alc.at(-1.7,-49.6,.62).f(t>21.4?'happy':'talk').idle(t);alc.arms([mix(.6,1.75,k),-.15],[mix(.4,1.6,k),-.3]);hero.num.bob(t);alc.num.bob(t,1);
  medal.visible=true;const a=[-.2,4.6,-48.2],b=[1.22,3.05,-49.25];medal.position.set(...v3(a,b,k));medal.rotation.y=-.42*k;medal.scale.setScalar(1.05);
  [0,1,2,3,5,6,8,9,10,12].forEach((n,i)=>{const c=crowd[n].at(-6.8+(i%5)*3.4,-54.5-Math.floor(i/5)*3,(2-i%5)*.1).f('happy');const u=Math.abs(Math.sin(t*9+i));c.arms([1.5,-.2-u*.3],[1.5,-.2-u*.3]);c.body.position.y=Math.abs(Math.sin(t*6+i))*.3;c.num.bob(t,i)});confetti(t-21.3,[0,9,-49]);path(ez(seg(t,20.56,22.1)),[[1,7,-35.5],[0,5.2,-50],50],[[-.4,6.4,-37.2],[0,5.2,-50],48])}],
[22.18,23.46,(t)=>{mood('day');const k=eo(seg(t,22.18,23.4));statue.at(0,-62,0,3.35).f('proud');statue.arms([.1,.9],[2.7,.2]);statue.num.g.position.y=6.4;statue.num.c.visible=false;statue.num.d[0].scale.setScalar(2.4);[0,1,2,3,5,6,8,9].forEach((n,i)=>{const c=crowd[n].at((i%2?1:-1)*(3.6+Math.floor(i/2)*1.9),-54.5+Math.floor(i/2)*.9,Math.PI+(i%2?.5:-.5)).look(0,-.45);c.arms([1.5,-.3],[1.5,-.3]);c.num.bob(t,i)});hero.at(1.9,-53,-.25).f('smug').idle(t);hero.num.bob(t);path(k,[[1.4,6.2,-47],[0,8.6,-62],54],[[.4,7.4,-38],[0,7.2,-62],54])}],
[23.46,25.2,(t)=>{mood('day');const l=t-23.46,b=ez(seg(t,24.1,24.5));dogs.forEach((d,i)=>{d.g.visible=true;d.g.position.set((i-1)*2.5-.6,0,-24.2+(i===1?.5:0));d.g.rotation.set(b*.32,.25,0);d.h.rotation.x=b*.45;d.t.rotation.y=Math.sin(t*16+i)*.6;d.n.g.rotation.y=-.1});hero.at(-5.4+l*3.4,-29,1.15).f('proud').walk(t*8);hero.arms([.3,.1],[1.9,.9]);hero.num.bob(t);street(t+3,{z:-30,skip:i=>i>6});cam([1.2,8.2,-11.5],[-.4,3.4,-27],50)}],
[25.2,27.2,(t)=>{mood('day');const k=ez(seg(t,25.2,27.1)),d=seg(t,26,27);hero.at(0,-26,0).f(t<25.9?'worried':t<26.4?'shifty':t<26.75?'shiftyL':'worried').idle(t);hero.look(t<25.9?0:t<26.4?-.35:.35,.05);hero.num.bob(t);sun.intensity*=1-.45*d;hemi.intensity*=1-.35*d;street(t+4,{z:-30,skip:i=>i>9});path(k,[[.5,5.7,-16.5],[0,5.3,-26],46],[[.1,5.1,-18.6],[0,4.7,-26],42])}],
[27.2,30.35,(t)=>{mood('night');const k=ez(seg(t,27.2,30.3));blanket.visible=true;hero.num.g.visible=true;hero.at(400,-1.2,0);hero.body.visible=false;hero.num.g.position.y=6.7+Math.sin(t*2)*.07;const fl=.8+.2*Math.sin(t*23)*Math.sin(t*7);lamp[0].color.set(0x8fd8ff);lamp[0].intensity=60*fl;lamp[0].position.set(400,4.6,3.2);lamp[1].color.set(0xffb45e);lamp[1].intensity=35;lamp[1].position.set(405,4.6,-3);phone.position.set(400.5,3.6,2.35);phone.rotation.set(-1.1,.25,0);phone.scale.setScalar(1.1);clk.hh.rotation.z=-(11+k*3)/12*6.283;clk.mh.rotation.z=-k*3*6.283;blanket.scale.y=1+Math.sin(t*2.4)*.012;path(k,[[404.6,8.6,14.5],[400,5.2,-1],52],[[402,7.6,11.6],[400.3,5.6,-1],50])}],
[30.35,31.86,(t)=>{mood('night');const k=ez(seg(t,30.35,31.0));clk.hh.rotation.z=-mix(1.6,3,k)/12*6.283;clk.mh.rotation.z=-(k*2)*6.283+0;lamp[0].color.set(0xffc985);lamp[0].intensity=50;lamp[0].position.set(405.5,8.6,-.5);blanket.visible=true;shake=t>30.98?.08*(1-seg(t,30.98,31.3)):0;path(seg(t,30.35,31.86),[[403.9,8.4,2.2],[404.6,8.5,-6],48],[[404.2,8.5,1.2],[404.6,8.6,-6],46])}],
[31.86,34.1,(t)=>{mood('night');const l=t-31.86;blanket.visible=true;hero.at(400,-2.7,0).f(t<32.5?'tired':t<33.2?'up':'tired');hero.body.position.y=-.2+back(seg(t,31.86,32.15))*1.15;hero.lL.visible=hero.lR.visible=false;blanket.scale.y=.55;blanket.position.z=2.6;hero.look(0,t>32.45?-.45:0,t>33.2?.18:0);hero.arms([.3,.2],[.3,.2]);hero.num.g.position.y=6.95+Math.sin(t*2)*.05;lamp[0].color.set(0xa9dcff);lamp[0].intensity=45;lamp[0].position.set(401.5,6.5,5);lamp[1].color.set(0xffb45e);lamp[1].intensity=40;lamp[1].position.set(405,4.6,-3);path(ez(seg(t,31.86,34)),[[401.4,6.8,8.8],[400,5.7,-2.7],50],[[400.6,6.9,7.4],[400,6.1,-2.7],48])}],
[34.1,36.02,(t)=>{nightSt();const l=t-34.1;hero.at(0,-34+l*4.4,0).f('angry').walk(t*12);hero.num.bob(t);path(ez(seg(t,34.1,36)),[[2.6,5.4,-13.5],[0,5,-34],50],[[1.2,5,-14.2],[0,5.2,-26],48])}],
[36.02,38.46,(t)=>{nightSt();const k=seg(t,36.02,36.5),p=seg(t,37.0,38.4),j=Math.sin(t*46)*.035*p;hero.at(j,-26,0).f(p>0?'effort':'angry');hero.arms([mix(0,2.95,ez(k)),-.12],[mix(0,2.95,ez(k)),-.12]);hero.look(0,-.2);hero.body.position.y=-.15*p;hero.lL.rotation.z=.12;hero.lR.rotation.z=-.12;hero.num.g.position.y=mix(5.95,5.35,ez(k))-.25*p;hero.num.lay([1],()=>1.5);hero.num.d[0].scale.y=1.5*(1+.28*p);hero.num.c.position.y+=.25+.4*p;hero.num.c.scale.y=1.15*(1+.3*p*(.6+.4*Math.sin(t*30)));path(ez(seg(t,36.02,38.4)),[[1.6,6.6,-12.8],[0,5.7,-26],48],[[.6,6.6,-15.6],[0,6,-26],44])}],
[38.46,43.12,(t)=>{nightSt();const ts=[39.42,40.3,41.22,42.32],ks=[1,...pops(t,ts)];const y0=pullY(t,38.46);hero.at(-1.2,-26,.75).f(t<39.42?'effort':'shock');hero.arms([1.35,-.1],[1.2,-.1]);hero.look(-.4,-.3*seg(t,39.4,39.7));hero.num.g.position.set(0,y0,2.35);hero.num.lay(ks,HS,1.15);const n=ts.filter(a=>t>=a).length,last=n?ts[n-1]:38.46;hero.num.lay(ks,HS,mix(1.15,3.4,seg(hero.num.top,1,20)));shake=n?(.18+n*.12)*(1-seg(t,last,last+.4)):0;
  const st=[[[.8,6.2,-13.5],[0,5.2,-26],48],[[2,6,-11],[0,6.4,-26],52],[[-2.4,5.4,-7],[0,8,-26],56],[[3,4,1],[0,9.4,-26],60],[[-2.6,3,10.5],[0,11.5,-26],64]];const kk=eo(seg(t,last-.03,last+.32));path(n?kk:1,st[Math.max(0,n-1)],st[n])}],
[43.12,45.6,(t)=>{nightSt();hero.at(-1.2,-26,.75).f(t<43.9?'up':'shock');hero.arms([1.35,-.1],[1.2,-.1]);hero.look(t<44.9?0:-.35,t<44.9?.2:-.45);hero.num.g.position.set(0,2.6,2.35);hero.num.lay([1,1,1,1,1],HS,3.4);path(ez(seg(t,43.12,45.5)),[[1.6,5.4,-14.6],[0,4.4,-26],46],[[.5,4.9,-16.4],[0,4.6,-26],44])}],
[45.6,49.2,(t)=>{nightSt();const k=eo(seg(t,45.6,46.7));hero.at(-1.2,-26,.75).f('shock').look(-.35,-.45);hero.arms([1.35,-.1],[1.2,-.1]);hero.num.g.position.set(0,2.6,2.35);hero.num.lay([1,1,1,1,1],HS,3.4);const k2=ez(seg(t,46.4,49.2));path(k,[[1.5,3.4,-14],[0,7,-26],52],[[-3+k2*5,2.6+k2*2,13-k2*2],[0,9.6,-26],62]);emph=0}],
[49.2,51.62,(t)=>{mood('day');bakScene(t);const g=ez(seg(t,49.7,50.2)),p=seg(t,50.2,51.5);hero.f(p>0?'effort':'smug');hero.arms([mix(.2,2.6,g),-.1],[mix(.2,2.6,g),-.1]);pan.f(p>.2?'shock':'calm');pan.look(0,p>.2?-.3:0);const w=pan.num;w.lay([1,1]);w.g.position.y-=.35*p;w.c.position.y+=.3*p;w.g.position.x=Math.sin(t*40)*.04*p;path(ez(seg(t,49.2,51.5)),[bp(4.4,7,19),bp(.4,5.2,7),50],[bp(3,7,17.6),bp(.4,5.8,7),47])}],
[51.62,53.24,(t)=>{mood('day');bakScene(t);const ts=[51.68,51.95,52.2];pan.f('shock');hero.f('shock');pan.arms([2.6,.3],[2.6,.3]);hero.arms([2.4,.3],[2.4,.3]);pan.look(0,-.4);hero.look(0,-.4);pan.num.lay([1,1,...pops(t,ts)],PS,2.4);pan.num.g.position.y-=.4;const n=ts.filter(a=>t>=a).length,last=n?ts[n-1]:0;shake=n?.35*(1-seg(t,last,last+.35)):0;loaves.forEach((m,i)=>{const l=Math.max(0,t-51.7-(i%4)*.03),u=m.userData;m.position.set(u.x+(i%5-2)*l*1.6,Math.max(2.5,u.y+(8+i%4*2)*l-14*l*l),u.z+(i%3)*l*1.8);m.rotation.set(l*7,l*5,i)});path(eo(seg(t,51.62,52.5)),[bp(3,6.4,17.5),bp(.2,6,7),50],[bp(3.4,4.4,24.8),bp(0,7.6,7),76])}],
[53.24,55.2,(t)=>{mood('day');const k=ez(seg(t,53.3,55.2));street(t);hero.at(0,-14,Math.PI).look(0,-.6);hero.num.bob(t);hero.num.lay([1]);path(k,[[1.4,4.6,-4.5],[0,5.6,-20],52],[[.6,5.2,-6],[0,12.5,-28],56])}],
[55.2,59.62,(t)=>{mood('day');const k=ez(seg(t,55.2,57.4)),k2=seg(t,55.2,59.6);street(t);towers.forEach((g,i)=>{g.visible=true;const s=i%2?1:-1,row=Math.floor(i/2),x=i<30?s*(5+(row%3)*9.5):s*(38+(i%5)*11),z=i<30?-2-row*7.4:-20-(i%8)*13;const a=back(seg(t,55.5+g.userData.ph*.8,56.1+g.userData.ph*.8));g.position.set(x,15.5+Math.sin(t+i)*.3+(i%3)*2,z);g.scale.setScalar(i<30?.92:1.1);g.children.forEach((m,j)=>{if(j<g.children.length-1)m.visible=a>.02;});g.children.slice(0,-1).forEach((m,j)=>{const s0=5+j*3.2;m.scale.setScalar(Math.max(.001,s0*a))})});path(k,[[0,13,8],[0,15,-40],58],[[mix(-3,5,k2),mix(37,45,k2),46],[0,20,-40],58])}],
[59.62,61.86,(t)=>{mood('day');[0,1,2,3,5,6,8,9,10,12,13,15].forEach((n,i)=>{const s=i%2?1:-1,l=t-59.6,c=crowd[n].at(s*(3+(i%3)*1.7),-37+Math.floor(i/2)*3.6+l*2,s*.03).f('phone').walk(t*5+i*1.3,.7);c.look(0,.42);c.arms([1.25,-.25],[1.25,-.25]);c.num.bob(t,i)});hero.at(0,-19,0).f('up').idle(t).look(0,-.6*ez(seg(t,60.6,61.1)));hero.num.bob(t);path(ez(seg(t,59.62,61.8)),[[0,9.4,-2],[0,5.2,-22],52],[[0,6.6,-6.4],[0,5.8,-20],48])}],
[61.86,64.06,(t)=>{mood('day');const k=ez(seg(t,61.86,62.7)),k2=seg(t,62.85,64.0);hero.at(0,-26,0).f(t<62.8?'talk':'smug').idle(t);hero.look(0,0);hero.arms([.1,.15],[1.55,-.1]);hero.num.bob(t);street(t+4,{z:-30,skip:i=>i>9});const z=k2*k2;path(z,[[mix(.5,.2,k),5.5,mix(-13.4,-14.4,k)],[0,4.95,-26],48],[[0,8.6,-23.6],[0,8.4,-26.2],44])}],
[64.06,99,()=>{S.visible=false}]];
function nightSt(){mood('night');lamp[0].color.set(0xffb45e);lamp[1].color.set(0xffb45e);lamp[0].intensity=95;lamp[0].position.set(-7.4,7,-23);lamp[1].intensity=80;lamp[1].position.set(7.4,7,-31);fill.intensity=26;fill.position.set(2,7,-16)}
const pullY=(t,a)=>mix(5.1,2.6,back(seg(t,a,a+.25)));
function bakScene(t){const p=bp(-.6,0,6.6),q=bp(1.7,0,6.9);pan.at(p[0],p[2],-Math.PI/2).idle(t);pan.num.bob(t);hero.at(q[0],q[2],-Math.PI/2-.55).idle(t);hero.num.lay([1,1,1,1,1].slice(0,1));hero.num.bob(t)}
const conf=[];{const q=rng(2);for(let i=0;i<90;i++){const m=new T.Mesh(new T.PlaneGeometry(.3,.45),flagM[i%5]);m.userData=[q()-.5,q(),q()-.5,q()*6];S.add(m);conf.push(m)}}
function confetti(l,[x,y,z]){if(l<0)return;conf.forEach(m=>{const[a,b,c,d]=m.userData;m.visible=true;m.position.set(x+a*15,y+b*5+3*l-4.5*l*l*(.5+b*.4),z+c*9+3);m.rotation.set(d+l*6,d*2+l*5,d)})}

// ---------- 2D layer ----------
const out=document.querySelector('canvas');out.width=W;out.height=H;const g=out.getContext('2d');let caps,logo;const cl2=[];
function word(s,x,y,px,fill,k=1,st=.17){g.save();g.translate(x,y);g.scale(k,k);g.font=`${px}px Lilita`;g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';g.lineWidth=px*st*1.6;g.strokeStyle='#15101c';g.fillStyle='#15101c';g.strokeText(s,0,px*.05);g.strokeText(s,0,0);g.fillStyle=fill;g.fillText(s,0,0);g.restore()}
function endcard(t){const l=t-64.06,k=eo(cl(l/.8));const q=g.createLinearGradient(0,0,0,H);q.addColorStop(0,'#0d1440');q.addColorStop(.6,'#33256e');q.addColorStop(1,'#5a3a9a');g.fillStyle=q;g.fillRect(0,0,W,H);const s=rng(9);g.fillStyle='#fff';for(let i=0;i<120;i++){g.globalAlpha=.25+.6*s();g.beginPath();g.arc(s()*W,s()*H,1+s()*2.6,0,7);g.fill()}g.globalAlpha=1;
 const puff=(x,y,z)=>{g.fillStyle='#cdd6ef';for(const[a,b,c]of[[0,0,1],[-.9,.2,.7],[.9,.22,.72],[-.45,-.4,.75],[.5,-.38,.7]]){g.beginPath();g.arc(x+a*z,y+b*z+z*.12,c*z,0,7);g.fill()}g.fillStyle='#fff';for(const[a,b,c]of[[0,0,1],[-.9,.2,.7],[.9,.22,.72],[-.45,-.4,.75],[.5,-.38,.7]]){g.beginPath();g.arc(x+a*z,y+b*z,c*z,0,7);g.fill()}};
 const lw=930,lh=lw*logo.height/logo.width,a=back(cl((l-.75)/.45));if(a>0){g.save();g.translate(W/2,850);g.scale(a,a);const h=g.createRadialGradient(0,0,20,0,0,520);h.addColorStop(0,'rgba(150,120,255,.55)');h.addColorStop(1,'rgba(150,120,255,0)');g.fillStyle=h;g.scale(1,.5);g.fillRect(-540,-540,1080,1080);g.scale(1,2);g.filter='brightness(1.55) contrast(1.05)';g.drawImage(logo,-lw/2,-lh/2,lw,lh);g.restore()}
 const b=eo(cl((l-1.35)/.4));if(b>0){g.globalAlpha=b;word('¿Qué esconde tu nube?',W/2,850+lh/2+110,78,'#ffe04a',1);const u='myscrollwraped.zerosolutions.cl';g.font='50px Lilita';const uw=g.measureText(u).width+90;g.fillStyle='#fff';g.beginPath();g.roundRect(W/2-uw/2,850+lh/2+205,uw,104,52);g.fill();g.fillStyle='#1a1440';g.textAlign='center';g.textBaseline='middle';g.fillText(u,W/2,850+lh/2+260);g.globalAlpha=1}
 for(const[x,y,z,d]of[[180,300,260,-1],[880,260,280,1],[120,820,300,-1],[960,900,300,1],[200,1400,300,-1],[900,1480,310,1],[540,560,280,-1],[540,1180,300,1],[540,1800,330,1],[540,60,260,-1]]){const v=x===540;puff(v?x:mix(x,d<0?-z*(Math.abs(y-900)<160?2.2:.95):W+z*(Math.abs(y-900)<160?2.2:.95),k),(v?mix(y,y<960?-z*.75:H+z*.55,k):y)+Math.sin(t+x)*8,z)}
 }
function over(t){
 // black flash into the night, white burst into the cloud
 const n=Math.max(1-Math.abs(t-27.2)/.12,1-Math.abs(t-49.2)/.1);if(n>0){g.fillStyle=`rgba(8,6,20,${cl(n)})`;g.fillRect(0,0,W,H)}
 for(const a of[39.42,40.3,41.22,42.32,51.68]){const f=t-a;if(f>=0&&f<.12){g.fillStyle=`rgba(255,255,255,${.42*(1-f/.12)})`;g.fillRect(0,0,W,H)}}
 const z=seg(t,63.62,64.02);if(z>0&&t<64.06){g.fillStyle=`rgba(255,255,255,${z*z})`;g.fillRect(0,0,W,H)}
 if(t>=27.9&&t<30.2)for(let i=0;i<3;i++){const p=((t*.55+i/3)%1);g.save();g.translate(620+p*150+i*16,860-p*330);g.rotate(Math.sin(t*2+i)*.25);g.globalAlpha=Math.sin(p*Math.PI);heart(34+p*20);g.restore()}
 let c;for(const w of caps)if(w[1]<=t+.02)c=w;if(c&&t<64.0){const i=caps.indexOf(c),e=Math.min(caps[i+1]?.[1]??99,c[1]+.95);if(t<e||c[2]&&t<e+.0){const big=/^(53|48)\./.test(c[0]);const d=t-c[1]+.02,k=.72+.28*back(cl(d/.12));word(c[0],W/2,big?1500:t>38.4&&t<46.3?1490:1330,big?250:c[2]?138:122,big||c[2]?'#ffe04a':'#ffffff',k)}}
 if(t>46.4&&t<49.1&&(t-46.4)>.95)word('53.650',W/2,1500,250,'#ffe04a');
 if(t>=51.7&&t<53.2&&t>52.65)word('48.012',W/2,1500,250,'#ffe04a');
}
function heart(s){g.fillStyle='#ff3b5c';g.beginPath();g.moveTo(0,s*.9);g.bezierCurveTo(-s*1.5,-s*.1,-s*.8,-s*1.2,0,-s*.4);g.bezierCurveTo(s*.8,-s*1.2,s*1.5,-s*.1,0,s*.9);g.fill()}
window.draw=t=>{
 S.visible=true;for(const c of[hero,pan,car,ram,alc,statue,...crowd]){c.reset();c.body.visible=c.lL.visible=c.lR.visible=true}
 for(const o of[medal,phone,blanket,...conf,...towers,...dogs.map(d=>d.g)])o.visible=false;blanket.scale.set(1,1,1);blanket.position.set(0,0,0);loaves.forEach(m=>{m.position.copy(m.userData);m.rotation.set(0,m.userData.x*3,0)});shake=0;emph=0;
 const s=shots.find(s=>t>=s[0]&&t<s[1]);s[2](t);
 const X=C.position.x;town.visible=Math.abs(X)<200;hill.visible=X<-200;room.visible=X>200;skyC.visible=!night;sky.position.copy(C.position);stars.position.copy(C.position);
 if(S.visible){if(shake){const q=rng(Math.round(t*30));C.position.x+=(q()-.5)*shake*2;C.position.y+=(q()-.5)*shake*2;C.rotation.z+=(q()-.5)*shake*.06}
  C.updateProjectionMatrix();C.updateMatrixWorld();
  // numbers always read towards the lens
  for(const c of[hero,pan,car,ram,alc,statue,...crowd])if(c.g.visible){const p=c.g.position;c.num.g.rotation.y=Math.atan2(C.position.x-p.x,C.position.z-p.z)*.85-c.g.rotation.y+Math.sin(t*1.3+p.x)*.07}
  towers.forEach(o=>o.rotation.y=Math.atan2(C.position.x-o.position.x,C.position.z-o.position.z)*.8);
  const d=new T.Vector3();C.getWorldDirection(d);const wide=t>=2.62&&t<4.86||t>=17.02&&t<18.42||t>=55.2&&t<59.62,far=wide?70:24,c=C.position.clone().addScaledVector(d,wide?60:15);if(X>200)c.set(400,4,0);
  const o=night?[-14,26,16]:[-22,34,20];sun.target.position.copy(c);sun.position.set(c.x+o[0]*2,c.y+o[1]*2,c.z+o[2]*2);if(X>200)sun.position.set(415,30,40);const k=sun.shadow.camera;k.left=k.bottom=-far;k.right=k.top=far;k.near=1;k.far=220;k.updateProjectionMatrix();
  R.render(S,C);g.drawImage(R.domElement,0,0)}
 else endcard(t);
 over(t)};
window.shotList=shots.map(s=>s[0]);window.END=END;
(async()=>{const f=new FontFace('Lilita','url(lilita.woff2)');await f.load();document.fonts.add(f);await loadDigits();caps=await(await fetch('caps.json')).json();logo=new Image();logo.src='logo.webp';await logo.decode();cast();window.ready=1})().catch(e=>{window.err=e.stack});
