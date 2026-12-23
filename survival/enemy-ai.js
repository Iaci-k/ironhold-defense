export async function createEnemyAISystem() {
  let Yuka = null;
  try {
    Yuka = await import('yuka');
    console.info('[Survival AI] Yuka steering online.');
  } catch (error) {
    console.warn('[Survival AI] Yuka unavailable; lightweight fallback active.', error);
  }

  function attach(enemy) {
    enemy.ai = {
      state: 'wander',
      think: Math.random() * 0.25,
      targetX: enemy.group.position.x + (Math.random() - 0.5) * 10,
      targetZ: enemy.group.position.z + (Math.random() - 0.5) * 10,
      phase: Math.random() * Math.PI * 2,
      vehicle: null,
      target: null,
      behavior: null
    };

    if (!Yuka) return;
    const vehicle = new Yuka.Vehicle();
    vehicle.position.set(enemy.group.position.x, 0, enemy.group.position.z);
    vehicle.maxSpeed = enemy.speed;
    vehicle.maxForce = 22;
    vehicle.mass = enemy.boss ? 1.7 : 1;
    vehicle.updateOrientation = false;
    const target = new Yuka.Vector3(enemy.ai.targetX, 0, enemy.ai.targetZ);
    const behavior = new Yuka.SeekBehavior(target);
    behavior.weight = 1;
    vehicle.steering.add(behavior);
    enemy.ai.vehicle = vehicle;
    enemy.ai.target = target;
    enemy.ai.behavior = behavior;
  }

  function setTarget(enemy, x, z, speed) {
    const ai = enemy.ai;
    ai.targetX = x;
    ai.targetZ = z;
    if (ai.vehicle) {
      ai.vehicle.maxSpeed = speed;
      ai.target.set(x, 0, z);
    }
  }

  function update(enemy, player, dt, time) {
    const ai = enemy.ai;
    if (!ai) attach(enemy);
    const brain = enemy.ai;
    const dx = player.x - enemy.group.position.x;
    const dz = player.z - enemy.group.position.z;
    const distance = Math.hypot(dx, dz);

    brain.think -= dt;
    if (brain.think <= 0) {
      brain.think = 0.22 + Math.random() * 0.12;
      if (distance < 1.65) {
        brain.state = 'attack';
      } else if (distance < (enemy.boss ? 38 : 30)) {
        brain.state = 'chase';
        setTarget(enemy, player.x, player.z, enemy.speed);
      } else {
        brain.state = 'wander';
        brain.phase += (Math.random() - 0.5) * 1.4;
        const radius = enemy.boss ? 5 : 7;
        setTarget(enemy,
          enemy.group.position.x + Math.cos(brain.phase) * radius,
          enemy.group.position.z + Math.sin(brain.phase) * radius,
          enemy.speed * 0.46
        );
      }
    }

    const vehicle = brain.vehicle;
    if (vehicle) {
      if (brain.state === 'attack') {
        vehicle.velocity.multiplyScalar(Math.max(0, 1 - dt * 10));
        vehicle.position.set(enemy.group.position.x, 0, enemy.group.position.z);
      } else {
        vehicle.update(Math.min(dt, 0.04));
        enemy.group.position.x = vehicle.position.x;
        enemy.group.position.z = vehicle.position.z;
      }
      const velocity = vehicle.velocity;
      if (velocity.lengthSquared() > 0.002) {
        enemy.group.rotation.y = Math.atan2(velocity.x, velocity.z);
      }
    } else if (brain.state !== 'attack' && distance > 0.001) {
      const side = Math.sin(time * 1.7 + brain.phase) * 0.16;
      const inv = 1 / Math.max(distance, 0.001);
      enemy.group.position.x += (dx * inv + (-dz * inv) * side) * enemy.speed * dt;
      enemy.group.position.z += (dz * inv + (dx * inv) * side) * enemy.speed * dt;
      enemy.group.rotation.y = Math.atan2(dx, dz);
    }

    enemy.group.position.y = Math.sin(time * (enemy.boss ? 6 : 8) + enemy.group.position.x) * 0.035;
    if (enemy.mixer) enemy.mixer.update(dt);
    return { distance, state: brain.state };
  }

  return { attach, update, engine: Yuka ? 'Yuka 0.7.8' : 'fallback' };
}
