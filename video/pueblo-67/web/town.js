import {T,cl,seg,ez,eo,back,mix,v3,rng,mat,rbox,M,B,Q,tex,Guy,Num,cloud,loadDigits,digit} from './kit.js';
const W=1080,H=1920;let END=70;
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
for(let i=0;i<13;i++)for(const s of[-1,1]){if(i===2&&s===1||i===4&&s===-1)continue;const z=12-i*9.4;house(town,s*15.2,z,s>0?-Math.PI/2:Math.PI/2)}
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

// ---------- extra sets ----------
const sp=(x,y,z)=>[8.2-z,y,-38+x],hp=(x,y,z)=>[-15.2+z,y,-25.6-x];
const gold=new T.MeshLambertMaterial({color:0xffc62e,emissive:0x8a5600,emissiveIntensity:.4});
const casa=new T.Group();town.add(casa);casa.position.set(-15.2,0,-25.6);casa.rotation.y=Math.PI/2;house(casa,0,0,0,{shop:1,f:2,c:paint[1]});
Q(2.9,4.9,.3,0xfffaf0,0,2.4,4,casa);Q(2.4,4.5,.36,0x2a2030,0,2.3,4.02,casa);win(casa,-2.9,2.8,4.05,0,1.3,1.8);win(casa,2.9,2.8,4.05,0,1.3,1.8);Q(3.4,.3,2,0xcfc4b4,0,.15,5,casa);
const door=new T.Group();door.position.set(1.2,0,4.2);casa.add(door);Q(2.4,4.5,.2,0x2d4d6e,-1.2,2.3,0,door);M(new T.SphereGeometry(.14,10,10),0xf2c14b,-2.1,2.2,.18,door);for(const y of[1.3,3.3])Q(1.6,1.4,.08,0x3d648c,-1.2,y,.1,door);
const stop=new T.Group();town.add(stop);stop.position.set(8.2,0,-38);stop.rotation.y=-Math.PI/2;
B(7.4,.35,1.7,0xb5764a,0,1,0,stop,.1);B(7.4,1.2,.25,0xb5764a,0,2.1,-.95,stop,.1);for(const s of[-1,1]){Q(.3,1,1.4,0x25313d,s*3,.5,0,stop);Q(.22,8.4,.22,0x25313d,s*4.2,4.2,-1.2,stop)}
B(9.4,.35,4,0x2f62c9,0,8.5,-.2,stop,.1);const busP=new T.Group();busP.position.set(-6.2,0,-.6);stop.add(busP);Q(.2,6.6,.2,0x25313d,0,3.3,0,busP);
const suit=new T.Group();S.add(suit);B(2.1,1.6,.75,0xb5532f,0,.95,0,suit,.14);for(const x of[-.6,.6])B(.2,1.66,.8,0x6b2f1a,x,.95,0,suit,.05);B(.8,.14,.2,0x3a2018,0,2,0,suit,.05);for(const x of[-.35,.35])B(.12,.3,.16,0x3a2018,x,1.86,0,suit,.04);
// school
const school=new T.Group();S.add(school);school.position.set(800,0,0);
{const fl=new T.MeshLambertMaterial({map:tex(256,256,g=>{for(let y=0;y<4;y++)for(let x=0;x<4;x++){g.fillStyle=(x+y)%2?'#d9c49a':'#e8d7b4';g.fillRect(x*64,y*64,64,64)}},[4,4])});Q(40,.4,34,fl,0,-.2,0,school);
 Q(40,15,.4,0x8fd0c4,0,7.5,-11,school);Q(40,4,.5,0x4f9f95,0,2,-10.95,school);for(const s of[-1,1])Q(.4,15,34,0x8fd0c4,s*18,7.5,0,school);
 for(const x of[-13,13])win(school,x,8,-10.7,0,4,4.6)}
const desk=(x,z)=>{const g=new T.Group();g.position.set(x,0,z);school.add(g);B(2.9,.22,1.5,0xe0a35c,0,2.15,1.7,g,.08);for(const a of[-1.2,1.2])for(const b of[1.2,2.2])Q(.14,2.1,.14,0x4a5a68,a,1.05,b,g);B(1.9,.2,1.6,0xe8503f,0,.88,0,g,.08);B(1.9,1.5,.2,0xe8503f,0,2,-.8,g,.08);for(const a of[-.8,.8])Q(.14,.9,.14,0x4a5a68,a,.45,.6,g);return g};
const kids=[[0,1,0],[-4.6,-4.6,1],[-7.9,-4.8,1],[-6.2,-8,1],[4.6,-4.6,1],[7.9,-4.8,1],[6.2,-8,1]];kids.forEach(k=>desk(k[0],k[1]));desk(-3.6,1);desk(3.6,1);
// space
const space=new T.Group();S.add(space);space.position.set(-1200,0,0);
{const p=new T.Mesh(new T.SphereGeometry(60,48,32),new T.MeshLambertMaterial({color:0x3aa0e6,fog:false}));p.position.y=-62;space.add(p);const q=rng(6);for(let i=0;i<34;i++){const a=q()*6.28,e=.25+q()*1.25,s=3+q()*8,m=new T.Mesh(new T.SphereGeometry(1,24,16),new T.MeshLambertMaterial({color:i%4?0x6fc455:0xffffff,fog:false}));const d=new T.Vector3(Math.cos(a)*Math.cos(e),Math.sin(e),Math.sin(a)*Math.cos(e));m.position.copy(d).multiplyScalar(60).add(p.position);m.scale.set(s,s*.7,.5);m.lookAt(p.position);space.add(m)}
 const mo=new T.Mesh(new T.IcosahedronGeometry(7,4),new T.MeshLambertMaterial({color:0xe6e2d6,fog:false}));mo.position.set(17,34,-22);space.add(mo);for(const[x,y,s]of[[-2.6,2,1.7],[2,-1,2.2],[-1,-3.6,1.2],[3,3.4,1.1]]){const c=new T.Mesh(new T.SphereGeometry(s,16,12),new T.MeshLambertMaterial({color:0xc4bfae,fog:false}));c.position.set(17+x,34+y,-22+5.9);c.scale.z=.35;space.add(c)}}
const sat=new T.Group();space.add(sat);B(1.6,1.6,2,0xdfe5ee,0,0,0,sat,.2);for(const s of[-1,1])B(3.2,.12,1.5,0x2f62c9,s*2.6,0,0,sat,.04);
// trophy
const cup=new T.Group();S.add(cup);{const pr=[[0,0],[1.7,0],[1.7,.5],[1.1,.9],[.42,1.3],[.42,2.1],[1.3,2.7],[1.9,3.8],[2.1,5.4],[1.85,5.4],[1.6,4],[0,3]].map(p=>new T.Vector2(...p));const m=new T.Mesh(new T.LatheGeometry(pr,40),gold.clone());m.material.side=T.DoubleSide;m.castShadow=true;cup.add(m);for(const s of[-1,1]){const h=new T.Mesh(new T.TorusGeometry(1,.2,10,28),gold);h.position.set(s*2.3,4.1,0);h.castShadow=true;cup.add(h)}B(4.2,1,4.2,0x4a2a1a,0,-.5,0,cup,.12)}

let G,crowd=[],dogs=[],hero,pan,car,ram,alc,hat,phone,signs=[];const FULL='67'.repeat(9);
function cast(){
 hero=new Guy({shirt:0x14a89b,sleeve:0x14a89b,stripe:0xffffff,hood:1,phones:1,hair:'messy',hc:0x2b1b17,pants:0x27324f,shoe:0xf4f4f4,n:FULL,nc:'c'});
 pan=new Guy({shirt:0xff8fb0,apron:0xffffff,hair:'bun',hc:0x5a2b1a,hat:'chef',skin:0xd99a6c,pants:0x6b4a7a,n:'412',nc:'g',face:{lash:1}});pan.nb=6.5;
 car=new Guy({shirt:0x2f62c9,tie:0xf2c14b,bag:1,hair:'short',hc:0x1d1a1a,hat:'cap',hatc:0x2f62c9,skin:0xb87444,pants:0x1f2f5c,n:'358',nc:'y'});
 ram=new Guy({shirt:0xe9e2d0,poncho:0x9b2a35,hair:'bald',hc:0xe8e8e8,beard:0xe8e8e8,hat:'straw',pants:0x5b4636,n:'95',nc:'g',face:{brow:'#b9b9b9'}});
 alc=new Guy({shirt:0x26242e,sash:0xf2c14b,tie:0xffffff,hair:'bald',hc:0x4a3527,hat:'top',pants:0x26242e,n:'980',nc:'r',face:{stache:'#4a3527'}});alc.nb=6.75;
 hat=new T.Group();alc.hd.add(hat);alc.hd.children.filter(o=>o.geometry?.type==='CylinderGeometry').forEach(o=>hat.add(o));
 const sk=[0xf1c39b,0xd99a6c,0xb87444,0x8a5230,0xf6d2b0],sh=[0xe05a47,0xf2b632,0x7fb7e8,0x8a63c9,0x5fb35a,0xf4f1ea,0xf08a3c,0x4b5a73,0xd16a9a],hr=['short','long','curly','messy','bun','bald'],nn=['271','618','452','190','531','816','224','715','308','613','160','745','537','422','655','208'];
 for(let i=0;i<16;i++){const v=+nn[i];crowd.push(new Guy({skin:sk[i%5],shirt:sh[i%9],overall:i%5===2?0x3d5f94:0,pants:[0x2c3550,0x5b4636,0x3f5a4a,0x4a4458][i%4],hair:hr[i%6],hc:[0x2b1b17,0x6b3a1e,0xc98a3a,0x1d1a1a,0xa0472a][(i*3)%5],hat:i===3?'beanie':i===9?'straw':0,hatc:0xe8503f,n:nn[i],nc:v>600?'r':v>350?'y':'g',face:{lash:i%6===1||i%6===4?1:0,glasses:i%7===5?1:0}}))}
 for(const g of[hero,pan,car,ram,alc,...crowd])S.add(g.g);
 const dog=(c,c2,n)=>{const g=new T.Group(),h=new T.Group();B(1,1,1.9,c,0,1.25,0,g,.18);const L=[];for(const x of[-.32,.32])for(const z of[-.65,.65]){const p=new T.Group();p.position.set(x,.95,z);B(.34,.9,.36,c2,0,-.5,0,p,.1);g.add(p);L.push(p)}h.position.set(0,1.75,.95);g.add(h);B(1.05,.95,.95,c,0,.35,.15,h,.2);B(.55,.42,.5,c2,0,.14,.75,h,.14);B(.24,.18,.14,0x1c1720,0,.3,1.02,h,.06);for(const x of[-.27,.27])M(new T.SphereGeometry(.1,10,10),0x1c1720,x,.5,.63,h);for(const x of[-.52,.52]){const e=B(.24,.62,.4,c2,x,.5,.05,h,.1);e.rotation.z=x>0?.25:-.25}const t=B(.24,.24,.85,c2,0,1.75,-1.15,g,.1);t.rotation.x=.7;const u=new Num(n,'g');u.lay([1,1],()=>.95);u.c.visible=false;u.g.position.set(0,3.35,.5);g.add(u.g);S.add(g);return{g,h,t,n:u,L}};
 dogs=[dog(0xd9a05b,0xb87a3a,'31'),dog(0xf4efe6,0x4a3a34,'14'),dog(0x6b4a35,0x3b2a22,'22')];
 phone=new T.Group();B(.7,1.2,.12,0x1c1720,0,0,0,phone,.05);const sc=new T.Mesh(new T.PlaneGeometry(.58,1.02),new T.MeshBasicMaterial({color:0xbfe9ff}));sc.position.z=.07;phone.add(sc);S.add(phone);
 [[bak,['PANADERÍA'],5.6,1.3,'#fffaf0','#c2305a',190,0,1.15,8.82],[plaza,['PLAZA DEL PUEBLO'],4,.9,'#6b4a1e','#ffd76a',112,0,1.75,2.34],[busP,['BUS'],2.2,1.5,'#2f62c9','#ffffff',430,0,6.6,.12],[school,['TAREA: MOSTRAR','TUS HORAS'],11,4.6,'#235a45','#f4f1ea',124,0,9,-10.7]].forEach(([p,t,w,h,bg,fg,fs,x,y,z])=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),sign(t,w,h,bg,fg,fs));m.position.set(x,y,z);p.add(m)});
 for(const s of['6','7']){const m=new T.Mesh(digit(s),mat(0x9a5c00));m.scale.setScalar(1.5);m.position.set(s==='6'?-.55:.6,3.65,1.95);m.rotation.x=-.2;cup.add(m)}
}
// ---------- helpers ----------
let shake=0,K;const cam=(p,l,f=50)=>{C.position.set(...p);C.fov=f;C.lookAt(...l)};
const path=(k,A,B2)=>cam(v3(A[0],B2[0],k),v3(A[1],B2[1],k),mix(A[2]||50,B2[2]||50,k));
const say=(t,a='talk',b='calm')=>Math.sin(t*19)+Math.sin(t*31)>-.2?a:b;
function street(t,o={}){crowd.forEach((c,i)=>{if(o.skip&&o.skip(i))return;const s=i%2?1:-1,sp=1.5+(i%4)*.45,L=74;let z=((i*13.7+s*t*sp)%L+L)%L-62;const x=s*(2.6+((i*2.3)%4.6));if(z>(o.z??99))return;c.at(x,z,s>0?0:Math.PI).f(o.f||['calm','bored','happy','calm','smug','phone'][i%6]).walk(t*sp*1.9+i)})}
const sit=(c,y=-.55)=>{c.body.position.y=y;c.lL.rotation.x=c.lR.rotation.x=-1.5;c.num.g.position.y+=y;return c};
const bag=(x,y,z,r=0,s=1)=>{suit.visible=true;suit.position.set(x,y,z);suit.rotation.set(0,r,0);suit.scale.setScalar(s)};
const carry=(c,t,s=1)=>{c.aR.rotation.set(.1,0,-.12);const p=new T.Vector3(-1.9,0,.2).applyAxisAngle(new T.Vector3(0,1,0),c.g.rotation.y);bag(c.g.position.x+p.x*s,-.05+(s-1)*.1,c.g.position.z+p.z*s,c.g.rotation.y+Math.PI/2,s)};
// the hero's number: new digits enter at the bottom and push the rest up, so it always reads 6-7-6-7 from the top
function tower(n,o={}){const u=hero.num,fr=n-Math.floor(n),k=Math.ceil(n);u.g.visible=true;u.g.position.y=o.y??5.95;const s0=o.s||1.5,gr=o.g||1.1;let y=0;u.d.slice().reverse().forEach((m,i)=>{m.visible=false});
 for(let j=k-1;j>=0;j--){const m=u.d[u.d.length-1-j],new_=j===k-1&&fr>0,a=new_?fr:1,lev=(k-1-j)-(fr>0?1-fr:0),s=s0*Math.pow(gr,Math.max(0,lev))*(new_?back(a):1);m.visible=true;m.scale.setScalar(Math.max(.001,s));m.position.y=y;y+=s0*Math.pow(gr,Math.max(0,lev))*1.07*a}
 u.c.visible=false;return y+u.g.position.y}
const hits=()=>[K.a,K.b,K.c,K.d,K.e,K.f,K.g,K.h];
const count=t=>hits().reduce((n,a)=>n+eo(seg(t,a-.02,a+.16)),0);
function room0(t){mood('night');lamp[0].color.set(0xffd9a0);lamp[0].intensity=60;lamp[0].position.set(402,8,5);lamp[1].color.set(0xffb45e);lamp[1].intensity=35;lamp[1].position.set(405,4.6,-3);clk.hh.rotation.z=-7/12*6.283;clk.mh.rotation.z=0}
function klass(t,o={}){mood('day');sun.intensity*=.75;hero.at(800,1,0).idle(t);sit(hero);kids.slice(1).forEach((k,i)=>{const c=crowd[[0,2,6,1,4,12][i]].at(800+k[0],k[1],0).f(o.f||(i%2?'smug':'bored')).idle(t,i);sit(c);c.look(Math.atan2(-k[0],1-k[1]+3)*.8,.05)})}
let shots;
function build(){const m=K;shots=[
[0,m.alc,t=>{mood('day');const k=ez(seg(t,0,m.alc));street(t,{skip:i=>i<6});pan.at(-2.1,2.2+t*.9,.12).f('happy').walk(t*5);car.at(1.5,.6+t*.9,-.08).f('calm').walk(t*5+1.4);pan.arms([.3,.1],[2.4+Math.sin(t*11)*.25,.35]);crowd[2].at(4.8,-3.6+t*.9,-.1).f('happy').walk(t*4.6);crowd[0].at(-5.4,-3+t*.9,.1).f('smug').walk(t*4.8+2);path(k,[[-.2,5.9,13.6],[-.2,6.1,1.5],54],[[1,7.6,18.6],[0,6.4,-4],56])}],
[m.alc,m.todos,t=>{mood('day');const k=eo(seg(t,m.alc,m.alc+.5));alc.at(0,-26,0).f(t>m.alc+.5?'proud':'happy').idle(t);alc.arms([.1,.75],[.1,.75]);alc.pop=back(seg(t,m.alc+.25,m.alc+.6));shake=.12*(1-seg(t,m.alc+.3,m.alc+.7));street(t,{z:-32});path(k,[[1.6,4.4,-14.5],[0,5.2,-26],50],[[.5,4.8,-13],[0,6,-26],52])}],
[m.todos,m.mude,t=>{mood('day');const k=ez(seg(t,m.todos,m.mude));street(t);path(k,[[-5,15,13],[1,4,-14],56],[[2,20,3],[0,3,-30],56])}],
[m.mude,m.nada,t=>{mood('day');const l=t-m.mude;hero.at(0,-33+l*3,0).f('happy').walk(t*8);carry(hero,t);street(t+4,{z:-38});path(ez(seg(t,m.mude,m.nada)),[[2.2,5.4,-17],[0,4.4,-32],50],[[1,5,-17],[0,4.4,-30],46])}],
[m.nada,m.esc,t=>{mood('day');const u=ez(seg(t,m.nada+.2,m.nada+.6)),n=m.esc-1;hero.at(0,-26,0).f(t<n?'up':'worried').idle(t).look(0,-.42*u*(1-ez(seg(t,n,n+.25))));bag(-2,0,-25.8,Math.PI/2);[1,2,4,5,6,8].forEach((c,i)=>{const s=i%2?1:-1;const g=crowd[c].at(s*(3.8+Math.floor(i/2)*1.9),-30-Math.floor(i/2)*2.2,-s*.3).f(t>n?'shock':'bored').idle(t,i);g.look(-s*.35,.02);if(t>n)g.arms([.1,.1],[1.5,s*.2])});path(ez(seg(t,m.nada,m.esc)),[[.8,5.4,-14.5],[0,5.4,-26],50],[[.2,5.9,-16.8],[0,5.6,-26],48])}],
[m.esc,m.horas,t=>{klass(t);hero.f(t<m.esc+1.2?'worried':'sad').look(Math.sin(t*1.6)*.3,.12);hero.arms([.9,-.1],[.9,-.1]);path(ez(seg(t,m.esc,m.horas)),[[800+2.4,10,20],[800,4.4,-3],58],[[800.6,7.6,16],[800,4.6,-1],54])}],
[m.horas,m.sabia,t=>{klass(t);hero.f('worried').look(0,-.1);hero.arms([.9,-.1],[.9,-.1]);[[3,-2.7,2.4,.9],[8,2.8,2.4,-.95],[5,-1.9,-1.9,.35],[7,2,-1.9,-.4]].forEach(([n,x,z,r],i)=>{const c=crowd[n].at(800+x,z,r).f(say(t+i*3,'talk','smug')).idle(t,i);c.look(0,.12);c.arms([.1,.1],i%2?[.1,.1]:[1.9+Math.sin(t*9+i)*.12,-.1]);if(i%2)c.arms([1.9+Math.sin(t*8+i)*.12,-.1],[.1,.1])});path(ez(seg(t,m.horas,m.sabia)),[[800,6.4,14.6],[800,4.9,0],50],[[800.3,6,12.6],[800,5,0],50])}],
[m.sabia,m.perros,t=>{klass(t,{f:'smug'});hero.f(t<m.sabia+.9?'shifty':t<m.sabia+1.3?'shiftyL':'worried').look(t<m.sabia+.9?-.25:.2,0);hero.arms([.9,-.1],[.9,-.1]);path(ez(seg(t,m.sabia,m.perros)),[[800.8,5.2,9.4],[800,4.3,1],46],[[800.2,4.9,7.6],[800,4.3,1],44])}],
[m.perros,m.puerta,t=>{mood('gold');const l=t-m.perros;hero.at(-1.4,-27,.35).f(l<1?'happy':'sad').idle(t);hero.look(l*.18,.25);hero.arms([.1,.1],l<1?[1.9+Math.sin(t*12)*.3,.3]:[.1,.1]);hero.body.position.y=-.35;dogs.forEach((d,i)=>{d.g.visible=true;const x=-4.6+l*3.4+i*2.5;d.g.position.set(x,Math.abs(Math.sin(t*9+i))*.08,-23.4+i*.25);d.g.rotation.set(0,1.5,0);d.h.rotation.set(-.38,.1,0);d.t.rotation.x=1.1;d.L.forEach((p,j)=>p.rotation.x=Math.sin(t*13+i+(j%3?3.1:0))*.42);d.n.g.rotation.y=-1.4});street(t+3,{z:-34});cam([1.2,6.4,-12],[.2,3.5,-27],50)}],
[m.puerta,m.vas,t=>{mood('gold');const o=seg(t,m.toc+.42,m.toc+.62),kn=t>m.toc-.1&&t<m.toc+.42;door.rotation.y=-ez(o)*1.9;const w=seg(t,m.puerta,m.toc-.15),p=hp(0,0,mix(15,6.6,w));alc.at(p[0],p[2],-Math.PI/2).f('angry').idle(t);if(w<1)alc.walk(t*11);if(kn)alc.arms([.1,.1],[1.5+.35*Math.abs(Math.sin((t-m.toc)*14)),-.1]);const h=hp(0,0,4.3);hero.at(h[0],h[2],Math.PI/2).f('shock').idle(t);hero.g.visible=o>0;shake=kn?.05:0;path(ez(seg(t,m.puerta,m.toc)),[hp(11,6.2,15),hp(0,4.6,8),52],[hp(8.6,5.6,10.6),hp(0,4.7,5.6),50])}],
[m.vas,m.fuera,t=>{mood('gold');door.rotation.y=-1.9;const p=hp(0,0,9.6),h=hp(-1.7,0,4.9);alc.at(p[0],p[2],-Math.PI/2).f(say(t,'effort','angry')).idle(t);alc.arms([.2,.2],[2+Math.sin(t*10)*.2,-.1]);hero.at(h[0],h[2],Math.PI/2).f('worried').idle(t);path(ez(seg(t,m.vas,m.fuera)),[hp(1.9,4.4,3.1+1),hp(0,5.4,9.6),64],[hp(1.3,4,4.6),hp(0,5.7,9.6),66])}],
[m.fuera,m.maleta,t=>{mood('gold');door.rotation.y=-1.9;const k=back(seg(t,m.fuera,m.fuera+.3)),p=hp(-.3,0,8),h=hp(0,0,4.5);alc.at(p[0],p[2],-Math.PI/2+.25).f('angry').idle(t);alc.arms([mix(.2,1.6,k),.95],[.1,.2]);alc.look(0,.05);hero.at(h[0],h[2],Math.PI/2).f('sad').idle(t);hero.look(0,.2);shake=.12*(1-seg(t,m.fuera,m.fuera+.4));cam(hp(8.4,5.4,8.6),hp(0,4.7,6),50)}],
[m.maleta,m.bus,t=>{room0(t);blanket.visible=true;blanket.scale.y=.55;hero.at(403.6,3.4,-.7).f('sad').idle(t);hero.look(-.1,.3);hero.arms([1.1,-.1],[1.1,-.1]);bag(400.8,2.35+.55*0,2.4,.15,1.15);suit.position.y=1.25+.25*(1-eo(seg(t,m.maleta,m.maleta+.3)));path(ez(seg(t,m.maleta,m.bus)),[[405.4,8,14.5],[402,4.2,1],50],[[404.4,7,12.4],[402.2,4.2,1],48])}],
[m.bus,m.pana,t=>{mood('gold');busSt(t);hero.f('sad').look(0,.22);path(ez(seg(t,m.bus,m.pana)),[sp(-5,7.6,18.5),sp(-2,4.6,0),56],[sp(-3.2,6,14),sp(-1.6,4.4,0),54])}],
[m.pana,m.dijo,t=>{mood('gold');busSt(t);const w=seg(t,m.pana,m.pana+.9),d=ez(seg(t,m.pana+.9,m.pana+1.25)),p=d>0?sp(1.7,0,.1):sp(mix(10,1.7,w),0,mix(3,1.6,w));pan.at(p[0],p[2],mix(-Math.PI,-Math.PI/2,ez(seg(t,m.pana+.6,m.pana+1)))).f('happy').idle(t);if(w<1)pan.walk(t*10);if(d>0){sit(pan,-.55*d);pan.lL.rotation.x=pan.lR.rotation.x=-1.5*d}hero.f(t>m.pana+1.1?'up':'sad').look(t>m.pana+1.1?.45:0,t>m.pana+1.1?0:.2);path(ez(seg(t,m.pana,m.dijo)),[sp(-1.5,5.8,14),sp(.8,4.3,0),52],[sp(.6,5.6,12),sp(.6,4.6,0),50])}],
[m.dijo,m.entra,t=>{mood('gold');busSt(t);pan.at(...pz(),-Math.PI/2-.35).f(say(t,'happy','talk')).idle(t);sit(pan);pan.look(-.35,0);pan.arms([.5,.1],[1.3+Math.sin(t*7)*.3,.3]);hero.f(t>m.entra-.9?'shock':'up').look(.5,-.05);path(ez(seg(t,m.dijo,m.entra)),[sp(.2,5.6,9.4),sp(.4,4.6,0),50],[sp(.2,5.4,8.2),sp(.4,4.7,0),50])}],
[m.entra,m.subi,t=>{mood('gold');busSt(t);pan.at(...pz(),-Math.PI/2-.35).f('happy').idle(t);sit(pan);hero.f('happy').look(.3,.2);cam(sp(.2,5.4,8.2),sp(.4,4.7,0),50)}],
[m.subi,m.sobre,t=>{mood('gold');busSt(t);pan.at(...pz(),-Math.PI/2-.35).f('happy').idle(t);sit(pan);pan.look(-.4,.1);const k=back(seg(t,m.subi+.1,m.subi+.4));hero.f('happy').look(.1,.25);hero.arms([1.25,-.35],[mix(1.1,1.5,Math.sin(k*3.14)),-.35]);const q=sp(-1.3,3.25,2.1);phone.visible=true;phone.position.set(...q);phone.rotation.set(0,Math.PI/2,0);phone.rotateX(-.5);phone.scale.setScalar(1.15);path(ez(seg(t,m.subi,m.sobre)),[sp(-.4,6,9),sp(-.6,4.2,0),46],[sp(-.6,6,8),sp(-.8,4.4,0),46])}],
[m.sobre,m.para,t=>{mood('gold');const n=count(t),kk=eo(seg(n,0,8)),last=hits().filter(a=>t>=a).pop();hero.at(0,-26,0).f(n<=0?'up':n<2?'shock':n<5?'happy':'shock').idle(t);hero.look(0,-.35*seg(t,m.sobre,m.sobre+.3));if(n>1)hero.arms([mix(.2,2.5,seg(n,1,2)),.3],[mix(.2,2.5,seg(n,1,2)),.3]);hero.num.g.visible=false;if(n>0)tower(n,{g:1.06});shake=last?.16*(1-seg(t,last,last+.25)):0;pan.at(3.6,-28,-.3).f(n>1?'shock':'happy').idle(t);bag(-2.4,0,-26.5,Math.PI/2);if(n>4)[1,2,4,5,6,8,10,13].forEach((c,i)=>{const s=i%2?1:-1,z=-33-Math.floor(i/2)*3;crowd[c].at(s*(3.6+Math.floor(i/2)*1.2)+s*(1-seg(n,4,5))*6,z,-s*.2).f('shock').idle(t,i).look(0,-.4)});path(kk,[[.6,5.6,-14.5],[0,5.7,-26],48],[[-1.4,5.2,-1.5],[0,10.6,-26],60])}],
[m.para,m.nubes,t=>{mood('gold');const n=8+ez(seg(t,m.para,m.nubes))*7;hero.at(0,-26,0).f('shock').idle(t);hero.look(0,-.5);hero.arms([2.6,.35],[2.6,.35]);tower(n,{g:1.13});shake=.14;[1,2,4,5,6,8,10,13].forEach((c,i)=>{const s=i%2?1:-1,z=-33-Math.floor(i/2)*3;crowd[c].at(s*(3.6+Math.floor(i/2)*1.2),z,-s*.2).f('shock').look(0,-.4).arms([2.6,.2],[2.6,.2]);crowd[c].body.position.y=Math.abs(Math.sin(t*11+i))*.3});path(ez(seg(t,m.para,m.nubes)),[[-1.4,4.2,-1],[0,11,-26],62],[[3,2.6,7],[0,27,-26],70])}],
[m.nubes,m.esp,t=>{mood('day');const k=seg(t,m.nubes,m.esp),e=ez(k),top=tower(18,{g:1.13});hero.at(0,-26,0);const up=mix(-46,8,eo(k));hero.num.g.position.y=up;veil.forEach((c,i)=>{c.visible=true;const u=c.userData;const push=1+1.6*Math.max(0,1-Math.abs(top+up-6-62)/14)*(u.r<9?1:0);c.position.set(Math.cos(u.a+t*.05)*u.r*push,60+u.y,-26+Math.sin(u.a+t*.05)*u.r*push)});shake=.1;path(e,[[4,62,26],[0,62,-26],58],[[-6,86,34],[0,84,-26],62])}],
[m.esp,m.alto,t=>{mood('night');S.fog.far=2000;skyM.uniforms.a.value.set(0x05060f);skyM.uniforms.b.value.set(0x141338);const k=eo(seg(t,m.esp,m.esp+1.1));hero.at(-1200,-6,0);tower(18,{s:1.1,g:1.1,y:mix(-52,-2.5,k)});sat.position.set(-14+(t-m.esp)*3.4,13,6);sat.rotation.set(t*.7,t,.3);shake=.12*(1-k);path(ez(seg(t,m.esp,m.alto)),[[-1200+6,14,48],[-1200,14,-10],62],[[-1200-6,22,58],[-1200+1,21,-10],62])}],
[m.alto,m.somb,t=>{mood('day');const k=eo(seg(t,m.alto,m.alto+.7));hero.at(0,-26,0).f(t<m.alto+1.2?'shock':'happy').idle(t);hero.arms([2.5,.4],[2.5,.4]);tower(18,{g:1.13});party(t,-31);path(ez(seg(t,m.alto,m.somb)),[[-3,2.4,3],[0,20,-26],68],[[3.4,3,8],[0,22,-26],70]);shake=.2*(1-k)}],
[m.somb,m.prem,t=>{mood('day');alc.at(0,-26,0).f('shock').idle(t);alc.look(0,mix(0,-.45,ez(seg(t,m.somb,m.somb+.4))));alc.num.g.visible=false;const f=t-m.cae+.1;if(f>0){const b=Math.min(f,.62);hat.position.set(0,.6*b-4.6*b*b*.9+(f>.62?0:0),-3.2*b);hat.rotation.set(-b*5,0,b*1.4);if(f>.62)hat.visible=f<.62||true}alc.arms([.2,.5],[.2,.5]);[1,2,6,8].forEach((c,i)=>{const s=i%2?1:-1;crowd[c].at(s*(3.8+Math.floor(i/2)*2),-31-Math.floor(i/2)*2,0).f('shock').look(0,-.45)});cam([1.4-(t-m.somb)*.3,5.6,-13.2],[0,5.2,-26],50)}],
[m.prem,m.echar,t=>{mood('day');const l=t-m.prem,k=back(seg(l,.35,.8));hero.at(-3.2,-48,.25).f('happy').idle(t);hero.arms([2.6,.35],[2.6,.35]);hero.body.position.y=Math.abs(Math.sin(t*8))*.35;alc.at(4.4,-48.4,-.45).f('happy').idle(t);hat.visible=true;alc.arms([1.5,-.25-.3*Math.abs(Math.sin(t*10))],[1.5,-.25-.3*Math.abs(Math.sin(t*10))]);cup.visible=true;cup.position.set(.9,mix(12,1.55,seg(l,.05,.42)*seg(l,.05,.42)),-50.5);cup.scale.set(1.25*(1+.1*(1-k)*(l>.4?1:0)),1.25*(l>.42?k:1),1.25);shake=l>.4?.35*(1-seg(l,.4,.8)):0;party(t,-56);confetti(l-.45,[0,10,-46]);path(ez(seg(t,m.prem,m.echar)),[[1.4,5.4,-30],[.6,5.6,-49],60],[[-1,6.6,-32],[.6,5.8,-49],58])}],
[m.echar,m.tu,t=>{mood('gold');const l=t-m.echar,w=t>=m.lleva;const z=-36+l*2.1;hero.at(1.7,z+1.6,0).f('proud').walk(t*7);hero.arms([.3,.15],[.3,.15]);alc.at(-2,z-1.2,0).f(w?'effort':'worried').walk(t*7+1);if(w){alc.tor.rotation.z=.16;alc.tor.rotation.x=.14}bag(-2,.95,z+.6,0,1.4);alc.arms([1.05,-.35],[1.05,-.35]);street(t+4,{z:-44});if(w)path(eo(seg(t,m.lleva,m.lleva+.4)),[[.6,5.6,z+12.5],[.2,4.4,z],50],[[-1.6,5,z+10.6],[-1.2,4.2,z],50]);else cam([1.2,5.6,z+13.5],[0,4.7,z],52)}],
[m.tu,m.fin,t=>{mood('day');const p=back(seg(t,m.tu+.05,m.tu+.35));hero.at(0,-26,0).f(say(t,'happy','smug')).idle(t);hero.arms([.1,.2],[1.5*p,-.12]);tower(18,{g:1.13});street(t+4,{z:-32});path(ez(seg(t,m.tu,m.fin)),[[.5,5.4,-13.6],[0,5.4,-26],48],[[.2,5.3,-15],[0,5.4,-26],46])}],
[m.fin,99,()=>{S.visible=false}]]}
const pz=()=>{const p=sp(1.7,0,.1);return[p[0],p[2]]};
function busSt(t){const h=sp(-1.3,0,.1),b=sp(-4.9,0,1.6);hero.at(h[0],h[2],-Math.PI/2).idle(t);sit(hero);hero.arms([.5,0],[.5,0]);bag(b[0],0,b[2],-Math.PI/2)}
function party(t,z0){[0,1,2,3,5,6,8,9,10,12].forEach((n,i)=>{const s=i%2?1:-1,r=Math.floor(i/2);const c=crowd[n].at(s*(3.6+r*1.5),z0-(r%3)*2.4,-s*.15).f(i%3?'happy':'shock');const u=Math.abs(Math.sin(t*9+i));c.arms([2.5+u*.3,.2],[2.5+u*.3,.2]);c.body.position.y=Math.abs(Math.sin(t*7+i))*.4;c.look(0,-.25)})}
const veil=[];{const q=rng(13);for(let i=0;i<34;i++){const c=cloud(i+200,8);c.userData={a:i*2.4,r:i<12?4+q()*4:12+q()*34,y:(q()-.5)*7};c.scale.setScalar(5+q()*4);S.add(c);veil.push(c)}}
const conf=[];{const q=rng(2);for(let i=0;i<90;i++){const m=new T.Mesh(new T.PlaneGeometry(.3,.45),flagM[i%5]);m.userData=[q()-.5,q(),q()-.5,q()*6];S.add(m);conf.push(m)}}
function confetti(l,[x,y,z]){if(l<0)return;conf.forEach(m=>{const[a,b,c,d]=m.userData;m.visible=true;m.position.set(x+a*15,y+b*5+3*l-3*l*l*(.5+b*.4),z+c*9+3);m.rotation.set(d+l*6,d*2+l*5,d)})}

// ---------- 2D layer ----------
const out=document.querySelector('canvas');out.width=W;out.height=H;const g=out.getContext('2d');let caps,logo;
function word(s,x,y,px,fill,k=1,st=.17){g.save();g.translate(x,y);g.scale(k,k);g.font=`${px}px Lilita`;g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';g.lineWidth=px*st*1.6;g.strokeStyle='#15101c';g.fillStyle='#15101c';g.strokeText(s,0,px*.05);g.strokeText(s,0,0);g.fillStyle=fill;g.fillText(s,0,0);g.restore()}
const txt=(s,x,y,px,c)=>{g.font=`${px}px Lilita`;g.textAlign='center';g.textBaseline='middle';g.fillStyle=c;g.fillText(s,x,y)},rr=(x,y,w,h,r,c)=>{g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()};
function night2(){const q=g.createLinearGradient(0,0,0,H);q.addColorStop(0,'#0d1440');q.addColorStop(.6,'#33256e');q.addColorStop(1,'#5a3a9a');return q}
// the phone with the real steps: open the site, upload the TikTok file
function phoneUI(t){const a=back(seg(t,K.entra-.02,K.entra+.3)),z=1-ez(seg(t,K.subi-.16,K.subi));if(a<=0||z<=0)return;g.fillStyle=`rgba(10,8,24,${.45*cl(a)*z})`;g.fillRect(0,0,W,H);g.save();g.translate(W/2,mix(H+700,700,a)+(1-z)*1500);g.rotate(-.03*Math.sin(t*1.5));
 rr(-330,-560,660,1130,90,'#15101c');g.save();g.beginPath();g.roundRect(-300,-530,600,1070,66);g.clip();const q=g.createLinearGradient(0,-530,0,540);q.addColorStop(0,'#0d1440');q.addColorStop(1,'#5a3a9a');g.fillStyle=q;g.fillRect(-300,-530,600,1070);
 rr(-250,-480,500,64,32,'rgba(255,255,255,.16)');txt('myscrollwraped.zerosolutions.cl',0,-446,29,'#fff');const lw=520,lh=lw*logo.height/logo.width;g.filter='brightness(1.55)';g.drawImage(logo,-lw/2,-330,lw,lh);g.filter='none';
 const s=seg(t,K.sube-.05,K.sube+.2);g.strokeStyle=s>0?'#ffe04a':'rgba(255,255,255,.55)';g.lineWidth=6;g.setLineDash([22,16]);g.beginPath();g.roundRect(-240,-120,480,330,40);g.stroke();g.setLineDash([]);
 const dy=mix(-420,0,eo(seg(t,K.sube,K.sube+.45)));if(s>0){g.save();g.beginPath();g.rect(-300,-330,600,900);g.clip();rr(-75,-75+dy,150,190,18,'#fff');txt('JSON',0,20+dy,44,'#33256e');g.restore()}else txt('Tus datos',0,45,58,'rgba(255,255,255,.75)');
 const pr=seg(t,K.sube+.5,K.subi-.2);rr(-240,300,480,110,55,'#ffe04a');if(pr>0){g.save();g.beginPath();g.roundRect(-240,300,480,110,55);g.clip();g.fillStyle='#7be04a';g.fillRect(-240,300,480*pr,110);g.restore()}txt(pr>0?Math.round(pr*100)+'%':'Sube tu archivo',0,358,48,'#1a1440');g.restore();g.restore()}
function endcard(t){const l=t-K.fin,k=eo(cl(l/.8));g.fillStyle=night2();g.fillRect(0,0,W,H);const s=rng(9);g.fillStyle='#fff';for(let i=0;i<120;i++){g.globalAlpha=.25+.6*s();g.beginPath();g.arc(s()*W,s()*H,1+s()*2.6,0,7);g.fill()}g.globalAlpha=1;
 // 6 7 6 7 streaming upwards on both sides
 for(const sd of[0,1])for(let i=0;i<10;i++){const y=((i*250-t*170*(sd?-1:1))%2500+2500)%2500-200;word(i%2?'7':'6',sd?W-85:85,sd?H-y:y,210,'#39e6ff',k)}
 const lw=700,lh=lw*logo.height/logo.width,a=back(cl((l-.15)/.4));if(a>0){g.save();g.translate(W/2,760);g.scale(a,a);const h=g.createRadialGradient(0,0,20,0,0,420);h.addColorStop(0,'rgba(150,120,255,.6)');h.addColorStop(1,'rgba(150,120,255,0)');g.fillStyle=h;g.scale(1,.6);g.fillRect(-440,-440,880,880);g.scale(1,1/.6);g.filter='brightness(1.55) contrast(1.05)';g.drawImage(logo,-lw/2,-lh/2,lw,lh);g.restore()}
 const b=eo(cl((l-.6)/.35));if(b>0){g.globalAlpha=b;word('¿Cuántas horas',W/2,950,86,'#ffe04a');word('tienes tú?',W/2,1050,86,'#ffe04a');const u='myscrollwraped.zerosolutions.cl';g.font='43px Lilita';const uw=g.measureText(u).width+70;rr(W/2-uw/2,1150,uw,96,48,'#fff');txt(u,W/2,1201,43,'#1a1440');g.globalAlpha=1}}
function over(t){const m=K;
 for(const a of[...hits(),m.prem+.42]){const f=t-a;if(f>=0&&f<.1){g.fillStyle=`rgba(255,255,255,${.34*(1-f/.1)})`;g.fillRect(0,0,W,H)}}
 const d=Math.max(1-Math.abs(t-m.maleta)/.1,1-Math.abs(t-m.esp)/.12);if(d>0){g.fillStyle=t>m.esp-1?`rgba(255,255,255,${cl(d)})`:`rgba(8,6,20,${cl(d)})`;g.fillRect(0,0,W,H)}
 phoneUI(t);
 const big=t>=m.alto+.25&&t<m.somb;if(big){const k=back(seg(t,m.alto+.25,m.alto+.55));word('676.767.676.767.676.767',W/2,1500,88,'#39e6ff',k);word('HORAS',W/2,1610,110,'#ffe04a',k)}
 let c,i=-1;caps.forEach((w,j)=>{if(w[1]<=t+.02){c=w;i=j}});if(c&&t<m.fin){const e=Math.min(caps[i+1]?.[1]??99,c[1]+.95);if(t<e){const dg=/^[67]$/.test(c[0]),k=.72+.28*back(cl((t-c[1]+.02)/.12));word(c[0],W/2,dg?1500:t>=m.entra&&t<m.subi?1420:1330,dg?230:c[2]?138:122,dg?'#39e6ff':c[2]?'#ffe04a':'#ffffff',k)}}}
window.draw=t=>{
 S.visible=true;S.fog.far=330;for(const c of[hero,pan,car,ram,alc,...crowd]){c.reset();c.pop=0;c.num.g.position.y=c.nb||5.95;const L=c.num.d.length;if(c!==hero)c.num.lay(c.num.d.map(()=>1),()=>1.2);c.num.c.visible=false}
 hero.num.g.visible=false;hat.visible=true;hat.position.set(0,0,0);hat.rotation.set(0,0,0);door.rotation.y=0;
 for(const o of[phone,blanket,suit,cup,...conf,...veil,...dogs.map(d=>d.g)])o.visible=false;blanket.scale.set(1,1,1);cup.scale.set(1,1,1);loaves.forEach(m=>{m.position.copy(m.userData)});shake=0;
 const s=shots.find(s=>t>=s[0]&&t<s[1]);s[2](t);
 const X=C.position.x;town.visible=Math.abs(X)<200&&!(t>=K.nubes&&t<K.esp);hill.visible=false;room.visible=X>200&&X<600;school.visible=X>600;space.visible=X<-600;skyC.visible=!night;sky.position.copy(C.position);stars.position.copy(C.position);
 if(S.visible){if(shake){const q=rng(Math.round(t*30));C.position.x+=(q()-.5)*shake*2;C.position.y+=(q()-.5)*shake*2;C.rotation.z+=(q()-.5)*shake*.06}
  C.updateProjectionMatrix();C.updateMatrixWorld();
  for(const c of[hero,pan,car,ram,alc,...crowd])if(c.g.visible){const p=c.g.position;if(c!==hero)c.num.g.position.y+=Math.sin(t*2+p.x)*.07;if(c.pop)c.num.g.scale.setScalar(1+.35*c.pop);else c.num.g.scale.setScalar(1);c.num.g.rotation.y=Math.atan2(C.position.x-p.x,C.position.z-p.z)*.9-c.g.rotation.y+Math.sin(t*1.3+p.x)*.06;if(Math.abs(c.g.rotation.y)>1.2&&Math.abs(X-p.x)>4)c.num.g.rotation.y=Math.atan2(C.position.x-p.x,C.position.z-p.z)-c.g.rotation.y}
  const d=new T.Vector3();C.getWorldDirection(d);const wide=t>=K.todos&&t<K.mude||t>=K.para&&t<K.somb,far=wide?70:24,c=C.position.clone().addScaledVector(d,wide?50:15);if(X>200)c.set(X>600?800:400,4,0);
  const o=night?[-14,26,16]:[-22,34,20];sun.target.position.copy(c);sun.position.set(c.x+o[0]*2,c.y+o[1]*2,c.z+o[2]*2);if(X>200)sun.position.set((X>600?800:400)+15,30,40);const k=sun.shadow.camera;k.left=k.bottom=-far;k.right=k.top=far;k.near=1;k.far=220;k.updateProjectionMatrix();
  R.render(S,C);g.drawImage(R.domElement,0,0)}
 else endcard(t);
 over(t)};
(async()=>{const f=new FontFace('Lilita','url(lilita.woff2)');await f.load();document.fonts.add(f);await loadDigits();caps=await(await fetch('caps.json')).json();K=await(await fetch('marks.json')).json();END=K.end+2.2;window.END=END;logo=new Image();logo.src='logo.webp';await logo.decode();cast();build();window.ready=1})().catch(e=>{window.err=e.stack});
