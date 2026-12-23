import * as THREE from 'three';
import { createNixieVfx } from './nixie-vfx.js';
import { createWorldNavigation } from './world-navigation.js';

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a, b) => a + Math.random() * (b - a);
const dist2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const state = {
  started:false, paused:false, dead:false, time:0, day:1, dayTime:0.24,
  hp:100, hunger:100, thirst:100, inventory:{wood:0,stone:0,scrap:0,crystal:0,berries:3,water:2,bandage:1},
  kills:0, enemies:[], nodes:[], buildings:[], particles:[], selectedNode:null, buildMode:null,
  joystick:{x:0,y:0,active:false}, keys:{}, target:null, attackCd:0, gatherCd:0, enemyTimer:0,
  weather:'CLEAR', weatherTimer:0, questDone:false, shelter:false, campfire:false, spear:false, saveTimer:0, uiTimer:0,
};
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x718b79);
scene.fog = new THREE.FogExp2(0x718b79, 0.0042);
const camera = new THREE.OrthographicCamera(-22,22,22,-22,0.1,300);
camera.position.set(27,34,27);
const renderer = new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,1.35));
renderer.setSize(window.innerWidth,window.innerHeight);
renderer.shadowMap.enabled = false;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
$('world').appendChild(renderer.domElement);
const fxCanvas=$('fx-layer'), fxCtx=fxCanvas.getContext('2d');
let pixelFx=null, fxReady=false, nixieVfx=null;
import('../src/pixel-vfx.js').then(m=>{pixelFx=m;fxReady=true;}).catch(()=>{fxReady=false;});
createNixieVfx(scene,camera).then(api=>{nixieVfx=api;}).catch(error=>console.warn('NixieFX unavailable; PixelFX fallback remains active.',error));
const ambient = new THREE.HemisphereLight(0xd8eddb,0x26382f,1.85); scene.add(ambient);
const sun = new THREE.DirectionalLight(0xffd9a1,2.8); sun.position.set(-35,55,25); scene.add(sun);
const moon = new THREE.DirectionalLight(0x9cb8e8,0.0); moon.position.set(25,35,-25); scene.add(moon);
const mat=(color,roughness=0.9,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
const materials={ground:new THREE.MeshStandardMaterial({color:0xffffff,roughness:1,vertexColors:true}),grass:mat(0x76945d),darkGrass:mat(0x4d6847),bark:mat(0x574334),leaf:mat(0x315d3b),leaf2:mat(0x477547),rock:mat(0x737b70),metal:mat(0x6c8580,.45,.72),glow: new THREE.MeshBasicMaterial({color:0x8de8d2}),crystal:mat(0x49b9b2,.25,.45),sand:mat(0x98845d)};
const groundGeo=new THREE.PlaneGeometry(190,190,90,90);groundGeo.rotateX(-Math.PI/2);
const pos=groundGeo.attributes.position;
const terrainColors=[];const terrainColor=new THREE.Color();for(let i=0;i<pos.count;i++){const x=pos.getX(i),z=pos.getZ(i);const wave=Math.sin(x*.12)*.12+Math.cos(z*.11)*.13+Math.sin((x+z)*.07)*.1;pos.setY(i,wave);const patch=Math.sin(x*.19+Math.cos(z*.13))*0.5+Math.cos(z*.22-x*.08)*0.32;terrainColor.set(patch>.38?0x9a9a65:patch<-.48?0x4e7155:0x718a59);terrainColors.push(terrainColor.r,terrainColor.g,terrainColor.b);}groundGeo.setAttribute('color',new THREE.Float32BufferAttribute(terrainColors,3));
groundGeo.computeVertexNormals();
const ground=new THREE.Mesh(groundGeo,materials.ground);ground.position.y=-.18;scene.add(ground);
// Procedural hand-painted ground texture: soil grain, moss and worn patches.
const groundCanvas=document.createElement('canvas');groundCanvas.width=groundCanvas.height=512;
const gctx=groundCanvas.getContext('2d');gctx.fillStyle='#7b8b58';gctx.fillRect(0,0,512,512);
let noiseSeed=93271;const noise=()=>{noiseSeed=(noiseSeed*1664525+1013904223)>>>0;return noiseSeed/4294967296;};
for(let i=0;i<14500;i++){const x=noise()*512,y=noise()*512,r=.4+noise()*2.6;gctx.globalAlpha=.035+noise()*.13;gctx.fillStyle=noise()>.48?'#d4bd83':'#263d2d';gctx.beginPath();gctx.ellipse(x,y,r*1.8,r,noise()*3.14,0,Math.PI*2);gctx.fill();}
for(let i=0;i<30;i++){const x=noise()*512,y=noise()*512,r=8+noise()*28;const gr=gctx.createRadialGradient(x,y,1,x,y,r);gr.addColorStop(0,'rgba(47,57,37,.18)');gr.addColorStop(1,'rgba(47,57,37,0)');gctx.fillStyle=gr;gctx.beginPath();gctx.arc(x,y,r,0,Math.PI*2);gctx.fill();}
gctx.globalAlpha=1;const groundTexture=new THREE.CanvasTexture(groundCanvas);groundTexture.colorSpace=THREE.SRGBColorSpace;groundTexture.wrapS=groundTexture.wrapT=THREE.RepeatWrapping;groundTexture.repeat.set(7,7);groundTexture.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),4);materials.ground.map=groundTexture;materials.ground.needsUpdate=true;
const floorGrid=new THREE.GridHelper(190,38,0x8da57a,0x718b63);floorGrid.position.y=-.12;floorGrid.material.transparent=true;floorGrid.material.opacity=.025;scene.add(floorGrid);
const sunDisk=new THREE.Mesh(new THREE.CircleGeometry(5,32),new THREE.MeshBasicMaterial({color:0xf6d99a,transparent:true,opacity:.5}));sunDisk.position.set(-55,48,-45);sunDisk.lookAt(0,0,0);scene.add(sunDisk);
const worldDecor=new THREE.Group();scene.add(worldDecor);
const player=new THREE.Group();scene.add(player);player.position.set(0,0,0);
const bodyMat=mat(0x425c51,.72),clothMat=mat(0x9aa67b,.85),skinMat=mat(0xc79d77),packMat=mat(0x3d4941),bootMat=mat(0x252b28);
function mesh(geo,material,parent,x=0,y=0,z=0){const o=new THREE.Mesh(geo,material);o.position.set(x,y,z);parent.add(o);return o;}
const torso=mesh(new THREE.CapsuleGeometry(.43,.62,4,7),bodyMat,player,0,1.25,0);
const chest=mesh(new THREE.BoxGeometry(.58,.55,.4),clothMat,player,0,1.35,0);
const head=mesh(new THREE.SphereGeometry(.29,10,8),skinMat,player,0,1.92,0);
const hair=mesh(new THREE.SphereGeometry(.3,9,7,0,Math.PI*2,0,Math.PI*.55),mat(0x332d25),player,0,2.02,0);
const pack=mesh(new THREE.BoxGeometry(.48,.62,.28),packMat,player,0,1.35,-.34);
const armL=mesh(new THREE.CapsuleGeometry(.13,.45,3,6),skinMat,player,-.42,1.34,0);
const armR=mesh(new THREE.CapsuleGeometry(.13,.45,3,6),skinMat,player,.42,1.34,0);
const legL=mesh(new THREE.CapsuleGeometry(.16,.48,3,6),bootMat,player,-.19,.48,0);
const legR=mesh(new THREE.CapsuleGeometry(.16,.48,3,6),bootMat,player,.19,.48,0);
const tool=mesh(new THREE.BoxGeometry(.09,.68,.1),mat(0x8d9b91,.4,.7),player,.57,1.08,.1);tool.rotation.z=-.28;
const playerRing=mesh(new THREE.TorusGeometry(.7,.035,5,24),new THREE.MeshBasicMaterial({color:0xb6e477,transparent:true,opacity:.65}),player,0,.04,0);playerRing.rotation.x=Math.PI/2;
let survivalAssets=null, enemyAISystem=null, audioDirector=null, visualPipeline=null, navigation=null;
let playerAvatar=null, playerAvatarMixer=null, playerActions={}, playerAnimName='';
import('./ambient-audio.js').then(m=>{audioDirector=m.createAmbientAudio();}).catch(error=>console.warn('Audio module unavailable.',error));
navigation=createWorldNavigation({min:-92,max:92,cell:2.5});
function worldObstacles(){const list=[];for(const n of state.nodes)if(n.active)list.push({x:n.x,z:n.z,r:n.type==='wood'?1.05:n.type==='stone'?.82:.58});for(const b of state.buildings)list.push({x:b.x,z:b.z,r:b.type==='shelter'?1.65:b.type==='campfire'?1.05:1.35});return list;}
import('./enemy-ai.js').then(m=>m.createEnemyAISystem()).then(api=>{enemyAISystem=api;api.setNavigation(navigation,worldObstacles);for(const enemy of state.enemies)enemyAISystem.attach(enemy);console.info('[Survival AI]',api.engine);}).catch(error=>console.warn('Enemy AI fallback active.',error));
import('./asset-library.js').then(m=>m.createSurvivalAssetPack()).then(pack=>{
  survivalAssets=pack;
  const dressing=pack.populateWorld(worldDecor);
  const avatar=pack.create('soldier',{height:2.08});
  if(avatar){
    playerAvatar=avatar.object;
    player.add(playerAvatar);
    [torso,chest,head,hair,pack,armL,armR,legL,legR].forEach(part=>part.visible=false);
    const clips=avatar.animations||[];
    if(clips.length){
      playerAvatarMixer=new THREE.AnimationMixer(playerAvatar);
      for(const clip of clips)playerActions[clip.name.toLowerCase()]=playerAvatarMixer.clipAction(clip);
      const idle=playerActions.idle||playerActions.walk||Object.values(playerActions)[0];
      if(idle){idle.play();playerAnimName=idle===playerActions.idle?'idle':'walk';}
    }
  }
  for(const enemy of state.enemies)attachZombieModel(enemy);
  console.info('[Survival assets] loaded:',survivalAssets.keys.length,'/ placed:',dressing.count,'/ fallback models:',survivalAssets.failures.length);
}).catch(error=>console.warn('CC0 model pack unavailable; procedural models remain active.',error));
import('./visual-pipeline.js').then(m=>m.createCinematicPipeline(renderer,scene,camera,THREE)).then(api=>{visualPipeline=api;console.info('[Survival visuals]',api.name);}).catch(()=>{visualPipeline=null;});
const cameraTarget=new THREE.Vector3();
const cameraPan={x:0,z:0};
const raycaster=new THREE.Raycaster(), pointer=new THREE.Vector2();
const clock=new THREE.Clock();
const resourceMeshes=[];
function makeTree(x,z,scale=1){const g=new THREE.Group();g.position.set(x,0,z);g.scale.setScalar(scale);
const trunk=mesh(new THREE.CylinderGeometry(.14,.32,2.25,7),materials.bark,g,0,1.02,0);trunk.rotation.z=rand(-.1,.1);
for(let i=0;i<4;i++){const branch=mesh(new THREE.CylinderGeometry(.055,.11,.92,5),materials.bark,g,Math.cos(i*Math.PI/2)*.34,1.38,Math.sin(i*Math.PI/2)*.34);branch.rotation.z=Math.cos(i*Math.PI/2)*-.8;branch.rotation.x=Math.sin(i*Math.PI/2)*.8;}
const crown=mat([0x315d3b,0x3b6841,0x496f43,0x526f3d][Math.floor(rand(0,4))]);
for(const [x0,y,z0,s] of [[0,2.35,0,1.05],[-.52,2.15,.12,.72],[.48,2.18,-.12,.78],[.05,2.95,.02,.82],[-.28,2.65,-.42,.58],[.38,2.58,.4,.6]]){const leaf=mesh(new THREE.IcosahedronGeometry(s,1),crown,g,x0,y,z0);leaf.rotation.set(rand(0,1),rand(0,3),rand(0,1));}
worldDecor.add(g);return g;}
function makeRock(x,z,scale=1){const g=new THREE.Group();g.position.set(x,0,z);g.scale.setScalar(scale);const r=mesh(new THREE.DodecahedronGeometry(.8,0),materials.rock,g,0,.45,0);r.rotation.set(rand(0,1),rand(0,2),rand(0,1));worldDecor.add(g);return g;}
function makeCrystal(x,z,scale=1){const g=new THREE.Group();g.position.set(x,0,z);g.scale.setScalar(scale);mesh(new THREE.OctahedronGeometry(.52,0),materials.crystal,g,0,.65,0);const aura=mesh(new THREE.SphereGeometry(.7,8,8),new THREE.MeshBasicMaterial({color:0x4cd6cb,transparent:true,opacity:.11}),g,0,.65,0);worldDecor.add(g);return g;}
function makeScrap(x,z,scale=1){const g=new THREE.Group();g.position.set(x,0,z);g.scale.setScalar(scale);const box=mesh(new THREE.BoxGeometry(.9,.35,.65),materials.metal,g,0,.25,0);box.rotation.y=rand(0,6);mesh(new THREE.CylinderGeometry(.12,.12,.1,8),materials.bark,g,.25,.5,.12);worldDecor.add(g);return g;}
function addNode(type,x,z,scale=1){let object;if(type==='wood')object=makeTree(x,z,scale);if(type==='stone')object=makeRock(x,z,scale);if(type==='crystal')object=makeCrystal(x,z,scale);if(type==='scrap')object=makeScrap(x,z,scale);const node={type,x,z,object,hp:1,active:true};object.userData.node=node;state.nodes.push(node);resourceMeshes.push(...object.children);return node;}
function seedWorld(){let seed=43821;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};for(let i=0;i<155;i++){const x=(rnd()-.5)*170,z=(rnd()-.5)*170;if(Math.hypot(x,z)<11)continue;const r=rnd();addNode(r<.56?'wood':r<.82?'stone':r<.93?'scrap':'crystal',x,z,.7+rnd()*.75);}for(let i=0;i<48;i++){const x=(rnd()-.5)*175,z=(rnd()-.5)*175;if(Math.hypot(x,z)<10)continue;const bush=mesh(new THREE.SphereGeometry(.45+rnd()*.5,7,5),materials.darkGrass,worldDecor,x,.25,z);bush.scale.y=.55;}const grassMat=mat(0x9aab62),flowerMats=[mat(0xe9c46a),mat(0xd98b78),mat(0xc8b9e8)];for(let i=0;i<105;i++){const x=(rnd()-.5)*176,z=(rnd()-.5)*176;if(Math.hypot(x,z)<8)continue;const clump=new THREE.Group();clump.position.set(x,0,z);for(let k=0;k<3;k++){const blade=mesh(new THREE.ConeGeometry(.09,.55,4),grassMat,clump,(rnd()-.5)*.42,.25,(rnd()-.5)*.42);blade.rotation.z=(rnd()-.5)*.65;}worldDecor.add(clump);}for(let i=0;i<32;i++){const x=(rnd()-.5)*170,z=(rnd()-.5)*170;if(Math.hypot(x,z)<9)continue;const flower=new THREE.Group();flower.position.set(x,0,z);mesh(new THREE.CylinderGeometry(.025,.035,.34,4),grassMat,flower,0,.17,0);mesh(new THREE.SphereGeometry(.13,7,5),flowerMats[Math.floor(rnd()*flowerMats.length)],flower,0,.36,0);worldDecor.add(flower);}for(let i=0;i<8;i++){const x=(rnd()-.5)*150,z=(rnd()-.5)*150;if(Math.hypot(x,z)<18)continue;const ruin=new THREE.Group();ruin.position.set(x,0,z);mesh(new THREE.BoxGeometry(3.5,1.4,.55),materials.rock,ruin,0,.7,0);mesh(new THREE.BoxGeometry(.5,2.5,.55),materials.rock,ruin,-1.5,1.1,0);ruin.rotation.y=rnd()*Math.PI;worldDecor.add(ruin);}}
seedWorld();
// BIOME PASS — dense understory, landmarks and readable exploration silhouettes.
function addWorldAtmosphere(){
 const rng=(()=>{let s=77231;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};})();
 const bladeGeo=new THREE.ConeGeometry(.075,.48,4);bladeGeo.translate(0,.24,0);
 const grass=new THREE.InstancedMesh(bladeGeo,mat(0x8b9d55),1450),dummy=new THREE.Object3D();
 for(let i=0;i<1450;i++){let x=(rng()-.5)*178,z=(rng()-.5)*178;if(Math.hypot(x,z)<7){x=14+rng()*5;z=12+rng()*5;}dummy.position.set(x,0,z);dummy.rotation.set((rng()-.5)*.2,rng()*Math.PI*2,(rng()-.5)*.4);const s=.45+rng()*.95;dummy.scale.set(s,s,s);dummy.updateMatrix();grass.setMatrixAt(i,dummy.matrix);}
 grass.instanceMatrix.needsUpdate=true;worldDecor.add(grass);
 const shrubs=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.48,1),mat(0x35583b),210);
 for(let i=0;i<210;i++){dummy.position.set((rng()-.5)*174,.28,(rng()-.5)*174);dummy.rotation.set(rng(),rng()*6,rng());const s=.5+rng()*.95;dummy.scale.set(s,.55*s,s);dummy.updateMatrix();shrubs.setMatrixAt(i,dummy.matrix);}
 shrubs.instanceMatrix.needsUpdate=true;worldDecor.add(shrubs);
 const waterMat=new THREE.MeshPhysicalMaterial({color:0x397f7e,roughness:.19,metalness:.18,transparent:true,opacity:.82,clearcoat:1,clearcoatRoughness:.08}),bankMat=mat(0x655d43);
 for(const [x,z,rx,rz] of [[-31,23,5.8,3.8],[42,-34,4.2,2.7],[-55,-42,3.4,2.5]]){const bank=mesh(new THREE.CircleGeometry(1,32),bankMat,worldDecor,x,-.02,z);bank.rotation.x=-Math.PI/2;bank.scale.set(rx*1.18,rz*1.18,1);const pond=mesh(new THREE.CircleGeometry(1,40),waterMat,worldDecor,x,.015,z);pond.rotation.x=-Math.PI/2;pond.scale.set(rx,rz,1);const glint=mesh(new THREE.RingGeometry(.94,1.03,40),new THREE.MeshBasicMaterial({color:0x9bc9ad,transparent:true,opacity:.38}),worldDecor,x,.025,z);glint.rotation.x=-Math.PI/2;glint.scale.set(rx,rz,1);}
 const crater=new THREE.Group();crater.position.set(19,0,-17);crater.rotation.y=-.25;worldDecor.add(crater);
 const scorch=mesh(new THREE.CircleGeometry(5.8,48),new THREE.MeshBasicMaterial({color:0x292c2a,transparent:true,opacity:.62}),crater,0,-.005,0);scorch.rotation.x=-Math.PI/2;
 const rim=mesh(new THREE.TorusGeometry(4.6,.34,8,48),mat(0x68614b),crater,0,.12,0);rim.rotation.x=Math.PI/2;
 for(let i=0;i<9;i++){const a=i/9*Math.PI*2,rad=2.2+rng()*2.1;const shard=mesh(new THREE.OctahedronGeometry(.7+rng()*.8,0),materials.crystal,crater,Math.cos(a)*rad,.55,Math.sin(a)*rad);shard.scale.y=1.8;shard.rotation.set(rng(),rng()*3,rng());}
 const meteorLight=new THREE.PointLight(0x45d7d0,3.2,18);meteorLight.position.set(0,2,0);crater.add(meteorLight);
 const wreck=new THREE.Group();wreck.position.set(25,0,-12);wreck.rotation.y=.8;worldDecor.add(wreck);
 const rust=mat(0x805b43,.72,.28),glass=mat(0x253f42,.22,.45);
 const hull=mesh(new THREE.BoxGeometry(3.8,1.1,2.1),rust,wreck,0,.9,0);hull.rotation.z=-.12;mesh(new THREE.BoxGeometry(2.1,.9,1.8),glass,wreck,-.35,1.78,0);
 for(const x of [-1.35,1.35])for(const z of [-1.05,1.05]){const wheel=mesh(new THREE.CylinderGeometry(.48,.48,.28,12),mat(0x202522,.95),wreck,x,.48,z);wheel.rotation.z=Math.PI/2;}
 const aerial=mesh(new THREE.CylinderGeometry(.035,.035,2.4,5),rust,wreck,1.5,2.1,-.65);aerial.rotation.z=-.25;
 const deadMat=mat(0x3e3930);
 for(let i=0;i<34;i++){const a=rng()*Math.PI*2,r=78+rng()*17,x=Math.cos(a)*r,z=Math.sin(a)*r;const dead=new THREE.Group();dead.position.set(x,0,z);worldDecor.add(dead);const stem=mesh(new THREE.CylinderGeometry(.12,.28,5+rng()*3,5),deadMat,dead,0,2.6,0);stem.rotation.z=(rng()-.5)*.22;for(let b=0;b<3;b++){const limb=mesh(new THREE.CylinderGeometry(.045,.09,1.7,4),deadMat,dead,(rng()-.5)*.7,4+rng()*1.5,(rng()-.5)*.7);limb.rotation.z=(rng()-.5)*1.7;}}
}
addWorldAtmosphere();
function attachZombieModel(enemy){
  if(!survivalAssets||enemy.modelAttached)return false;
  const modelKey=enemy.boss?'zombie':(enemy.variant==='skeleton'?'skeleton':enemy.variant==='slime'?'slime':'zombie');
  const loaded=survivalAssets.create(modelKey,{height:enemy.boss?2.7:enemy.variant==='slime'?1.45:2.16});
  if(!loaded)return false;
  if(enemy.fallbackVisual){enemy.group.remove(enemy.fallbackVisual);enemy.fallbackVisual=null;}
  enemy.group.add(loaded.object);
  if(loaded.animations&&loaded.animations.length){
    enemy.mixer=new THREE.AnimationMixer(loaded.object);
    enemy.actions={};
    for(const clip of loaded.animations)enemy.actions[clip.name.toLowerCase()]=enemy.mixer.clipAction(clip);
    const idle=enemy.actions.idle||enemy.actions.walk||Object.values(enemy.actions)[0];
    if(idle){idle.play();enemy.animationState=idle===enemy.actions.idle?'idle':'walk';}
  }
  enemy.modelAttached=true;
  if(enemy.boss)loaded.object.scale.multiplyScalar(1.08);
  return true;
}
function setEnemyAnimation(enemy,stateName){
  if(!enemy.actions)return;
  const desired=stateName==='attack'?'attack-melee-right':stateName==='chase'?'walk':'idle';
  const next=enemy.actions[desired]||enemy.actions.walk||enemy.actions.idle;
  if(!next||enemy.animationState===desired)return;
  const current=enemy.actions[enemy.animationState];
  if(current)current.fadeOut(.16);
  next.reset().fadeIn(.16).play();
  enemy.animationState=desired;
}
function makeEnemy(x,z,boss=false){
  const g=new THREE.Group();g.position.set(x,0,z);
  const fallback=new THREE.Group();
  const skin=mat(boss?0x76614b:0x52634d),eyes=new THREE.MeshBasicMaterial({color:boss?0xffa34a:0xff4b3d});
  mesh(new THREE.CapsuleGeometry(boss?.48:.32,boss?1.05:.65,4,7),skin,fallback,0,boss?1.15:.92,0);
  mesh(new THREE.SphereGeometry(boss?.36:.25,9,7),skin,fallback,0,boss?2:1.55,0);
  mesh(new THREE.SphereGeometry(.055,6,6),eyes,fallback,-.11,boss?2.02:1.57,.22);
  mesh(new THREE.SphereGeometry(.055,6,6),eyes,fallback,.11,boss?2.02:1.57,.22);
  g.add(fallback);
  const roll=Math.random();
  const variant=boss?'zombie':roll<.2?'skeleton':roll<.36?'slime':'zombie';
  const hp=boss?90:variant==='skeleton'?48:variant==='slime'?58:36;
  const speed=boss?1.25:variant==='skeleton'?2.05:variant==='slime'?1.15:1.65;
  const e={group:g,hp,maxHp:hp,speed,damage:boss?13:variant==='skeleton'?9:variant==='slime'?6:7,attack:0,boss,variant,fallbackVisual:fallback,modelAttached:false,mixer:null,ai:null};
  state.enemies.push(e);scene.add(g);
  if(survivalAssets)attachZombieModel(e);
  if(enemyAISystem)enemyAISystem.attach(e);
  return e;
}
function makeBuilding(type,x,z){
  const g=new THREE.Group();g.position.set(x,0,z);
  if(type==='campfire'){
    const camp=survivalAssets?.create('campfire',{scale:1.15});
    if(camp)g.add(camp.object);
    else{
      mesh(new THREE.CylinderGeometry(.75,.9,.18,8),materials.rock,g,0,.12,0);
      for(let i=0;i<5;i++){const log=mesh(new THREE.CylinderGeometry(.09,.09,1.25,5),materials.bark,g,0,.24,0);log.rotation.z=Math.PI/2;log.rotation.y=i*Math.PI/5;}
    }
    const flame=mesh(new THREE.ConeGeometry(.3,.9,7),new THREE.MeshBasicMaterial({color:0xff8b32}),g,0,.75,0);flame.userData.flame=true;
    const glow=new THREE.PointLight(0xff8b42,2,8);glow.position.set(0,.8,0);g.add(glow);g.userData.flame=flame;g.userData.light=glow;
  }else if(type==='shelter'){
    const tent=survivalAssets?.create('tent',{scale:1.18});
    if(tent)g.add(tent.object);
    else{
      mesh(new THREE.BoxGeometry(2.8,.25,2.4),materials.bark,g,0,.2,0);
      for(const xx of [-1.2,1.2])for(const zz of [-.95,.95])mesh(new THREE.CylinderGeometry(.09,.12,2.1,5),materials.bark,g,xx,1.15,zz);
      const roof=mesh(new THREE.ConeGeometry(2,1.15,4),mat(0x4c6845),g,0,2.35,0);roof.rotation.y=Math.PI/4;
    }
  }else if(type==='barricade'){
    mesh(new THREE.BoxGeometry(2.4,1.05,.3),materials.bark,g,0,.55,0);
    for(let i=0;i<4;i++){const stake=mesh(new THREE.ConeGeometry(.18,.55,5),materials.bark,g,-.9+i*.6,1.25,0);stake.rotation.z=Math.PI;}
  }
  scene.add(g);state.buildings.push({type,x,z,group:g,vfxTimer:rand(.3,1.1)});
  if(type==='campfire'){state.campfire=true;effectAt(g.position,'smallExplosion');if(nixieVfx)nixieVfx.spawn(new THREE.Vector3(x,.5,z),34);}
  if(type==='shelter')state.shelter=true;
  audioDirector?.play('build');
  return g;
}
function worldToScreen(v){const p=v.clone().project(camera);return{x:(p.x*.5+.5)*window.innerWidth,y:(-p.y*.5+.5)*window.innerHeight};}
function effectAt(v,id='smallExplosion'){const s=worldToScreen(v);if(fxReady&&pixelFx){try{pixelFx.spawnPixelFx(state,id,s.x,s.y,{seed:Math.floor(Math.random()*99999)});return;}catch(e){}}emit(s.x,s.y,id==='zapHit'?'#8be9f0':'#f5c66d',14);}
function emit(x,y,color,count=8){for(let i=0;i<count;i++){const a=Math.random()*Math.PI*2,sp=rand(25,130);state.particles.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-30,life:rand(.25,.65),max:.65,color,size:rand(1.5,4)});}if(state.particles.length>180)state.particles.splice(0,state.particles.length-180);}
function drawParticles(dt){fxCtx.clearRect(0,0,fxCanvas.width,fxCanvas.height);fxCtx.save();for(let i=state.particles.length-1;i>=0;i--){const p=state.particles[i];p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=170*dt;if(p.life<=0){state.particles.splice(i,1);continue;}fxCtx.globalAlpha=clamp(p.life/p.max,0,1);fxCtx.fillStyle=p.color;fxCtx.beginPath();fxCtx.arc(p.x,p.y,p.size,0,Math.PI*2);fxCtx.fill();}fxCtx.restore();if(fxReady&&pixelFx){try{pixelFx.updatePixelFx(state,dt);pixelFx.renderPixelFx(fxCtx,state);}catch(e){fxReady=false;}}}
function resize(){renderer.setSize(window.innerWidth,window.innerHeight);camera.left=-window.innerWidth/42;camera.right=window.innerWidth/42;camera.top=window.innerHeight/42;camera.bottom=-window.innerHeight/42;camera.updateProjectionMatrix();fxCanvas.width=window.innerWidth;fxCanvas.height=window.innerHeight;fxCanvas.style.width=window.innerWidth+'px';fxCanvas.style.height=window.innerHeight+'px';if(visualPipeline)visualPipeline.resize(window.innerWidth,window.innerHeight);}
function renderScene(delta){if(visualPipeline){try{visualPipeline.render(delta);return;}catch(error){console.warn('Postprocessing stopped; switching to native renderer.',error);try{visualPipeline.dispose();}catch{}visualPipeline=null;}}renderer.render(scene,camera);}
window.addEventListener('resize',resize);resize();
function toast(msg){const t=$('toast');t.textContent=msg;t.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.classList.remove('show'),1600);}
function nearNode(){let best=null,d=5.2;for(const n of state.nodes){if(!n.active)continue;const nd=dist2(player.position,n);if(nd<d){d=nd;best=n;}}return best;}
function gather(){const n=state.selectedNode&&state.selectedNode.active?state.selectedNode:nearNode();if(!n){toast('ไม่มีทรัพยากรใกล้ตัว');return;}if(dist2(player.position,n)>5){state.target={x:n.x,z:n.z,node:n};toast('กำลังเข้าใกล้ทรัพยากร');return;}const map={wood:['wood',3,'ไม้'],stone:['stone',2,'หิน'],scrap:['scrap',2,'เศษโลหะ'],crystal:['crystal',1,'คริสตัล']};const item=map[n.type];state.inventory[item[0]]+=item[1];n.active=false;scene.remove(n.object);state.selectedNode=null;effectAt(new THREE.Vector3(n.x,.7,n.z),'smallExplosion');audioDirector?.play('gather');toast('เก็บ'+item[2]+' +'+item[1]);updateUI();checkQuest();}
function attack(){if(state.attackCd>0)return;state.attackCd=.48;tool.rotation.x=-.9;audioDirector?.play('attack');let target=null,d=5;for(const e of state.enemies){const dd=dist2(player.position,e.group.position);if(dd<d){d=dd;target=e;}}if(!target){effectAt(player.position.clone().add(new THREE.Vector3(.5,.8,.5)),'bulletImpact');return;}target.hp-=state.spear?44:28;target.group.position.x+=(target.group.position.x-player.position.x)*.12;target.group.position.z+=(target.group.position.z-player.position.z)*.12;const impact=target.group.position.clone().add(new THREE.Vector3(0,1,0));effectAt(impact,'zapHit');audioDirector?.play('hit');if(nixieVfx)nixieVfx.spawn(impact,26);if(target.hp<=0){if(nixieVfx)nixieVfx.spawn(impact,46);scene.remove(target.group);state.enemies.splice(state.enemies.indexOf(target),1);state.kills++;state.inventory.scrap+=target.boss?8:2;if(Math.random()<.35)state.inventory.berries++;toast(target.boss?'ABOMINATION ELIMINATED':'ศัตรูถูกกำจัด');}else toast('โจมตีโดน!');updateUI();}
function useFood(){if(state.inventory.berries>0){state.inventory.berries--;state.hunger=clamp(state.hunger+26,0,100);audioDirector?.play('eat');toast('กินผลไม้ป่า +26 อิ่ม');updateUI();}else toast('ไม่มีอาหาร');}
function useWater(){if(state.inventory.water>0){state.inventory.water--;state.thirst=clamp(state.thirst+34,0,100);audioDirector?.play('drink');toast('ดื่มน้ำ +34 กระหาย');updateUI();}else toast('ไม่มีน้ำดื่ม');}
function useBandage(){if(state.inventory.bandage>0&&state.hp<100){state.inventory.bandage--;state.hp=clamp(state.hp+38,0,100);audioDirector?.play('craft');toast('ใช้ผ้าพันแผล +38 HP');updateUI();}else toast('ใช้ไม่ได้ในตอนนี้');}
function openPanel(title,kicker,html){$('panelTitle').textContent=title;$('panelKicker').textContent=kicker;$('panelContent').innerHTML=html;$('panelBackdrop').classList.remove('hidden');}
function closePanel(){$('panelBackdrop').classList.add('hidden');}
function inventoryPanel(){const items=[['wood','🪵','ไม้','ใช้สร้างสิ่งปลูกสร้าง'],['stone','🪨','หิน','วัสดุก่อสร้าง'],['scrap','⚙️','เศษโลหะ','วัสดุจากซากและศัตรู'],['crystal','💎','คริสตัล','พลังงานจากอุกกาบาต'],['berries','🍓','ผลไม้ป่า','ฟื้นฟูความหิว'],['water','💧','น้ำสะอาด','ฟื้นฟูความกระหาย'],['bandage','🩹','ผ้าพันแผล','ฟื้นฟูพลังชีวิต']];let html='<div class="inventory-grid">';for(const [key,emoji,name,desc] of items){html+='<div class="item"><span class="emoji">'+emoji+'</span><div><b>'+name+' × '+state.inventory[key]+'</b><small>'+desc+'</small></div></div>';}html+='</div><div style="display:flex;gap:8px;margin-top:12px"><button class="primary" id="panelFood">กินผลไม้</button><button class="primary" id="panelWater">ดื่มน้ำ</button><button class="primary" id="panelBandage">ใช้ยา</button></div>';$('panelContent').innerHTML=html;$('panelBackdrop').classList.remove('hidden');$('panelFood').onclick=useFood;$('panelWater').onclick=useWater;$('panelBandage').onclick=useBandage;}
const recipes=[{id:'bandage',name:'ผ้าพันแผล',desc:'ฟื้นฟูพลังชีวิต 38 หน่วย',cost:{berries:2},give:{bandage:1}},{id:'water',name:'น้ำกรอง',desc:'น้ำสะอาดสำหรับดื่ม',cost:{crystal:1,scrap:1},give:{water:2}},{id:'spear',name:'หอกช่างสนาม',desc:'เพิ่มระยะโจมตี (อัปเกรดอาวุธ)',cost:{wood:4,scrap:2},give:{scrap:0}}];
function hasCost(cost){return Object.entries(cost).every(([k,v])=>state.inventory[k]>=v);}
function costText(cost){return Object.entries(cost).map(([k,v])=>({wood:'ไม้',stone:'หิน',scrap:'โลหะ',crystal:'คริสตัล',berries:'ผลไม้'}[k]||k)+' '+v).join(' · ');}
function craftPanel(){let html='<div class="recipe-list">';for(const r of recipes){html+='<button class="recipe" data-recipe="'+r.id+'" '+(!hasCost(r.cost)?'disabled':'')+'><span><b>'+r.name+'</b><small>'+r.desc+' · '+costText(r.cost)+'</small></span><strong>CRAFT →</strong></button>';}html+='</div>';$('panelContent').innerHTML=html;$('panelBackdrop').classList.remove('hidden');document.querySelectorAll('[data-recipe]').forEach(b=>b.onclick=()=>{const r=recipes.find(x=>x.id===b.dataset.recipe);if(!r||!hasCost(r.cost))return;for(const [k,v] of Object.entries(r.cost))state.inventory[k]-=v;for(const [k,v] of Object.entries(r.give))state.inventory[k]+=v;if(r.id==='spear'){state.spear=true;toast('สร้างหอกแล้ว · โจมตีแรงขึ้น');}else toast('คราฟต์ '+r.name+' สำเร็จ');audioDirector?.play('craft');craftPanel();updateUI();});}
const builds=[{id:'campfire',name:'กองไฟ',desc:'ให้ความอบอุ่นและลดอันตรายยามค่ำคืน',cost:{wood:5,stone:3},emoji:'🔥'},{id:'shelter',name:'ที่พักชั่วคราว',desc:'ที่หลบภัย ฟื้นฟู HP เมื่ออยู่ใกล้',cost:{wood:12,stone:5},emoji:'⛺'},{id:'barricade',name:'แนวไม้แหลม',desc:'ขวางทางสิ่งมีชีวิตกลายพันธุ์',cost:{wood:7,stone:2},emoji:'🪵'}];
function buildPanel(){let html='<div class="build-list">';for(const b of builds){html+='<button class="build-option" data-build="'+b.id+'"><span><b>'+b.emoji+' '+b.name+'</b><small>'+b.desc+' · '+costText(b.cost)+'</small></span><strong>เลือก →</strong></button>';}html+='</div>';$('panelContent').innerHTML=html;$('panelBackdrop').classList.remove('hidden');document.querySelectorAll('[data-build]').forEach(btn=>btn.onclick=()=>{const b=builds.find(x=>x.id===btn.dataset.build);if(!hasCost(b.cost)){toast('ทรัพยากรไม่เพียงพอ');return;}state.buildMode=b.id;closePanel();toast('แตะพื้นเพื่อวาง'+b.name);$('targetTag').textContent='โหมดสร้าง: '+b.name+' · แตะพื้นเพื่อวาง';$('targetTag').classList.add('show');});}
function placeBuilding(){const id=state.buildMode,b=builds.find(x=>x.id===id);if(!b)return;const x=player.position.x+Math.sin(player.rotation.y)*2.7,z=player.position.z+Math.cos(player.rotation.y)*2.7;if(Math.hypot(x,z)>88){toast('พื้นที่นี้ไกลเกินไป');return;}if(state.buildings.some(v=>Math.hypot(v.x-x,v.z-z)<2.5)){toast('พื้นที่ทับซ้อน');return;}if(!hasCost(b.cost)){toast('ทรัพยากรไม่เพียงพอ');state.buildMode=null;return;}for(const [k,v] of Object.entries(b.cost))state.inventory[k]-=v;makeBuilding(id,x,z);state.buildMode=null;$('targetTag').classList.remove('show');toast('สร้าง'+b.name+'สำเร็จ');updateUI();checkQuest();}
function checkQuest(){if(state.questDone)return;const ready=state.inventory.wood>=5&&state.inventory.stone>=3;if(ready){$('questTitle').textContent='สร้างกองไฟเพื่อผ่านคืนแรก';$('questDesc').textContent='เปิดเมนูสิ่งปลูกสร้าง แล้วเลือกกองไฟ';$('questBar').style.width='65%';if(state.campfire){state.questDone=true;$('questTitle').textContent='เอาชีวิตรอดให้ถึงรุ่งเช้า';$('questDesc').textContent='สำรวจและเตรียมพร้อมสำหรับค่ำคืน';$('questBar').style.width='100%';toast('ภารกิจแรกสำเร็จ!');}}else{$('questBar').style.width=clamp((state.inventory.wood/5+state.inventory.stone/3)/2*65,0,65)+'%';}}
function updateUI(){for(const [key,id] of [['wood','woodCount'],['stone','stoneCount'],['scrap','scrapCount'],['crystal','crystalCount']])$(id).textContent=state.inventory[key];for(const [key,text,bar] of [['hp','hpText','hpBar'],['hunger','hungerText','hungerBar'],['thirst','thirstText','thirstBar']]){$(text).textContent=Math.ceil(state[key]);$(bar).style.width=state[key]+'%';}if(state.hp<30)$('hpBar').style.background='#ef6e63';else $('hpBar').style.background='#7edc91';}
function save(){const data={day:state.day,dayTime:state.dayTime,hp:state.hp,hunger:state.hunger,thirst:state.thirst,inventory:state.inventory,kills:state.kills,spear:state.spear,player:{x:player.position.x,z:player.position.z},buildings:state.buildings.map(b=>({type:b.type,x:b.x,z:b.z})),questDone:state.questDone};try{localStorage.setItem('last-frontier-save',JSON.stringify(data));toast('บันทึกการเดินทางแล้ว');}catch(e){toast('อุปกรณ์ไม่อนุญาตให้บันทึก');}}
function load(){try{const raw=localStorage.getItem('last-frontier-save');if(!raw)return false;const d=JSON.parse(raw);for(const k of ['day','dayTime','hp','hunger','thirst','kills','questDone'])if(d[k]!==undefined)state[k]=d[k];if(d.inventory)Object.assign(state.inventory,d.inventory);if(d.spear)state.spear=true;if(d.player){player.position.set(d.player.x,0,d.player.z);}if(Array.isArray(d.buildings))for(const b of d.buildings)makeBuilding(b.type,b.x,b.z);updateUI();return true;}catch(e){return false;}}
function startGame(){state.started=true;$('startScreen').classList.add('hidden');audioDirector?.start();if(!state.loadAttempted){state.loaded=load();state.loadAttempted=true;}state.paused=false;toast(state.loaded?'โหลดการเดินทางเดิมแล้ว':'เก็บทรัพยากรเพื่อสร้างที่พัก');}
function pause(){if(!state.started||state.dead)return;state.paused=true;$('pauseScreen').classList.remove('hidden');}
function resume(){state.paused=false;$('pauseScreen').classList.add('hidden');}
function die(){state.dead=true;state.paused=true;$('deathText').textContent='เอาชีวิตรอดได้ '+Math.floor(state.time/60)+' นาที · กำจัดศัตรู '+state.kills+' ตัว';$('deadScreen').classList.remove('hidden');}
function pointerPick(ev){const rect=renderer.domElement.getBoundingClientRect();pointer.x=((ev.clientX-rect.left)/rect.width)*2-1;pointer.y=-((ev.clientY-rect.top)/rect.height)*2+1;raycaster.setFromCamera(pointer,camera);const hits=raycaster.intersectObjects(worldDecor.children,true);for(const h of hits){let o=h.object;while(o&& !o.userData.node)o=o.parent;if(o&&o.userData.node&&o.userData.node.active){state.selectedNode=o.userData.node;state.target={x:o.userData.node.x,z:o.userData.node.z,node:o.userData.node};$('targetTag').textContent='ทรัพยากร: '+({wood:'ไม้',stone:'หิน',scrap:'เศษโลหะ',crystal:'คริสตัล'}[o.userData.node.type])+' · กดเก็บของ';$('targetTag').classList.add('show');return;}}if(state.buildMode){const plane=new THREE.Plane(new THREE.Vector3(0,1,0),0);const p=new THREE.Vector3();raycaster.ray.intersectPlane(plane,p);player.userData.buildPoint={x:p.x,z:p.z};const b=builds.find(x=>x.id===state.buildMode);const x=p.x,z=p.z;if(Math.hypot(x,z)<88&&!state.buildings.some(v=>Math.hypot(v.x-x,v.z-z)<2.5)&&hasCost(b.cost)){for(const [k,v] of Object.entries(b.cost))state.inventory[k]-=v;makeBuilding(state.buildMode,x,z);state.buildMode=null;$('targetTag').classList.remove('show');toast('วางสิ่งปลูกสร้างแล้ว');updateUI();checkQuest();}return;}const p=new THREE.Vector3();const plane=new THREE.Plane(new THREE.Vector3(0,1,0),0);if(raycaster.ray.intersectPlane(plane,p)){state.target={x:p.x,z:p.z};}}
let drag=null;
renderer.domElement.addEventListener('pointerdown',e=>{if(!state.started||state.paused||e.target.closest('button'))return;drag={x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,moved:false,id:e.pointerId};renderer.domElement.setPointerCapture(e.pointerId);});
renderer.domElement.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.lastX,dy=e.clientY-drag.lastY;if(Math.abs(e.clientX-drag.x)+Math.abs(e.clientY-drag.y)>8)drag.moved=true;if(drag.moved){cameraPan.x-=dx*.055;cameraPan.z-=dy*.055;}drag.lastX=e.clientX;drag.lastY=e.clientY;});
renderer.domElement.addEventListener('pointerup',e=>{if(!drag||drag.id!==e.pointerId)return;if(!drag.moved)pointerPick(e);drag=null;});
window.addEventListener('keydown',e=>{state.keys[e.key.toLowerCase()]=true;if([' ','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))e.preventDefault();if(e.key===' '&&state.started)attack();if(e.key.toLowerCase()==='e')gather();if(e.key.toLowerCase()==='i')inventoryPanel();if(e.key.toLowerCase()==='c')craftPanel();});
window.addEventListener('keyup',e=>{state.keys[e.key.toLowerCase()]=false;});
const joy=$('joystick'),stick=$('stick');let joyId=null;
joy.addEventListener('pointerdown',e=>{joyId=e.pointerId;joy.setPointerCapture(joyId);state.joystick.active=true;moveJoy(e);});
joy.addEventListener('pointermove',e=>{if(e.pointerId===joyId)moveJoy(e);});
function moveJoy(e){const r=joy.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;let dx=e.clientX-cx,dy=e.clientY-cy;const max=r.width*.34,len=Math.hypot(dx,dy);if(len>max){dx=dx/len*max;dy=dy/len*max;}state.joystick.x=dx/max;state.joystick.y=dy/max;stick.style.transform='translate(calc(-50% + '+dx+'px),calc(-50% + '+dy+'px))';}
function endJoy(){joyId=null;state.joystick.active=false;state.joystick.x=0;state.joystick.y=0;stick.style.transform='translate(-50%,-50%)';}
joy.addEventListener('pointerup',endJoy);joy.addEventListener('pointercancel',endJoy);joy.addEventListener('lostpointercapture',endJoy);
$('startBtn').onclick=startGame;$('restartBtn').onclick=()=>location.reload();$('pauseBtn').onclick=pause;$('resumeBtn').onclick=resume;$('saveExitBtn').onclick=()=>{save();resume();state.started=false;$('startScreen').classList.remove('hidden');};
$('closePanel').onclick=closePanel;$('panelBackdrop').addEventListener('pointerdown',e=>{if(e.target===$('panelBackdrop'))closePanel();});
$('inventoryBtn').onclick=inventoryPanel;$('craftBtn').onclick=craftPanel;$('buildBtn').onclick=buildPanel;$('foodBtn').onclick=useFood;$('waterBtn').onclick=useWater;$('saveBtn').onclick=save;$('attackBtn').onclick=attack;$('gatherBtn').onclick=gather;$('interactBtn').onclick=buildPanel;
$('saveExitBtn').onclick=()=>{save();resume();state.started=false;$('startScreen').classList.remove('hidden');};
$('pauseBtn').addEventListener('dblclick',resume);
let lastFrame=0;
function updateDay(dt){state.dayTime+=dt/150;if(state.dayTime>=1){state.dayTime-=1;state.day++;}const t=state.dayTime;const daylight=clamp((Math.sin(t*Math.PI*2-Math.PI/2)+.12)*.62+.34,0,1);sun.intensity=.16+daylight*2.25;moon.intensity=(1-daylight)*.65;ambient.intensity=.45+daylight*1.1;const night=daylight<.23;audioDirector?.update(night,state.weather);const sky=new THREE.Color().lerpColors(new THREE.Color(0x101b2b),new THREE.Color(0x9db89a),daylight);scene.background=sky;scene.fog.color.copy(sky);scene.fog.density=night?.009:.0065;sunDisk.material.opacity=daylight*.5;$('dayText').textContent='DAY '+String(state.day).padStart(2,'0');const mins=Math.floor(t*24*60),hh=String(Math.floor(mins/60)).padStart(2,'0'),mm=String(mins%60).padStart(2,'0');$('clockText').textContent=hh+':'+mm;$('weatherText').textContent=state.weather;if(night){state.enemyTimer-=dt;if(state.enemyTimer<=0){state.enemyTimer=rand(13,20);const a=rand(0,Math.PI*2),r=rand(22,34);makeEnemy(player.position.x+Math.cos(a)*r,player.position.z+Math.sin(a)*r,state.day%4===0&&Math.random()<.18);toast('ตรวจพบสิ่งมีชีวิตในความมืด');}}else state.enemyTimer=Math.max(state.enemyTimer,4);state.weatherTimer+=dt;if(state.weatherTimer>55){state.weatherTimer=0;state.weather=Math.random()<.35?'ACID MIST':Math.random()<.55?'RAIN':'CLEAR';$('weatherText').textContent=state.weather;}}
function updatePlayer(dt){if(playerAvatar){playerAvatar.position.y=Math.sin(state.time*12)*0.045;}let ix=(state.keys.d||state.keys.arrowright?1:0)-(state.keys.a||state.keys.arrowleft?1:0)+state.joystick.x;let iz=(state.keys.s||state.keys.arrowdown?1:0)-(state.keys.w||state.keys.arrowup?1:0)+state.joystick.y;if(state.target&&!state.joystick.active&&Math.abs(ix)+Math.abs(iz)<.1){const dx=state.target.x-player.position.x,dz=state.target.z-player.position.z,len=Math.hypot(dx,dz);if(len>.9){ix=dx/len;iz=dz/len;}else if(state.target.node){state.selectedNode=state.target.node;state.target=null;gather();}else state.target=null;}const len=Math.hypot(ix,iz);if(len>1){ix/=len;iz/=len;}const moving=len>.08;
if(playerAvatarMixer){
  const desired=moving?'run':'idle';
  const action=playerActions[desired]||(moving?playerActions.walk:playerActions.idle);
  if(action&&playerAnimName!==desired){
    const current=playerActions[playerAnimName];
    if(current)current.fadeOut(.18);
    action.reset().fadeIn(.18).play();
    playerAnimName=desired;
  }
  playerAvatarMixer.update(dt);
}
if(moving){const speed=state.shelter?4.7:5.2;player.position.x+=ix*speed*dt;player.position.z+=iz*speed*dt;if(navigation)navigation.resolveCircle(player.position,.48,worldObstacles());player.rotation.y=Math.atan2(ix,iz);const bob=Math.sin(state.time*12)*.055;torso.position.y=1.25+bob;chest.position.y=1.35+bob;armL.rotation.x=Math.sin(state.time*12)*.65;armR.rotation.x=-Math.sin(state.time*12)*.65;legL.rotation.x=-Math.sin(state.time*12)*.65;legR.rotation.x=Math.sin(state.time*12)*.65;}else{torso.position.y=1.25+Math.sin(state.time*2)*.015;chest.position.y=1.35+Math.sin(state.time*2)*.015;armL.rotation.x*=.85;armR.rotation.x*=.85;legL.rotation.x*=.85;legR.rotation.x*=.85;}player.position.x=clamp(player.position.x,-91,91);player.position.z=clamp(player.position.z,-91,91);tool.rotation.x=THREE.MathUtils.damp(tool.rotation.x,0,10,dt);if(state.attackCd>0)state.attackCd-=dt;if(state.gatherCd>0)state.gatherCd-=dt;cameraTarget.lerp(new THREE.Vector3(player.position.x+cameraPan.x,0,player.position.z+cameraPan.z),1-Math.exp(-dt*2.5));const off=new THREE.Vector3(26,34,26);camera.position.lerp(cameraTarget.clone().add(off),1-Math.exp(-dt*3));camera.lookAt(cameraTarget.x,0,cameraTarget.z);}
function updateEnemies(dt){
  for(const e of [...state.enemies]){
    let d;
    if(enemyAISystem){
      const brain=enemyAISystem.update(e,player.position,dt,state.time);
      d=brain.distance;
    }else{
      const dx=player.position.x-e.group.position.x,dz=player.position.z-e.group.position.z;
      d=Math.hypot(dx,dz);
      if(d>1.55&&d>0.001){
        e.group.position.x+=dx/d*e.speed*dt;
        e.group.position.z+=dz/d*e.speed*dt;
        e.group.rotation.y=Math.atan2(dx,dz);
        e.group.position.y=Math.sin(state.time*8+e.group.position.x)*.035;
      }
      if(e.mixer)e.mixer.update(dt);
      if(navigation)navigation.resolveCircle(e.group.position,.52,worldObstacles());
    }
    const dx=player.position.x-e.group.position.x,dz=player.position.z-e.group.position.z;
    d=Math.hypot(dx,dz);
    setEnemyAnimation(e,enemyAISystem?(e.ai?.state||'wander'):(d<=1.72?'attack':d<30?'chase':'wander'));
    if(d<=1.72){
      e.attack-=dt;
      if(e.attack<=0){
        e.attack=1.25;
        state.hp=clamp(state.hp-e.damage,0,100);
        effectAt(player.position.clone().add(new THREE.Vector3(0,1,0)),'bulletImpact');
        audioDirector?.play('hurt');
        toast('ถูกโจมตี!');
        updateUI();
      }
    }
    for(const b of state.buildings){
      const bd=Math.hypot(b.x-e.group.position.x,b.z-e.group.position.z);
      if(b.type==='barricade'&&bd<2&&d>0.001){
        e.group.position.x-=(dx/d)*e.speed*dt*1.5;
        e.group.position.z-=(dz/d)*e.speed*dt*1.5;
        if(e.ai?.vehicle){e.ai.vehicle.position.set(e.group.position.x,0,e.group.position.z);e.ai.vehicle.velocity.multiplyScalar(0.4);}
      }
    }
  }
  if(state.campfire){
    for(const e of state.enemies){
      if(dist2(e.group.position,player.position)<7)e.speed=1.1;
      else e.speed=e.boss?1.25:1.65;
    }
  }
}
function updateSurvival(dt){state.hunger=clamp(state.hunger-dt*.095,0,100);state.thirst=clamp(state.thirst-dt*.15,0,100);if(state.hunger<=0||state.thirst<=0){state.hp=clamp(state.hp-dt*2.8,0,100);}if(state.shelter&&dist2(player.position,{x:state.buildings.find(b=>b.type==='shelter')?.x||999,z:state.buildings.find(b=>b.type==='shelter')?.z||999})<7){state.hp=clamp(state.hp+dt*.55,0,100);}if(state.weather==='ACID MIST'&&!state.shelter)state.hp=clamp(state.hp-dt*.3,0,100);if(state.hp<=0)die();}
function updateBuildings(dt){for(const b of state.buildings){if(b.group.userData.flame){const f=b.group.userData.flame;f.scale.y=.85+Math.sin(state.time*13)*.15;f.rotation.y=state.time*2;b.group.userData.light.intensity=1.5+Math.sin(state.time*10)*.4;b.vfxTimer-=dt;if(b.vfxTimer<=0){if(nixieVfx)nixieVfx.spawn(new THREE.Vector3(b.x,.62,b.z),rand(10,20));b.vfxTimer=rand(1.4,2.5);}}}}
function updateQuest(){if(state.questDone&&state.dayTime<.28){$('questTitle').textContent='รุ่งอรุณแห่งวันใหม่';$('questDesc').textContent='ออกสำรวจพื้นที่ใหม่และสะสมทรัพยากร';}}
function frame(){requestAnimationFrame(frame);const dt=Math.min(clock.getDelta(),.04);if(!state.started||state.paused||state.dead){renderScene(dt);return;}state.time+=dt;updateDay(dt);updatePlayer(dt);updateEnemies(dt);updateSurvival(dt);updateBuildings(dt);updateQuest();drawParticles(dt);if(nixieVfx)nixieVfx.update(dt);renderScene(dt);state.uiTimer+=dt;if(state.uiTimer>.2){state.uiTimer=0;updateUI();}state.saveTimer+=dt;if(state.saveTimer>25){state.saveTimer=0;try{const d={day:state.day,dayTime:state.dayTime,hp:state.hp,hunger:state.hunger,thirst:state.thirst,inventory:state.inventory,kills:state.kills,spear:state.spear,player:{x:player.position.x,z:player.position.z},buildings:state.buildings.map(b=>({type:b.type,x:b.x,z:b.z})),questDone:state.questDone};localStorage.setItem('last-frontier-save',JSON.stringify(d));}catch(e){}}}
frame();
