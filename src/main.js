import * as THREE from 'three';
import { sound } from './audio.js';

const $ = (id) => document.getElementById(id);
const host = $('scene-host');
const pixelCanvas = $('pixel-fx');
const pixelCtx = pixelCanvas.getContext('2d');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x233039);
scene.fog = new THREE.FogExp2(0x101a20, 0.008);
const camera = new THREE.OrthographicCamera(-24,24,15,-15,.1,180);
const cameraTarget = new THREE.Vector3(0,0,0);
camera.position.set(32,34,38); camera.lookAt(cameraTarget);
const renderer = new THREE.WebGLRenderer({antialias:false,alpha:false,powerPreference:'low-power'});
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled = false;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
host.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xbdd7df,0x40362a,2.05));
const sun = new THREE.DirectionalLight(0xffd9a4,2.1); sun.position.set(-22,35,18); scene.add(sun);
const rim = new THREE.DirectionalLight(0x50cce2,1.15); rim.position.set(20,18,-25); scene.add(rim);

const mat=(color,roughness=.82,metalness=.08)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
const mats={ground:mat(0x85836a),sand:mat(0xb5a078),dark:mat(0x25343a,.65,.45),steel:mat(0x586b70,.46,.65),steel2:mat(0x34464c,.58,.5),olive:mat(0x687456,.9,.12),enemy:mat(0x9b3e31,.58,.3),enemyDark:mat(0x4c2825,.65,.4),gold:mat(0xd99a38,.4,.55),cyan:new THREE.MeshStandardMaterial({color:0x4edce9,emissive:0x1b9eaf,emissiveIntensity:1.5,roughness:.3}),red:new THREE.MeshStandardMaterial({color:0xff554d,emissive:0xb51e1e,emissiveIntensity:1.3}),green:new THREE.MeshStandardMaterial({color:0x7bdb9b,emissive:0x1c693a,emissiveIntensity:.6})};
const ground=new THREE.Mesh(new THREE.PlaneGeometry(58,48),mats.ground);ground.rotation.x=-Math.PI/2;ground.position.y=-.18;scene.add(ground);
const grid=new THREE.GridHelper(52,26,0x9caa8a,0x8d967c);grid.position.y=-.12;grid.material.transparent=true;grid.material.opacity=.075;scene.add(grid);
const arena=new THREE.Group();scene.add(arena);
function box(parent,w,h,d,material,x=0,y=0,z=0){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);m.position.set(x,y,z);parent.add(m);return m}
function cylinder(parent,r1,r2,h,material,x=0,y=0,z=0,seg=8){const m=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,seg),material);m.position.set(x,y,z);parent.add(m);return m}
function sphere(parent,r,material,x=0,y=0,z=0,seg=8){const m=new THREE.Mesh(new THREE.SphereGeometry(r,seg,6),material);m.position.set(x,y,z);parent.add(m);return m}
function makeRock(x,z,s=1){const m=new THREE.Mesh(new THREE.DodecahedronGeometry(s,0),mats.sand);m.position.set(x,s*.35,z);m.scale.set(1,.55,.8);arena.add(m)}
for(let i=0;i<28;i++){const a=(i/28)*Math.PI*2;const x=Math.cos(a)*23.5,z=Math.sin(a)*18.5;makeRock(x,z,.6+Math.random()*1.4)}
// Main access road and reinforced pads.
const road=new THREE.Mesh(new THREE.PlaneGeometry(6,42),mat(0x9b8b6b));road.rotation.x=-Math.PI/2;road.position.set(0,-.08,0);scene.add(road);
const road2=new THREE.Mesh(new THREE.PlaneGeometry(52,5),mat(0x95866a));road2.rotation.x=-Math.PI/2;road2.position.set(0,-.075,0);scene.add(road2);
const pad=new THREE.Mesh(new THREE.CylinderGeometry(5.6,5.6,.35,12),mats.dark);pad.position.set(0,.02,0);scene.add(pad);
const core=new THREE.Group();scene.add(core);
cylinder(core,3.4,3.8,.9,mats.steel2,0,.55,0,8);
box(core,3.7,2.4,3.7,mats.steel,0,2,0);
box(core,2.6,.6,2.6,mats.dark,0,3.45,0);
const coreLight=cylinder(core,.72,1.1,1.25,mats.cyan,0,4.2,0,8);const coreRing=new THREE.Mesh(new THREE.TorusGeometry(1.45,.055,6,24),mats.cyan);coreRing.rotation.x=Math.PI/2;coreRing.position.y=3.78;core.add(coreRing);core.userData={light:coreLight,ring:coreRing};
for(let i=0;i<4;i++){const a=i*Math.PI/2;box(core,.35,1.6,.35,mats.gold,Math.cos(a)*2.4,1.35,Math.sin(a)*2.4)}
// Perimeter fortifications, sandbags and checkpoint.
for(let i=0;i<9;i++){const z=-17+i*4.2;box(arena,2.4,.8,.7,mats.olive,-19,.38,z);box(arena,2.4,.22,.72,mats.sand,-19,.88,z)}
function makeBunker(x,z){const g=new THREE.Group();arena.add(g);box(g,4,2.1,3.4,mats.steel2,0,1,0);const roof=box(g,4.5,.35,3.8,mats.dark,0,2.15,0);roof.rotation.y=.1;box(g,1.4,.8,1.1,mats.olive,0,2.65,-.3);for(let i=-1;i<=1;i++)box(g,.22,.55,.18,mats.gold,i*.55,1.2,1.73);g.position.set(x,0,z);return g}
makeBunker(-16,-13);makeBunker(16,13);
function makeCheckpoint(){const g=new THREE.Group();arena.add(g);for(const x of [-4,4]){box(g,.45,4,.45,mats.steel,x,2,0);sphere(g,.35,mats.red,x,4.2,0)}box(g,8,.5,.6,mats.steel2,0,3.8,0);box(g,3,.25,.8,mats.gold,0,4.2,0);g.position.set(-.5,0,-17);return g}
makeCheckpoint();
function makeVehicle(x,z,scale=1){const g=new THREE.Group();arena.add(g);box(g,2.9,.7,4.2,mats.olive,0,.9,0);box(g,2.1,.8,2.3,mats.steel2,0,1.5,-.2);const turret=cylinder(g,.85,.95,.35,mats.dark,0,2,0,8);const barrel=box(g,.22,.24,2.4,mats.steel,0,2.15,-1.35);g.position.set(x,0,z);g.scale.setScalar(scale);return g}
makeVehicle(-14,14,1.15);makeVehicle(14,-13,.8);
// Scene dressing uses native Three.js meshes only. Flat PNG cut-outs were removed
// because their camera-facing planes looked like floating cardboard in this 3D scene.
// Battlefield dressing: deterministic, lightweight terrain details.
let terrainSeed=731;
function terrainRand(){terrainSeed=(terrainSeed*16807)%2147483647;return (terrainSeed-1)/2147483646}
const terrainDetails=new THREE.Group();scene.add(terrainDetails);
const dirtPatch=mat(0x625d49), grassMat=mat(0x78835a), gravelMat=mat(0x8c8069);
const patchGeo=new THREE.CircleGeometry(1,9);
const pebbleGeo=new THREE.DodecahedronGeometry(1,0);
for(let i=0;i<65;i++){
 const x=(terrainRand()-.5)*49,z=(terrainRand()-.5)*39;
 if(Math.abs(x)<4||Math.abs(z)<3||Math.hypot(x,z)<7)continue;
 const patch=new THREE.Mesh(patchGeo,dirtPatch);patch.rotation.x=-Math.PI/2;patch.rotation.z=terrainRand()*6.28;patch.position.set(x,-.16,z);patch.scale.set(1+terrainRand()*1.8,.5+terrainRand()*1.2,1);terrainDetails.add(patch);
 for(let j=0;j<3;j++){const stone=new THREE.Mesh(pebbleGeo,gravelMat);const k=.12+terrainRand()*.25;stone.position.set(x+(terrainRand()-.5)*2,-.02,z+(terrainRand()-.5)*2);stone.scale.set(k,k*.6,k*.8);terrainDetails.add(stone)}
}
const grassGeo=new THREE.ConeGeometry(.12,.65,3);
for(let i=0;i<45;i++){const x=(terrainRand()-.5)*48,z=(terrainRand()-.5)*37;if(Math.abs(x)<4||Math.abs(z)<3||Math.hypot(x,z)<8)continue;
 for(let j=0;j<4;j++){const blade=new THREE.Mesh(grassGeo,grassMat);blade.position.set(x+(terrainRand()-.5)*.6,.13,z+(terrainRand()-.5)*.6);blade.rotation.z=(terrainRand()-.5)*.5;terrainDetails.add(blade)}
}
// Road markings and small runway beacons.
const markGeo=new THREE.BoxGeometry(.13,.018,1.15);
for(let z=-19;z<=19;z+=2.6){if(Math.abs(z)<6)continue;const m=new THREE.Mesh(markGeo,mats.sand);m.position.set(0,-.055,z);terrainDetails.add(m)}
const beaconGeo=new THREE.CylinderGeometry(.12,.2,.28,6);
for(const x of [-3.3,3.3])for(let z=-18;z<=18;z+=4.5){if(Math.abs(z)<5)continue;const base=new THREE.Mesh(beaconGeo,mats.steel2);base.position.set(x,.05,z);terrainDetails.add(base);const lamp=new THREE.Mesh(new THREE.SphereGeometry(.1,6,4),mats.cyan);lamp.position.set(x,.23,z);terrainDetails.add(lamp)}
// Industrial world pass: modular command-core armor, power infrastructure and
// perimeter service props. Static meshes only; no additional lights or shadows.
const industrial=new THREE.Group();scene.add(industrial);
const hazard=mat(0xd6a344,.75,.2), panel=mat(0x485c60,.72,.35);
const shadowMat=new THREE.MeshBasicMaterial({color:0x182026,transparent:true,opacity:.26,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
const shadowGeo=new THREE.CircleGeometry(1,16);
function contact(parent,x,z,sx,sz,y=-.065){
 const m=new THREE.Mesh(shadowGeo,shadowMat);m.rotation.x=-Math.PI/2;m.position.set(x,y,z);m.scale.set(sx,sz,1);parent.add(m);
}
// Four armored faces with recessed vents and warning stripes.
for(let i=0;i<4;i++){
 const face=new THREE.Group();core.add(face);face.rotation.y=i*Math.PI/2;
 box(face,2.8,1.45,.14,mats.dark,0,2,1.89);
 box(face,2.55,.12,.2,hazard,0,2.76,1.94);
 for(let j=0;j<5;j++)box(face,2.15,.09,.2,panel,0,1.48+j*.23,2);
 for(const x of [-1.55,1.55])box(face,.22,1.9,.28,mats.steel2,x,1.95,1.92);
 for(let j=0;j<4;j++){const stripe=box(face,.18,.08,.24,mats.dark,-.9+j*.55,2.78,2.04);stripe.rotation.z=-.45}
}
contact(industrial,0,0,5.9,5.9,-.12);
function generator(x,z,angle){
 const g=new THREE.Group();industrial.add(g);g.position.set(x,0,z);g.rotation.y=angle;
 contact(g,0,0,2.15,1.65);
 box(g,3.3,.25,2.4,mats.dark,0,.05,0);
 box(g,2.8,1.35,1.9,panel,0,.85,0);
 box(g,2.95,.16,2.05,mats.steel2,0,1.58,0);
 for(let j=0;j<6;j++)box(g,.12,.7,.1,mats.dark,-1+j*.4,.9,1);
 for(const xx of [-1.1,1.1])box(g,.18,.15,2.1,hazard,xx,1.68,0);
 cylinder(g,.34,.42,.7,mats.steel,0,1.95,0,8);
 cylinder(g,.27,.27,.12,mats.cyan,0,2.33,0,8);
}
generator(-21,-7,Math.PI/2);generator(21,7,Math.PI/2);
function cargo(x,z,angle){
 const g=new THREE.Group();industrial.add(g);g.position.set(x,0,z);g.rotation.y=angle;
 contact(g,0,0,1.8,1.3);
 box(g,2.7,1.45,1.8,mats.olive,0,.75,0);
 for(const xx of [-1.15,1.15]){box(g,.2,1.55,1.9,mats.steel2,xx,.78,0)}
 for(let j=0;j<4;j++)box(g,.1,1.1,.08,panel,-.75+j*.5,.75,.93);
 box(g,.65,.12,.1,hazard,0,1.1,.97);
}
cargo(-20,12,.2);cargo(20,-12,-.2);
// Industrial utility poles along the outer edge, away from build areas.
for(const x of [-23,23])for(const z of [-15,15]){
 const g=new THREE.Group();industrial.add(g);g.position.set(x,0,z);
 contact(g,0,0,.8,.8);
 cylinder(g,.42,.65,.35,mats.dark,0,.15,0,8);
 cylinder(g,.12,.2,3.8,mats.steel,0,1.95,0,8);
 box(g,1.5,.18,.3,mats.steel2,0,3.65,0);
 box(g,.8,.12,.35,mats.cyan,0,3.52,0);
}

// Tactical objects.
const structures=[];const enemies=[];const bullets=[];const particles=[];const units=[];
const raycaster=new THREE.Raycaster();const pointer=new THREE.Vector2();
const groundPlane=new THREE.Plane(new THREE.Vector3(0,1,0),0);
let buildType='autocannon',phase='title',wave=0,scrap=280,energy=100,kills=0,coreHp=1000,paused=false,speed=1,selected=null,selectedUnits=[],ability=null,spawnTimer=0,prepTimer=0,waveTotal=0,waveSpawned=0,toastTimer=0,shake=0,lastTime=performance.now(),elapsed=0,enemyId=1;
const prices={autocannon:50,mortar:115,tesla:105,wall:15};
const descriptions={autocannon:'ยิงต่อเนื่อง / ต้านภาคพื้นและอากาศ',mortar:'ยิงระเบิดวงกว้าง',tesla:'ช็อตไฟฟ้าหลายเป้าหมาย',wall:'กำแพงเสริมเกราะ'};
function makeTurret(type,x,z){
 const g=new THREE.Group();scene.add(g);cylinder(g,1.15,1.3,.55,mats.dark,0,.28,0,8);cylinder(g,.78,.9,.5,type==='tesla'?mats.cyan:mats.steel,0,.78,0,8);
 const head=new THREE.Group();g.add(head);box(head,.9,.5,1.15,type==='tesla'?mats.steel2:mats.olive,0,1.2,0);
 if(type==='tesla'){cylinder(head,.12,.12,2,mats.cyan,0,2.15,0,6);for(let i=0;i<3;i++)sphere(head,.18,mats.cyan,Math.cos(i*2.1)*.65,1.55,Math.sin(i*2.1)*.65)}
 else {const barrel=box(head,.18,.18,2.2,mats.steel,0,1.25,-1.25);if(type==='mortar'){cylinder(head,.38,.5,.5,mats.dark,0,1.35,-.2,8)}head.userData.barrel=barrel;}
 g.position.set(x,0,z);g.userData={type,head,cooldown:Math.random()*.4,hp:100,range:type==='mortar'?13:type==='tesla'?10:11,recoil:0};return g;
}
function makeWall(x,z){const g=new THREE.Group();scene.add(g);box(g,2.4,1.25,1.15,mats.steel2,0,.62,0);box(g,2.3,.16,1.2,mats.gold,0,1.3,0);g.position.set(x,0,z);g.userData={type:'wall',hp:300};return g}
function makeSoldier(x,z){const g=new THREE.Group();scene.add(g);cylinder(g,.25,.3,.35,mats.dark,0,.2,0,7);sphere(g,.27,mats.olive,0,.8,0);box(g,.55,.65,.35,mats.olive,0,.65,0);const rifle=box(g,.12,.12,.95,mats.steel,0,.76,-.55);const legs=[];for(const sx of [-.16,.16])legs.push(box(g,.13,.42,.14,mats.dark,sx,.23,0));const arms=[];for(const sx of [-.34,.34])arms.push(box(g,.12,.38,.13,mats.olive,sx,.72,-.12));g.position.set(x,0,z);g.userData={hp:100,target:new THREE.Vector3(x,0,z),cooldown:Math.random(),selected:false,legs,arms,rifle,fireTime:0,phase:Math.random()*6.28,moving:false};return g}
for(let i=0;i<3;i++)units.push(makeSoldier(-3+i*1.5,4));
function makeEnemy(kind='infantry'){
 const g=new THREE.Group();scene.add(g);
 if(kind==='tank'||kind==='heavy'){box(g,1.9,.7,2.6,mats.enemy,0,.65,0);box(g,1.25,.6,1.5,mats.enemyDark,0,1.15,-.1);box(g,.18,.18,1.8,mats.steel,0,1.2,-1.2);for(const side of [-1,1])box(g,.25,.48,2.9,mats.dark,side*.95,.45,0)}
 else {sphere(g,.28,mats.enemy,0,.75,0);box(g,.55,.65,.4,mats.enemyDark,0,.52,0);box(g,.13,.13,.95,mats.steel,0,.65,-.5);for(const side of [-1,1])box(g,.13,.42,.15,mats.dark,side*.16,.2,0)}
 const limbs=[];if(kind!=='tank'&&kind!=='heavy'){for(const sx of [-.16,.16])limbs.push(box(g,.13,.38,.14,mats.enemyDark,sx,.2,0));}const start=new THREE.Vector3(22,0,(Math.random()-.5)*5);g.position.copy(start);g.userData={kind,limbs,phase:Math.random()*6.28,hp:kind==='heavy'?320:kind==='tank'?150:55,maxHp:kind==='heavy'?320:kind==='tank'?150:55,speed:kind==='heavy'?1.35:kind==='tank'?2.05:2.8,attack:kind==='heavy'?95:kind==='tank'?40:22,id:enemyId++,hit:0};enemies.push(g);return g;
}
function spawnParticle(position,color=0xffa64a,count=12,texture='spark_07.png'){
 const key=texture.includes('smoke')?'smoke':texture.includes('muzzle')?'muzzle':'spark';const tex=kenneyTex[key];
 for(let i=0;i<count;i++){const smoke=key==='smoke';const material=new THREE.SpriteMaterial({map:tex||null,color,transparent:true,opacity:smoke?.42:.92,depthWrite:false,blending:smoke?THREE.NormalBlending:THREE.AdditiveBlending,rotation:Math.random()*Math.PI*2});const sprite=new THREE.Sprite(material);sprite.position.copy(position);sprite.position.y+=.35;const s=(smoke?.45:.12)+Math.random()*(smoke?.55:.22);sprite.scale.set(s,s,1);scene.add(sprite);particles.push({sprite,v:new THREE.Vector3((Math.random()-.5)*(smoke?1.5:5),Math.random()*(smoke?1.5:4),(Math.random()-.5)*(smoke?1.5:5)),life:(smoke?.65:.28)+Math.random()*(smoke?.7:.35),max:smoke?1.35:.63,spin:(Math.random()-.5)*2,smoke})}
}
const textureLoader=new THREE.TextureLoader();
const kenneyTex={};
for(const [key,file] of Object.entries({smoke:'smoke_03.png',spark:'spark_07.png',muzzle:'muzzle_01.png'})){textureLoader.load('https://cdn.jsdelivr.net/gh/Calinou/kenney-particle-pack@ab7086639ee73be31abd87feb21bf1402d4e8144/addons/kenney_particle_pack/'+file,t=>{kenneyTex[key]=t;},undefined,()=>{});}
let pixelFx=null,pixelFxGame={pixelEffects:[]};
import('./pixel-vfx.js').then(m=>{pixelFx=m}).catch(()=>{});
function pixelBurst(worldPos,type='smallExplosion'){
 if(!pixelFx)return;const p=worldPos.clone().project(camera);const sx=(p.x*.5+.5)*innerWidth,sy=(-p.y*.5+.5)*innerHeight;
 try{pixelFx.spawnPixelFx(pixelFxGame,type,sx,sy)}catch{}
}
function flashAt(pos,color=0xff9944,fx='smallExplosion'){spawnParticle(pos,color,9,'smoke_03.png');spawnParticle(pos,color,18,'spark_07.png');pixelBurst(pos,fx);shake=Math.min(1,shake+.18)}
function showToast(message){const el=$('toast');el.textContent=message;el.classList.add('show');toastTimer=1.6}
function updateHud(){
 $('wave').textContent=String(wave).padStart(2,'0');$('hp').textContent=Math.max(0,Math.round(coreHp));$('hp-fill').style.width=Math.max(0,coreHp/10)+'%';$('scrap').textContent=Math.floor(scrap);$('kills').textContent=kills;$('energy').textContent=Math.floor(energy);$('energy-fill').style.width=energy+'%';$('enemy-count').textContent='HOSTILES '+String(enemies.length).padStart(2,'0');$('phase').textContent=phase==='build'?'DEPLOY PHASE':phase==='wave'?'ENGAGEMENT':'STANDBY';$('wave-fill').style.width=waveTotal?Math.min(100,waveSpawned/waveTotal*100)+'%':'0%';
}
function beginWave(){if(phase==='wave')return;wave++;phase='wave';waveTotal=7+wave*3;waveSpawned=0;spawnTimer=.3;$('mission-status').textContent='ตรวจพบกองกำลังศัตรู — เตรียมรับการปะทะ';showToast('WAVE '+wave+' — HOSTILES INBOUND');updateHud()}
function endWave(){phase='build';prepTimer=9;scrap+=55+wave*8;energy=Math.min(100,energy+18);coreHp=Math.min(1000,coreHp+30);$('mission-status').textContent='พื้นที่ปลอดภัยชั่วคราว • มีเวลา 9 วินาทีในการเสริมแนวป้องกัน';showToast('เคลียร์เวฟแล้ว + SCRAP');updateHud()}
function spawnWaveEnemy(){const kind=wave%5===0&&waveSpawned===waveTotal-1?'heavy':(wave%3===0&&Math.random()>.55?'tank':'infantry');makeEnemy(kind);waveSpawned++}
function makeProjectile(from,to,kind='bullet',target=null){const color=kind==='tesla'?0x65e8ff:kind==='mortar'?0xffa347:0xffe0a0;const mesh=new THREE.Group();const tip=new THREE.Mesh(new THREE.SphereGeometry(kind==='mortar'?.22:.095,7,5),new THREE.MeshBasicMaterial({color}));mesh.add(tip);const trail=new THREE.Mesh(new THREE.CylinderGeometry(.025,.075,kind==='mortar'?.65:1.15,6),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.7,depthWrite:false}));trail.rotation.x=Math.PI/2;trail.position.z=.48;mesh.add(trail);mesh.position.copy(from);scene.add(mesh);bullets.push({mesh,from:from.clone(),to:to.clone(),target,kind,life:.35,speed:kind==='mortar'?22:55})}
function damageEnemy(enemy,damage){if(!enemy.parent)return;pixelBurst(enemy.position.clone().add(new THREE.Vector3(0,.7,0)),'bulletImpact');spawnParticle(enemy.position.clone().add(new THREE.Vector3(0,.7,0)),0xffc47c,4,'spark_07.png');enemy.userData.hp-=damage;enemy.userData.hit=.12;if(enemy.userData.hp<=0){const p=enemy.position.clone();scene.remove(enemy);const i=enemies.indexOf(enemy);if(i>=0)enemies.splice(i,1);kills++;scrap+=enemy.userData.kind==='heavy'?24:enemy.userData.kind==='tank'?13:7;energy=Math.min(100,energy+1.4);flashAt(p,0xff8c42);sound.playExplosion(enemy.userData.kind==='heavy'?'large':'small');updateHud()}}
function placeStructure(type,x,z){const cost=prices[type];if(scrap<cost){showToast('SCRAP ไม่เพียงพอ');return}if(Math.hypot(x,z)<4.2){showToast('พื้นที่ศูนย์บัญชาการถูกสงวนไว้');return}if(structures.some(s=>s.position.distanceTo(new THREE.Vector3(x,0,z))<2.2)){showToast('ตำแหน่งนี้ถูกใช้งานแล้ว');return}const g=type==='wall'?makeWall(x,z):makeTurret(type,x,z);structures.push(g);scrap-=cost;selected=g;$('selection-name').textContent=type.toUpperCase();$('selection-desc').textContent=descriptions[type]||'แนวป้องกัน Sector 07';updateHud();showToast('ติดตั้ง '+type.toUpperCase()+' สำเร็จ')}
function fireTurrets(dt){for(const s of structures){const d=s.userData;if(d.type==='wall')continue;d.cooldown-=dt;d.recoil=Math.max(0,(d.recoil||0)-dt);if(d.head.userData.barrel)d.head.userData.barrel.position.z=-1.25+d.recoil*2.8;if(d.cooldown>0)continue;let target=null,best=Infinity;for(const e of enemies){const dist=s.position.distanceTo(e.position);if(dist<d.range&&dist<best){best=dist;target=e}}if(!target)continue;d.cooldown=d.type==='mortar'?1.5:d.type==='tesla'?0.85:0.32;const from=s.position.clone().add(new THREE.Vector3(0,1.8,0));const to=target.position.clone().add(new THREE.Vector3(0,.75,0));d.head.lookAt(/*barrel is -Z but lookAt aims +Z, so aim at the mirror point*/2*s.position.x-to.x,d.head.position.y,2*s.position.z-to.z);makeProjectile(from,to,d.type,target);d.recoil=.12;const muzzle=from.clone().add(new THREE.Vector3(0,.05,-1.2).applyQuaternion(d.head.quaternion));spawnParticle(muzzle,d.type==='tesla'?0x65e8ff:0xffd18a,d.type==='mortar'?4:2,'muzzle_01.png');sound.playShot(d.type==='mortar'?'shell':d.type==='tesla'?'arc':'bullet')}}
function updateBullets(dt){for(let i=bullets.length-1;i>=0;i--){const b=bullets[i];if(b.target&&!b.target.parent){scene.remove(b.mesh);bullets.splice(i,1);continue}b.life-=dt;const dest=b.target?b.target.position.clone().add(new THREE.Vector3(0,.7,0)):b.to;const dir=dest.clone().sub(b.mesh.position);const dist=dir.length();if(dist<.5||b.life<=0){if(b.target&&b.target.parent){damageEnemy(b.target,b.kind==='mortar'?100:b.kind==='tesla'?34:17);if(b.kind==='mortar')flashAt(dest,0xffb25c)}scene.remove(b.mesh);bullets.splice(i,1);continue}b.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,-1),dir.clone().normalize());b.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,-1),dir.clone().normalize());b.mesh.position.add(dir.normalize().multiplyScalar(Math.min(dist,b.speed*dt)));if(b.kind==='mortar')b.mesh.position.y+=Math.sin((.35-b.life)*8)*.08}}
function updateEnemies(dt){for(let i=enemies.length-1;i>=0;i--){const e=enemies[i];const dir=new THREE.Vector3(-e.position.x,0,-e.position.z).normalize();e.position.addScaledVector(dir,e.userData.speed*dt);e.userData.phase+=dt*e.userData.speed*5;e.rotation.y=Math.atan2(-dir.x,-dir.z);e.position.y=Math.abs(Math.sin(e.userData.phase))*((e.userData.kind==='tank'||e.userData.kind==='heavy')?.015:.045);for(let k=0;k<e.userData.limbs.length;k++)e.userData.limbs[k].rotation.x=Math.sin(e.userData.phase+k*Math.PI)*.55;if(e.userData.hit>0){e.userData.hit-=dt;e.scale.setScalar(1.08)}else e.scale.setScalar(1);if(e.position.length()<4.6){coreHp-=e.userData.attack;flashAt(new THREE.Vector3(0,1,0),0xff4d42,'groundSlam');scene.remove(e);enemies.splice(i,1);updateHud();if(coreHp<=0){gameOver();return}}}}
function updateUnits(dt){for(const u of units){const d=u.userData;const diff=d.target.clone().sub(u.position);d.moving=diff.length()>.25;if(d.moving){u.position.addScaledVector(diff.normalize(),dt*3.5);d.phase+=dt*8;u.rotation.y=Math.atan2(-diff.x,-diff.z)}else d.phase+=dt*1.4;for(let k=0;k<d.legs.length;k++)d.legs[k].rotation.x=d.moving?Math.sin(d.phase+k*Math.PI)*.65:Math.sin(d.phase+k*Math.PI)*.035;for(let k=0;k<d.arms.length;k++)d.arms[k].rotation.x=d.moving?Math.sin(d.phase+k*Math.PI+Math.PI)*.28:0;let target=null,bd=9;for(const e of enemies){const dist=u.position.distanceTo(e.position);if(dist<bd){bd=dist;target=e}}d.fireTime=Math.max(0,(d.fireTime||0)-dt);if(d.rifle)d.rifle.position.z=-.55+d.fireTime*.8;d.cooldown-=dt;if(target&&d.cooldown<=0){d.cooldown=.75;const aim=target.position.clone().sub(u.position);u.rotation.y=Math.atan2(-aim.x,-aim.z);d.fireTime=.16;const muzzle=new THREE.Vector3(0,.8,-1.05).applyQuaternion(u.quaternion).add(u.position);spawnParticle(muzzle,0xffcf80,3,'muzzle_01.png');makeProjectile(muzzle,target.position.clone().add(new THREE.Vector3(0,.7,0)),'bullet',target)}if(d.selected){u.position.y=.12+Math.sin(elapsed*5)*.08}else u.position.y=0}}
function updateParticles(dt){for(let i=particles.length-1;i>=0;i--){const p=particles[i];p.life-=dt;p.sprite.position.addScaledVector(p.v,dt);p.v.y-=dt*(p.smoke?-.3:5);p.sprite.material.opacity=Math.max(0,p.life/p.max)*(p.smoke?.5:1);p.sprite.material.rotation+=p.spin*dt;p.sprite.scale.multiplyScalar(1+dt*(p.smoke?.75:1.2));if(p.life<=0){scene.remove(p.sprite);p.sprite.material.dispose();particles.splice(i,1)}}}
function gameOver(){phase='over';$('gameover').classList.remove('hidden');$('final-stats').textContent='ป้องกันได้ '+wave+' เวฟ • กำจัดศัตรู '+kills+' ตัว';}
function resetGame(){for(const o of [...structures,...enemies,...bullets.map(b=>b.mesh),...units,...particles.map(p=>p.sprite)])scene.remove(o);structures.length=0;enemies.length=0;bullets.length=0;particles.length=0;units.length=0;for(let i=0;i<3;i++)units.push(makeSoldier(-3+i*1.5,4));wave=0;scrap=280;energy=100;kills=0;coreHp=1000;phase='build';prepTimer=10;paused=false;selected=null;selectedUnits=[];ability=null;$('mission-status').textContent='วางป้อมปืนและกำแพง ก่อนเริ่มการปะทะ';$('gameover').classList.add('hidden');$('start-screen').classList.add('hidden');updateHud()}
function issueAirstrike(emp=false){const cost=emp?28:35;if(energy<cost){showToast('ENERGY ไม่เพียงพอ');return}energy-=cost;if(emp){for(const e of [...enemies]){if(e.position.length()<13)damageEnemy(e,160)}flashAt(new THREE.Vector3(0,1,0),0x55dff5,'zapHit');showToast('EMP PULSE ACTIVATED')}else{for(let i=0;i<6;i++){const x=(Math.random()-.5)*16,z=(Math.random()-.5)*16;const p=new THREE.Vector3(x,1,z);for(const e of [...enemies])if(e.position.distanceTo(p)<4.5)damageEnemy(e,130);flashAt(p,0xffa54b,i===0?'bigExplosion':'smallExplosion')}showToast('AIRSTRIKE INBOUND')}updateHud()}
function getGroundPoint(ev){const rect=renderer.domElement.getBoundingClientRect();pointer.x=((ev.clientX-rect.left)/rect.width)*2-1;pointer.y=-((ev.clientY-rect.top)/rect.height)*2+1;raycaster.setFromCamera(pointer,camera);const point=new THREE.Vector3();raycaster.ray.intersectPlane(groundPlane,point);return point}
let pointerDown=null,dragging=false,lastPointer=null;
renderer.domElement.addEventListener('pointerdown',e=>{pointerDown={x:e.clientX,y:e.clientY,id:e.pointerId};lastPointer={x:e.clientX,y:e.clientY};dragging=false;renderer.domElement.setPointerCapture(e.pointerId)});
renderer.domElement.addEventListener('pointermove',e=>{if(!pointerDown)return;const dx=e.clientX-lastPointer.x,dy=e.clientY-lastPointer.y;if(Math.hypot(e.clientX-pointerDown.x,e.clientY-pointerDown.y)>7)dragging=true;if(dragging){cameraTarget.x-=dx*.035*camera.zoom;cameraTarget.z-=dy*.035*camera.zoom;camera.position.x-=dx*.035*camera.zoom;camera.position.z-=dy*.035*camera.zoom;camera.lookAt(cameraTarget)}lastPointer={x:e.clientX,y:e.clientY}});
renderer.domElement.addEventListener('pointerup',e=>{if(!pointerDown)return;if(!dragging){const p=getGroundPoint(e);if(ability){issueAirstrike(ability==='emp');ability=null}else if(selectedUnits.length){for(const u of selectedUnits){u.userData.target.set(p.x,0,p.z);u.userData.selected=false}selectedUnits=[];showToast('MOVE ORDER RECEIVED')}else if(buildType){placeStructure(buildType,Math.round(p.x*2)/2,Math.round(p.z*2)/2)}else{const hit=raycaster.intersectObjects([...structures,...units],true)[0];if(hit){let root=hit.object;while(root.parent&&root.parent!==scene)root=root.parent;if(units.includes(root)){root.userData.selected=!root.userData.selected;selectedUnits=root.userData.selected?[root]:[];showToast('SQUAD SELECTED')}else if(structures.includes(root)){selected=root;$('selection-name').textContent=root.userData.type.toUpperCase();$('selection-desc').textContent=descriptions[root.userData.type]||'Fortification'}}}}pointerDown=null;dragging=false});
renderer.domElement.addEventListener('wheel',e=>{e.preventDefault();zoomCamera(e.deltaY>0?1.08:.92)},{passive:false});
function zoomCamera(f){camera.zoom=Math.max(.68,Math.min(1.7,camera.zoom*f));camera.updateProjectionMatrix()}
function resetCamera(){cameraTarget.set(0,0,0);camera.position.set(32,34,38);camera.lookAt(cameraTarget);camera.zoom=1;camera.updateProjectionMatrix()}
document.querySelectorAll('[data-build]').forEach(btn=>btn.addEventListener('click',()=>{buildType=btn.dataset.build;ability=null;document.querySelectorAll('[data-build]').forEach(b=>b.classList.toggle('active',b===btn));showToast('เลือก '+buildType.toUpperCase()+' — แตะพื้นที่ว่างเพื่อวาง')}));
$('start').addEventListener('click',()=>{sound.unlock();$('start-screen').classList.add('hidden');phase='build';prepTimer=10;$('mission-status').textContent='วางป้อมปืนและกำแพง • ศัตรูจะบุกใน 10 วินาที';showToast('เตรียมแนวป้องกัน — 10 วินาที');updateHud()});
$('restart').addEventListener('click',()=>{sound.unlock();resetGame()});
$('send-wave').addEventListener('click',()=>beginWave());
$('pause').addEventListener('click',()=>{paused=!paused;$('pause').textContent=paused?'▶':'Ⅱ';showToast(paused?'PAUSED':'RESUMED')});
$('speed').addEventListener('click',()=>{speed=speed===1?2:speed===2?3:1;$('speed').textContent=speed+'×'});
$('sound').addEventListener('click',()=>{const muted=sound.toggleMute();$('sound').style.color=muted?'#ff6d63':'#c5d5d5'});
$('recruit').addEventListener('click',()=>{if(scrap<80){showToast('SCRAP ไม่เพียงพอ');return}scrap-=80;units.push(makeSoldier(-4+Math.random()*8,5+Math.random()*2));updateHud();showToast('SQUAD REINFORCEMENTS DEPLOYED')});
$('airstrike').addEventListener('click',()=>{ability='airstrike';showToast('เลือกพื้นที่โจมตี AIRSTRIKE')});
$('emp').addEventListener('click',()=>{ability='emp';showToast('เลือกพื้นที่ปล่อย EMP')});
$('zoom-in').addEventListener('click',()=>zoomCamera(.88));$('zoom-out').addEventListener('click',()=>zoomCamera(1.12));$('reset-camera').addEventListener('click',resetCamera);
$('clear-selection').addEventListener('click',()=>{selected=null;selectedUnits=[];buildType=null;showToast('ยกเลิกการเลือก')});
function resize(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h);pixelCanvas.width=Math.floor(w*(devicePixelRatio||1));pixelCanvas.height=Math.floor(h*(devicePixelRatio||1));pixelCanvas.style.width=w+'px';pixelCanvas.style.height=h+'px';pixelCtx.setTransform(devicePixelRatio||1,0,0,devicePixelRatio||1,0,0);const aspect=w/h;const span=37;camera.left=-span*aspect/1.65;camera.right=span*aspect/1.65;camera.top=span/1.65;camera.bottom=-span/1.65;camera.updateProjectionMatrix()}
addEventListener('resize',resize);resize();
function animate(now){requestAnimationFrame(animate);const raw=Math.min(.05,(now-lastTime)/1000);lastTime=now;const dt=paused?0:raw*speed;elapsed+=raw;if(phase==='build'&&prepTimer>0&&!paused){prepTimer-=dt;if(prepTimer<=0)beginWave()}if(phase==='wave'&&!paused){spawnTimer-=dt;if(spawnTimer<=0&&waveSpawned<waveTotal){spawnWaveEnemy();spawnTimer=Math.max(.42,1.3-wave*.025)}if(waveSpawned>=waveTotal&&enemies.length===0)endWave();energy=Math.min(100,energy+dt*.7)}if(dt>0){fireTurrets(dt);updateBullets(dt);updateEnemies(dt);updateUnits(dt);updateParticles(dt);core.userData.ring.rotation.z+=dt*.8;core.userData.light.material.emissiveIntensity=1.1+Math.sin(elapsed*3)*.45;core.userData.light.scale.setScalar(1+Math.sin(elapsed*2.5)*.045)}if(toastTimer>0){toastTimer-=raw;if(toastTimer<=0)$('toast').classList.remove('show')}if(shake>0)shake=Math.max(0,shake-raw*1.8);for(const o of scene.children)if(o.userData.billboard)o.lookAt(camera.position);renderer.render(scene,camera);if(pixelFx){pixelFx.updatePixelFx(pixelFxGame,raw);pixelCtx.clearRect(0,0,innerWidth,innerHeight);pixelFx.renderPixelFx(pixelCtx,pixelFxGame)}}
updateHud();requestAnimationFrame(animate);
