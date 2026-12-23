export async function createEnemyAISystem() {
  let Yuka = null, navigation = null, obstacleProvider = () => [];
  try { Yuka = await import('yuka'); console.info('[Survival AI] Yuka steering online.'); }
  catch (error) { console.warn('[Survival AI] Yuka unavailable; lightweight fallback active.', error); }
  function attach(enemy) {
    enemy.ai={state:'wander',think:Math.random()*.25,targetX:enemy.group.position.x+(Math.random()-.5)*10,targetZ:enemy.group.position.z+(Math.random()-.5)*10,phase:Math.random()*Math.PI*2,vehicle:null,target:null,behavior:null,path:[],waypoint:0};
    if(!Yuka)return;
    const vehicle=new Yuka.Vehicle();vehicle.position.set(enemy.group.position.x,0,enemy.group.position.z);vehicle.maxSpeed=enemy.speed;vehicle.maxForce=22;vehicle.mass=enemy.boss?1.7:1;vehicle.updateOrientation=false;
    const target=new Yuka.Vector3(enemy.ai.targetX,0,enemy.ai.targetZ),behavior=new Yuka.SeekBehavior(target);behavior.weight=1;vehicle.steering.add(behavior);
    enemy.ai.vehicle=vehicle;enemy.ai.target=target;enemy.ai.behavior=behavior;
  }
  function setNavigation(nav, getObstacles){navigation=nav;obstacleProvider=getObstacles||(()=>[]);}
  function setTarget(enemy,x,z,speed){const ai=enemy.ai;ai.targetX=x;ai.targetZ=z;if(ai.vehicle){ai.vehicle.maxSpeed=speed;ai.target.set(x,0,z);}}
  function update(enemy,player,dt,time){
    const ai=enemy.ai;if(!ai)attach(enemy);const brain=enemy.ai;
    const dx=player.x-enemy.group.position.x,dz=player.z-enemy.group.position.z,distance=Math.hypot(dx,dz);
    brain.think-=dt;
    if(brain.think<=0){
      brain.think=.45+Math.random()*.2;
      if(distance<1.65){brain.state='attack';brain.path=[];}
      else if(distance<(enemy.boss?38:30)){
        brain.state='chase';
        const obstacles=obstacleProvider();
        brain.path=navigation?navigation.findPath(enemy.group.position,player,obstacles,.58):[];
        brain.waypoint=0;
        const next=brain.path[0]||player;setTarget(enemy,next.x,next.z,enemy.speed);
      }else{
        brain.state='wander';brain.phase+=(Math.random()-.5)*1.4;
        const radius=enemy.boss?5:7;setTarget(enemy,enemy.group.position.x+Math.cos(brain.phase)*radius,enemy.group.position.z+Math.sin(brain.phase)*radius,enemy.speed*.46);
      }
    }
    if(brain.state==='chase'&&brain.path.length){
      let wp=brain.path[brain.waypoint];
      if(wp&&Math.hypot(wp.x-enemy.group.position.x,wp.z-enemy.group.position.z)<1.1){brain.waypoint++;wp=brain.path[brain.waypoint];if(wp)setTarget(enemy,wp.x,wp.z,enemy.speed);}
    }
    const vehicle=brain.vehicle;
    if(vehicle){
      if(brain.state==='attack'){vehicle.velocity.multiplyScalar(Math.max(0,1-dt*10));vehicle.position.set(enemy.group.position.x,0,enemy.group.position.z);}
      else{vehicle.update(Math.min(dt,.04));enemy.group.position.x=vehicle.position.x;enemy.group.position.z=vehicle.position.z;}
      if(vehicle.velocity.lengthSquared()>.002)enemy.group.rotation.y=Math.atan2(vehicle.velocity.x,vehicle.velocity.z);
    }else if(brain.state!=='attack'&&distance>.001){
      const target=brain.state==='chase'?(brain.path[brain.waypoint]||player):{x:brain.targetX,z:brain.targetZ};
      const tx=target.x-enemy.group.position.x,tz=target.z-enemy.group.position.z,len=Math.hypot(tx,tz);
      if(len>.1){const step=Math.min(len,enemy.speed*dt);enemy.group.position.x+=tx/len*step;enemy.group.position.z+=tz/len*step;enemy.group.rotation.y=Math.atan2(tx,tz);}
    }
    if(navigation)navigation.resolveCircle(enemy.group.position,enemy.boss?.8:.52,obstacleProvider());
    enemy.group.position.y=Math.sin(time*(enemy.boss?6:8)+enemy.group.position.x)*.035;
    if(enemy.mixer)enemy.mixer.update(dt);
    return {distance,state:brain.state};
  }
  return {attach,update,setNavigation,engine:Yuka?'Yuka 0.7.8 + grid A*':'grid A* fallback'};
}
