import * as THREE from 'three';

const SOURCE_A = 'https://cdn.jsdelivr.net/gh/kayquer/nature-countryside-low-poly-3d-models@main/';
const SOURCE_B = 'https://cdn.jsdelivr.net/gh/Touhid-HZ/shooter-asset-library@main/';

const ASSETS = {
  zombie: SOURCE_B + 'assets/buildings/k-graveyard-character-zombie.glb',
  soldier: SOURCE_B + 'assets/characters/q-toonshooter-character-soldier.glb',
  campfire: SOURCE_B + 'assets/props/k-survival-campfire-pit.glb',
  tent: SOURCE_B + 'assets/props/k-survival-tent.glb',
  barrel: SOURCE_B + 'assets/props/k-survival-barrel.glb',
  ambulance: SOURCE_B + 'assets/vehicles/k-car-ambulance.glb',
  industrialA: SOURCE_B + 'assets/buildings/k-city-industrial-building-a.glb',
  industrialB: SOURCE_B + 'assets/buildings/k-city-industrial-building-c.glb',
  garbageTruck: SOURCE_B + 'assets/vehicles/k-car-garbage-truck.glb',
  firetruck: SOURCE_B + 'assets/vehicles/k-car-firetruck.glb',
  fence: SOURCE_B + 'assets/buildings/k-city-suburban-fence.glb',
  foodCan: SOURCE_B + 'assets/props/k-food-can.glb',
  supplyCrate: SOURCE_B + 'assets/weapons/k-blaster-crate-medium.glb',
  skeleton: SOURCE_B + 'assets/enemies/q-monsters-skeleton.glb',
  slime: SOURCE_B + 'assets/enemies/q-monsters-slime.glb',
  broadleaf: SOURCE_A + 'models/broadleaf_tree.glb',
  pine: SOURCE_A + 'models/pine_tree_tall.glb',
  deadTree: SOURCE_A + 'models/dead_tree.glb',
  bush: SOURCE_A + 'models/bush_green.glb',
  rock: SOURCE_A + 'models/rock_large.glb',
  cabin: SOURCE_A + 'models/country_cabin.glb'
};

export async function createSurvivalAssetPack() {
  const [{ GLTFLoader }, { clone: cloneSkinnedScene }] = await Promise.all([
    import('three/addons/loaders/GLTFLoader.js'),
    import('three/addons/utils/SkeletonUtils.js')
  ]);
  const loader = new GLTFLoader();
  const loaded = new Map();
  const failures = [];
  const entries = Object.entries(ASSETS);

  await Promise.all(entries.map(async ([key, url]) => {
    try {
      const gltf = await loader.loadAsync(url);
      loaded.set(key, { scene: gltf.scene, animations: gltf.animations || [] });
    } catch (error) {
      failures.push({ key, message: String(error?.message || error) });
      console.warn('[Survival assets] Could not load ' + key, error);
    }
  }));

  function create(key, options = {}) {
    const source = loaded.get(key);
    if (!source) return null;
    const object = cloneSkinnedScene(source.scene);
    const { x = 0, y = 0, z = 0, rotation = 0, scale = 1, height } = options;

    if (height) {
      object.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(object);
      const size = new THREE.Vector3();
      bounds.getSize(size);
      const factor = height / Math.max(size.y, 0.001);
      object.scale.multiplyScalar(factor);
      object.position.y = y - bounds.min.y * factor;
    } else {
      object.scale.multiplyScalar(scale);
      object.position.y = y;
    }

    object.position.x = x;
    object.position.z = z;
    object.rotation.y = rotation;
    object.traverse(node => {
      if (!node.isMesh) return;
      node.castShadow = false;
      node.receiveShadow = false;
      if (node.material) {
        const materials = Array.isArray(node.material) ? node.material : [node.material];
        for (const material of materials) {
          if ('envMapIntensity' in material) material.envMapIntensity = 0.65;
        }
      }
    });

    return { object, animations: source.animations };
  }

  function populateWorld(parent) {
    const placed = [];
    const add = (key, x, z, options = {}) => {
      const item = create(key, { x, z, ...options });
      if (!item) return null;
      item.object.userData.assetKey = key;
      parent.add(item.object);
      placed.push(item.object);
      return item.object;
    };

    // A compact, hand-placed set of landmarks: enough to change the skyline
    // without downloading or drawing hundreds of large models on iPad.
    add('cabin', -47, -35, { scale: 0.62, rotation: 0.35 });
    add('cabin', 62, 43, { scale: 0.48, rotation: -1.05 });
    add('ambulance', 37, -42, { scale: 1.15, rotation: 0.62 });
    // CC0 industrial outskirts: recognizable landmarks, not a wall of repeated primitives.
    add('industrialA', -66, -47, { scale: 0.78, rotation: 0.28 });
    add('industrialB', 68, -58, { scale: 0.72, rotation: -0.82 });
    add('garbageTruck', 48, -48, { scale: 0.9, rotation: -0.6 });
    add('firetruck', -54, 57, { scale: 0.82, rotation: 1.2 });
    add('supplyCrate', 11, 15, { scale: 0.72, rotation: 0.24 });
    add('supplyCrate', -14, 22, { scale: 0.62, rotation: -0.38 });
    add('foodCan', 8.8, 13.7, { scale: 0.85, rotation: 0.2 });
    add('foodCan', -12.2, 20.5, { scale: 0.78, rotation: 1.1 });
    add('tent', 8, 11, { scale: 1.05, rotation: -0.4 });
    add('tent', -12, 17, { scale: 0.88, rotation: 1.1 });

    const trees = [
      [-36, -22, 'broadleaf', 0.77], [-25, 39, 'broadleaf', 0.72],
      [48, 19, 'broadleaf', 0.82], [72, -25, 'broadleaf', 0.72],
      [-69, 52, 'pine', 0.68], [12, 65, 'pine', 0.72],
      [72, 62, 'pine', 0.68], [-73, -28, 'deadTree', 1.0],
      [53, -67, 'deadTree', 1.05], [-56, -63, 'deadTree', 0.92]
    ];
    for (const [x, z, key, scale] of trees) add(key, x, z, { scale, rotation: (x * 0.17 + z * 0.09) % 6.28 });

    const undergrowth = [
      [-43,-28],[-40,-22],[-31,45],[-24,49],[44,25],[52,24],[67,-31],
      [68,-24],[-63,47],[-59,55],[15,60],[19,58]
    ];
    for (let i = 0; i < undergrowth.length; i++) {
      const [x, z] = undergrowth[i];
      add(i % 4 === 0 ? 'rock' : 'bush', x, z, { scale: i % 4 === 0 ? 0.38 : 0.9, rotation: i * 0.73 });
    }

    const barrels = [[10,14],[6,13],[-15,18],[-10,20],[39,-39],[35,-38],[64,40],[59,45]];
    // Short fence runs frame the abandoned camps without creating heavy collision geometry.
    for (let i = 0; i < 5; i++) {
      add('fence', 15 + i * 2.2, 17.5, { scale: 0.72, rotation: 0 });
      if (i < 3) add('fence', -18, 22 + i * 2.1, { scale: 0.72, rotation: Math.PI / 2 });
    }

    for (let i = 0; i < barrels.length; i++) {
      const [x, z] = barrels[i];
      add('barrel', x, z, { scale: 0.9 + (i % 3) * 0.12, rotation: i * 0.91 });
    }

    return { count: placed.length, objects: placed };
  }

  return {
    create,
    populateWorld,
    has: key => loaded.has(key),
    keys: [...loaded.keys()],
    failures,
    animationClips: key => loaded.get(key)?.animations || []
  };
}
