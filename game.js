
import * as THREE from "three";

// ============================================
// WILDLANDS - MAIN GAME ENGINE
// ============================================

const $ = id => document.getElementById(id);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x83d9ee);
scene.fog = new THREE.Fog(0x83d9ee, 65, 180);

const camera = new THREE.PerspectiveCamera(
  70, innerWidth / innerHeight, 0.1, 300
);

const renderer = new THREE.WebGLRenderer({
  antialias: true
});

renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

document.body.appendChild(renderer.domElement);

// ============================================
// ERROR DISPLAY
// ============================================

window.addEventListener("error", e => {
  $("error").style.display = "block";
  $("error").textContent =
    "GAME ERROR:\n" + e.message + "\n" + e.filename;
});

window.addEventListener("unhandledrejection", e => {
  $("error").style.display = "block";
  $("error").textContent = "GAME ERROR:\n" + e.reason;
});

// ============================================
// RANDOM WORLD SEED
// ============================================

const SEED = Math.floor(Math.random() * 999999999);

let randomState = SEED;

function random() {
  randomState = (randomState * 1664525 + 1013904223) >>> 0;
  return randomState / 4294967296;
}

function randomRange(min, max) {
  return min + random() * (max - min);
}

$("seedDisplay").textContent = "WORLD SEED: " + SEED;

// ============================================
// LIGHTING
// ============================================

const skyLight = new THREE.HemisphereLight(
  0xbceeff, 0x456039, 1.7
);

scene.add(skyLight);

const sun = new THREE.DirectionalLight(
  0xffe3ae, 2.3
);

sun.position.set(-40, 70, 30);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);

sun.shadow.camera.left = -100;
sun.shadow.camera.right = 100;
sun.shadow.camera.top = 100;
sun.shadow.camera.bottom = -100;

scene.add(sun);

// Materials
const mat = color => new THREE.MeshStandardMaterial({
  color,
  roughness: 1
});

const grassMat = mat(0x54a94d);
const sandMat = mat(0xe7cf8e);
const trunkMat = mat(0x82502e);
const leafMat = mat(0x278447);
const rockMat = mat(0x89949b);
const goldMat = mat(0xffcf55);

// ============================================
// TERRAIN GENERATION
// ============================================

const ISLAND_RADIUS = 82;
const MAP_SIZE = 200;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function smoothStep(t) {
  return t * t * (3 - 2 * t);
}

function terrainHeight(x, z) {

  const distance = Math.sqrt(x * x + z * z);

  const edge = clamp(
    (ISLAND_RADIUS - distance) / 17,
    0, 1
  );

  const fade = smoothStep(edge);

  const hills =
    2.8 +
    Math.sin(x * 0.075) * 1.5 +
    Math.cos(z * 0.09) * 1.3 +
    Math.sin((x + z) * 0.15) * 0.8 +
    Math.cos((x - z) * 0.12) * 0.5;

  return -2.1 + fade * (2.8 + hills);
}

function createTerrain() {

  const segments = 150;

  const positions = [];
  const colors = [];
  const indices = [];

  const color = new THREE.Color();

  for (let z = 0; z <= segments; z++) {

    for (let x = 0; x <= segments; x++) {

      const wx = (x / segments - 0.5) * MAP_SIZE;
      const wz = (z / segments - 0.5) * MAP_SIZE;

      const h = terrainHeight(wx, wz);

      positions.push(wx, h, wz);

      if (h < 1.2) {
        color.setHex(0xe5cf91);
      } else if (h > 6) {
        color.setHex(0x858f83);
      } else {
        const variation = Math.sin(wx * 0.3 + wz) * 0.04;
        color.setRGB(
          0.22 + variation,
          0.48 + variation,
          0.17 + variation
        );
      }

      colors.push(color.r, color.g, color.b);
    }
  }

  for (let z = 0; z < segments; z++) {
    for (let x = 0; x < segments; x++) {

      const a = z * (segments + 1) + x;
      const b = a + 1;
      const c = a + segments + 1;
      const d = c + 1;

      indices.push(a, c, b, b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();

  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3)
  );

  geometry.setAttribute(
    "color",
    new THREE.Float32BufferAttribute(colors, 3)
  );

  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const terrain = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 1
    })
  );

  terrain.receiveShadow = true;
  terrain.castShadow = true;

  scene.add(terrain);
}

createTerrain();

// ============================================
// OCEAN
// ============================================

const ocean = new THREE.Mesh(
  new THREE.PlaneGeometry(400, 400),
  new THREE.MeshStandardMaterial({
    color: 0x138ebc,
    roughness: 0.3,
    metalness: 0.1
  })
);

ocean.rotation.x = -Math.PI / 2;
ocean.position.y = -0.25;

scene.add(ocean);

// ============================================
// WORLD OBJECTS
// ============================================

const resourceNodes = [];
const chests = [];
const campfires = [];
const enemies = [];

function randomPosition(min = 10, max = 70) {

  for (let i = 0; i < 100; i++) {

    const angle = random() * Math.PI * 2;
    const radius = randomRange(min, max);

    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;

    if (terrainHeight(x, z) > 0.9) {
      return { x, z };
    }
  }

  return { x: 0, z: 0 };
}

// ============================================
// TREES
// ============================================

function createTree(x, z) {

  const tree = new THREE.Group();

  tree.position.set(x, terrainHeight(x, z), z);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.5, 3.5, 8),
    trunkMat
  );

  trunk.position.y = 1.75;
  trunk.castShadow = true;
  tree.add(trunk);

  for (let i = 0; i < 3; i++) {

    const leaves = new THREE.Mesh(
      new THREE.ConeGeometry(2.4 - i * 0.3, 3, 8),
      leafMat
    );

    leaves.position.y = 3.5 + i * 1.1;
    leaves.rotation.y = i * 0.5;
    leaves.castShadow = true;

    tree.add(leaves);
  }

  tree.userData = {
    kind: "wood",
    amount: Math.floor(randomRange(3, 6))
  };

  scene.add(tree);
  resourceNodes.push(tree);
}

// ============================================
// STONE NODES
// ============================================

function createStone(x, z) {

  const rock = new THREE.Group();

  rock.position.set(x, terrainHeight(x, z), z);

  for (let i = 0; i < 3; i++) {

    const stone = new THREE.Mesh(
      new THREE.DodecahedronGeometry(
        randomRange(0.5, 0.9)
      ),
      rockMat
    );

    stone.position.set(
      randomRange(-0.6, 0.6),
      randomRange(0.3, 0.7),
      randomRange(-0.5, 0.5)
    );

    stone.castShadow = true;
    rock.add(stone);
  }

  rock.userData = {
    kind: "stone",
    amount: Math.floor(randomRange(2, 5))
  };

  scene.add(rock);
  resourceNodes.push(rock);
}

// ============================================
// BERRY BUSHES
// ============================================

function createBerryBush(x, z) {

  const bush = new THREE.Group();

  bush.position.set(x, terrainHeight(x, z), z);

  for (let i = 0; i < 5; i++) {

    const leaf = new THREE.Mesh(
      new THREE.SphereGeometry(0.6, 9, 8),
      leafMat
    );

    leaf.position.set(
      randomRange(-0.5, 0.5),
      randomRange(0.4, 0.8),
      randomRange(-0.5, 0.5)
    );

    bush.add(leaf);
  }

  const berryMaterial = mat(0x9a42d1);

  for (let i = 0; i < 5; i++) {

    const berry = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 10, 8),
      berryMaterial
    );

    berry.position.set(
      randomRange(-0.6, 0.6),
      randomRange(0.5, 1),
      randomRange(-0.6, 0.6)
    );

    bush.add(berry);
  }

  bush.userData = {
    kind: "berries",
    amount: 3
  };

  scene.add(bush);
  resourceNodes.push(bush);
}

// ============================================
// TREASURE CHESTS
// ============================================

function createChest(x, z) {

  const chest = new THREE.Group();

  chest.position.set(x, terrainHeight(x, z), z);

  const box = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 0.85, 0.9),
    mat(0x89502c)
  );

  box.position.y = 0.45;
  box.castShadow = true;
  chest.add(box);

  const lid = new THREE.Mesh(
    new THREE.BoxGeometry(1.35, 0.25, 0.95),
    goldMat
  );

  lid.position.y = 0.98;
  chest.add(lid);

  const lock = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.3, 0.12),
    goldMat
  );

  lock.position.set(0, 0.65, 0.5);
  chest.add(lock);

  const glow = new THREE.PointLight(0xffc85a, 1.5, 5);
  glow.position.y = 1.5;
  chest.add(glow);

  chest.userData.opened = false;

  scene.add(chest);
  chests.push(chest);
}

// ============================================
// GENERATE RANDOM WORLD
// ============================================

for (let i = 0; i < 42; i++) {
  const p = randomPosition();
  createTree(p.x, p.z);
}

for (let i = 0; i < 30; i++) {
  const p = randomPosition();
  createStone(p.x, p.z);
}

for (let i = 0; i < 20; i++) {
  const p = randomPosition();
  createBerryBush(p.x, p.z);
}

for (let i = 0; i < 9; i++) {
  const p = randomPosition(15, 65);
  createChest(p.x, p.z);
}

// ============================================
// PLAYER
// ============================================

const player = new THREE.Group();
scene.add(player);

const skin = mat(0xffc18c);
const shirt = mat(0x3286ce);
const pants = mat(0x34465d);
const dark = mat(0x26313a);

const body = new THREE.Mesh(
  new THREE.CapsuleGeometry(0.42, 0.8, 4, 8),
  shirt
);

body.position.y = 1.35;
body.castShadow = true;
player.add(body);

const head = new THREE.Mesh(
  new THREE.SphereGeometry(0.39, 16, 12),
  skin
);

head.position.y = 2.35;
head.castShadow = true;
player.add(head);

const hair = new THREE.Mesh(
  new THREE.SphereGeometry(
    0.4, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55
  ),
  dark
);

hair.position.y = 2.5;
player.add(hair);

const eyes = new THREE.MeshBasicMaterial({
  color: 0x17202a
});

for (const x of [-0.14, 0.14]) {
  const eye = new THREE.Mesh(
    new THREE.SphereGeometry(0.045, 8, 8),
    eyes
  );

  eye.position.set(x, 2.36, 0.34);
  player.add(eye);
}

const legs = [];

for (const x of [-0.22, 0.22]) {

  const leg = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.15, 0.65, 4, 8),
    pants
  );

  leg.position.set(x, 0.48, 0);
  leg.castShadow = true;

  player.add(leg);
  legs.push(leg);
}

const arms = [];

for (const x of [-0.52, 0.52]) {

  const arm = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.13, 0.62, 4, 8),
    skin
  );

  arm.position.set(x, 1.35, 0);
  arm.castShadow = true;

  player.add(arm);
  arms.push(arm);
}

player.position.set(0, terrainHeight(0, 0), 0);

// ============================================
// PLAYER VARIABLES
// ============================================

const inventory = {
  wood: 0,
  stone: 0,
  berries: 0
};

let health = 100;
let hunger = 100;

let elapsed = 0;
let gameStarted = false;
let gameOver = false;

let yaw = 0;
let pitch = 0.15;

let verticalSpeed = 0;
let jumpHeight = 0;
let grounded = true;

const keys = {};

let messageTimer = 0;
let pulseCooldown = 0;
let damageCooldown = 0;
let isNight = false;

// ============================================
// MESSAGES
// ============================================

function message(text) {

  $("message").textContent = text;
  messageTimer = 3;
}

// ============================================
// UI UPDATES
// ============================================

function updateUI() {

  $("healthFill").style.width = health + "%";
  $("hungerFill").style.width = hunger + "%";

  $("healthText").textContent = Math.ceil(health);
  $("hungerText").textContent = Math.ceil(hunger);

  $("wood").textContent = inventory.wood;
  $("stone").textContent = inventory.stone;
  $("berries").textContent = inventory.berries;

  const day = Math.floor(elapsed / 180) + 1;

  $("dayNumber").textContent = day;
}

// ============================================
// NEAREST OBJECT
// ============================================

function nearestObject() {

  let best = null;
  let bestDistance = 4.5;

  for (const object of resourceNodes) {

    if (!object.parent) continue;

    const distance = object.position.distanceTo(player.position);

    if (distance < bestDistance) {
      best = object;
      bestDistance = distance;
    }
  }

  for (const chest of chests) {

    if (!chest.parent || chest.userData.opened) continue;

    const distance = chest.position.distanceTo(player.position);

    if (distance < bestDistance) {
      best = chest;
      bestDistance = distance;
    }
  }

  return best;
}

// ============================================
// COLLECT RESOURCES
// ============================================

function collect() {

  const object = nearestObject();

  if (!object) {
    message("Nothing nearby to collect.");
    return;
  }

  if (object.userData.kind) {

    const kind = object.userData.kind;
    const amount = object.userData.amount;

    inventory[kind] += amount;

    scene.remove(object);

    message("Collected " + amount + " " + kind + "!");

    updateUI();
    return;
  }

  if (object.userData.opened !== undefined) {

    object.userData.opened = true;

    const loot = Math.floor(random() * 4);

    if (loot === 0) {
      inventory.wood += 8;
      message("Treasure! Found 8 wood!");
    }

    if (loot === 1) {
      inventory.stone += 7;
      message("Treasure! Found 7 stone!");
    }

    if (loot === 2) {
      inventory.berries += 6;
      message("Treasure! Found 6 berries!");
    }

    if (loot === 3) {
      health = Math.min(100, health + 25);
      message("Magic treasure! Restored health!");
    }

    scene.remove(object);

    updateUI();
  }
}

// ============================================
// EATING
// ============================================

function eat() {

  if (inventory.berries <= 0) {
    message("You have no berries!");
    return;
  }

  if (hunger >= 100) {
    message("You aren't hungry!");
    return;
  }

  inventory.berries--;

  hunger = Math.min(100, hunger + 30);

  message("You ate some berries.");

  updateUI();
}

// ============================================
// CAMPFIRE BUILDING
// ============================================

function buildCampfire() {

  if (inventory.wood < 4 || inventory.stone < 3) {
    message("You need 4 wood and 3 stone.");
    return;
  }

  inventory.wood -= 4;
  inventory.stone -= 3;

  const x = player.position.x + Math.sin(yaw) * 3;
  const z = player.position.z - Math.cos(yaw) * 3;

  const fire = new THREE.Group();

  fire.position.set(x, terrainHeight(x, z), z);

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1.1, 0.25, 10),
    trunkMat
  );

  base.position.y = 0.15;
  fire.add(base);

  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.55, 1.4, 8),
    new THREE.MeshBasicMaterial({
      color: 0xff8c32
    })
  );

  flame.position.y = 0.9;
  fire.add(flame);

  const light = new THREE.PointLight(0xff8c32, 3, 15);
  light.position.y = 1.5;
  fire.add(light);

  fire.userData.light = light;
  fire.userData.flame = flame;

  scene.add(fire);
  campfires.push(fire);

  message("Campfire built! Its light protects nearby ground.");

  updateUI();
}

// ============================================
// SHELTER BUILDING
// ============================================

function buildShelter() {

  if (inventory.wood < 8 || inventory.stone < 2) {
    message("You need 8 wood and 2 stone.");
    return;
  }

  inventory.wood -= 8;
  inventory.stone -= 2;

  const x = player.position.x + Math.sin(yaw) * 4;
  const z = player.position.z - Math.cos(yaw) * 4;

  const shelter = new THREE.Group();

  shelter.position.set(x, terrainHeight(x, z), z);

  const wood = trunkMat;

  // Four wooden posts
  for (const px of [-1.8, 1.8]) {
    for (const pz of [-1.8, 1.8]) {

      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.25, 3.3, 0.25),
        wood
      );

      post.position.set(px, 1.65, pz);
      post.castShadow = true;

      shelter.add(post);
    }
  }

  // Roof
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(3, 2, 4),
    mat(0x9a6438)
  );

  roof.position.y = 4;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;

  shelter.add(roof);

  scene.add(shelter);

  message("Shelter built!");

  updateUI();
}

// ============================================
// NIGHT CREATURES
// ============================================

const enemyMat = mat(0x6541a0);
const enemyEyeMat = new THREE.MeshBasicMaterial({
  color: 0xffe5a0
});

function createEnemy() {

  const p = randomPosition(45, 70);

  const enemy = new THREE.Group();

  enemy.position.set(
    p.x,
    terrainHeight(p.x, p.z),
    p.z
  );

  const body = new THREE.Mesh(
    new THREE.SphereGeometry(0.85, 14, 12),
    enemyMat
  );

  body.position.y = 0.85;
  body.scale.y = 1.1;
  body.castShadow = true;
  enemy.add(body);

  for (const x of [-0.25, 0.25]) {

    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 8, 8),
      enemyEyeMat
    );

    eye.position.set(x, 1, 0.72);
    enemy.add(eye);
  }

  enemy.userData = {
    attackTimer: 0,
    phase: random() * 6
  };

  scene.add(enemy);
  enemies.push(enemy);
}

function spawnNightWave() {

  const count = Math.min(3 + Math.floor(elapsed / 180), 8);

  for (let i = 0; i < count; i++) {
    createEnemy();
  }

  message("🌙 NIGHT HAS FALLEN! Stay alert!");
}

function clearEnemies() {

  for (const enemy of enemies) {
    scene.remove(enemy);
  }

  enemies.length = 0;
}

// ============================================
// LIGHT PULSE - DEFENSIVE ABILITY
// ============================================

function lightPulse() {

  if (!gameStarted) return;

  if (pulseCooldown > 0) {
    message("Light pulse is recharging!");
    return;
  }

  pulseCooldown = 5;

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.5, 1, 48),
    new THREE.MeshBasicMaterial({
      color: 0xffe9a1,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide
    })
  );

  ring.rotation.x = -Math.PI / 2;
  ring.position.set(
    player.position.x,
    player.position.y + 0.1,
    player.position.z
  );

  scene.add(ring);

  let pulseAge = 0;

  const pulse = { ring, update(dt) {

    pulseAge += dt;

    const size = 1 + pulseAge * 7;

    ring.scale.set(size, size, size);
    ring.material.opacity = Math.max(0, 1 - pulseAge / 0.8);

    if (pulseAge > 0.8) {
      scene.remove(ring);
      return false;
    }

    return true;
  }};

  pulses.push(pulse);

  for (const enemy of enemies) {

    const distance = enemy.position.distanceTo(player.position);

    if (distance < 12) {

      const direction = new THREE.Vector3()
        .subVectors(enemy.position, player.position)
        .setY(0)
        .normalize();

      enemy.position.addScaledVector(direction, 9);
    }
  }

  message("✨ Light pulse activated!");
}

const pulses = [];

// ============================================
// ENEMY MOVEMENT
// ============================================

function updateEnemies(dt) {

  for (const enemy of enemies) {

    const dx = player.position.x - enemy.position.x;
    const dz = player.position.z - enemy.position.z;

    const distance = Math.hypot(dx, dz);

    // Campfires create a protective area.
    let protectedByFire = false;

    for (const fire of campfires) {
      if (enemy.position.distanceTo(fire.position) < 8) {
        protectedByFire = true;
        break;
      }
    }

    if (distance > 2 && !protectedByFire) {

      const speed = 2.1 + Math.min(elapsed / 500, 1.5);

      enemy.position.x += dx / distance * speed * dt;
      enemy.position.z += dz / distance * speed * dt;
    }

    if (protectedByFire && distance < 10) {

      enemy.position.x -= dx / Math.max(distance, 0.1) * dt * 3;
      enemy.position.z -= dz / Math.max(distance, 0.1) * dt * 3;
    }

    enemy.position.y =
      terrainHeight(enemy.position.x, enemy.position.z) +
      Math.sin(elapsed * 4 + enemy.userData.phase) * 0.12;

    enemy.rotation.y = Math.atan2(dx, dz);

    if (distance < 2.1 && !protectedByFire) {

      enemy.userData.attackTimer -= dt;

      if (enemy.userData.attackTimer <= 0) {

        health = Math.max(0, health - 9);

        enemy.userData.attackTimer = 1.1;

        message("A shadow creature touched you!");
      }
    }
  }
}

// ============================================
// DAY AND NIGHT
// ============================================

const dayColor = new THREE.Color(0x83d9ee);
const nightColor = new THREE.Color(0x111b39);

const dayFog = new THREE.Color(0x83d9ee);
const nightFog = new THREE.Color(0x111b39);

function updateDayNight() {

  const phase = elapsed % 180;

  const night = phase >= 110;

  if (night !== isNight) {

    isNight = night;

    if (isNight) {
      spawnNightWave();
    } else {
      clearEnemies();
      message("☀️ A new day begins! Gather supplies.");
    }
  }

  const nightAmount = isNight
    ? clamp((phase - 110) / 12, 0, 1)
    : clamp((110 - phase) / 12, 0, 1);

  const blend = isNight
    ? nightAmount
    : 1 - nightAmount;

  scene.background.copy(nightColor).lerp(dayColor, blend);
  scene.fog.color.copy(nightFog).lerp(dayFog, blend);

  sun.intensity = 0.25 + blend * 2.1;
  skyLight.intensity = 0.35 + blend * 1.4;

  sun.position.set(
    Math.cos(phase / 180 * Math.PI * 2) * 50,
    10 + blend * 65,
    30
  );

  $("timeOfDay").textContent =
    isNight ? "🌙 NIGHTTIME" : "☀️ DAYTIME";
}

// ============================================
// PLAYER MOVEMENT
// ============================================

function movePlayer(dt) {

  const forward =
    (keys["w"] ? 1 : 0) -
    (keys["s"] ? 1 : 0);

  const side =
    (keys["d"] ? 1 : 0) -
    (keys["a"] ? 1 : 0);

  const moving = forward !== 0 || side !== 0;

  if (moving) {

    const direction = new THREE.Vector3(
      side * Math.cos(yaw) + forward * Math.sin(yaw),
      0,
      side * Math.sin(yaw) - forward * Math.cos(yaw)
    ).normalize();

    const speed = keys["shift"] ? 10 : 6;

    player.position.x += direction.x * speed * dt;
    player.position.z += direction.z * speed * dt;

    player.rotation.y = Math.atan2(
      -direction.x,
      -direction.z
    );

    const swing = Math.sin(elapsed * 12) * 0.45;

    legs[0].rotation.x = swing;
    legs[1].rotation.x = -swing;

    arms[0].rotation.x = -swing * 0.7;
    arms[1].rotation.x = swing * 0.7;

  } else {

    legs.forEach(l => l.rotation.x = 0);
    arms.forEach(a => a.rotation.x = 0);
  }

  // Keep the player on the island.
  const distance = Math.hypot(
    player.position.x,
    player.position.z
  );

  if (distance > 78) {

    player.position.x *= 78 / distance;
    player.position.z *= 78 / distance;
  }

  // Jumping
  if (!grounded) {

    verticalSpeed -= 20 * dt;
    jumpHeight += verticalSpeed * dt;

    if (jumpHeight <= 0) {
      jumpHeight = 0;
      verticalSpeed = 0;
      grounded = true;
    }
  }

  player.position.y =
    terrainHeight(player.position.x, player.position.z) +
    jumpHeight;
}

// ============================================
// CAMERA
// ============================================

function updateCamera() {

  const target = new THREE.Vector3(
    player.position.x,
    player.position.y + jumpHeight + 1.6,
    player.position.z
  );

  const offset = new THREE.Vector3(
    Math.sin(yaw) * 8,
    4 + pitch * 3,
    Math.cos(yaw) * 8
  );

  camera.position.copy(target).add(offset);
  camera.lookAt(target);
}

// ============================================
// INTERACTION PROMPT
// ============================================

function updateTarget() {

  const object = nearestObject();

  if (!object) {
    $("target").textContent = "Explore the island";
    return;
  }

  if (object.userData.kind) {
    $("target").textContent =
      "Press E to collect " + object.userData.kind;
  } else {
    $("target").textContent = "Press E to open treasure chest";
  }
}

// ============================================
// SURVIVAL
// ============================================

function updateSurvival(dt) {

  hunger = Math.max(0, hunger - dt * 0.24);

  if (hunger <= 0) {
    health = Math.max(0, health - dt * 2);
  }

  pulseCooldown = Math.max(0, pulseCooldown - dt);

  if (health <= 0) {
    endGame();
  }
}

function endGame() {

  gameStarted = false;
  gameOver = true;

  document.exitPointerLock?.();

  $("hud").style.display = "none";
  $("menu").style.display = "flex";

  $("menu").querySelector("h1").textContent =
    "YOUR JOURNEY ENDED";

  $("menu").querySelector(".menu-info").textContent =
    "You survived for " + Math.floor(elapsed) +
    " seconds. You reached day " +
    (Math.floor(elapsed / 180) + 1) + ".";

  $("startButton").textContent = "GENERATE NEW WORLD";
}

// ============================================
// CRAFTING UI
// ============================================

function toggleCraft() {
  const panel = $("craftPanel");
  const opening = panel.style.display === "none";

  panel.style.display = opening ? "block" : "none";

  if (opening) {
    document.exitPointerLock?.();
  } else {
    renderer.domElement.requestPointerLock?.();
  }
}

$("craftButton").addEventListener("click", toggleCraft);

$("closeCraft").addEventListener("click", () => {
  $("craftPanel").style.display = "none";
});

$("craftFire").addEventListener("click", () => {
  buildCampfire();
});

$("craftShelter").addEventListener("click", () => {
  buildShelter();
});

$("eatButton").addEventListener("click", eat);

// ============================================
// INPUT
// ============================================

window.addEventListener("keydown", event => {

  const key = event.key.toLowerCase();

  keys[key] = true;

  if (event.code === "Space") {

    event.preventDefault();

    if (gameStarted && grounded) {
      verticalSpeed = 8;
      grounded = false;
    }
  }

  if (event.repeat || !gameStarted) return;

  if (key === "e") collect();
  if (key === "f") eat();
  if (key === "q") lightPulse();
  if (key === "c") toggleCraft();
});

window.addEventListener("keyup", event => {
  keys[event.key.toLowerCase()] = false;
});

// Mouse camera
renderer.domElement.addEventListener("click", () => {

  if (gameStarted) {
    renderer.domElement.requestPointerLock?.();
  }
});

document.addEventListener("mousemove", event => {

  if (document.pointerLockElement === renderer.domElement) {

    yaw -= event.movementX * 0.0025;
    pitch = clamp(
      pitch + event.movementY * 0.0015,
      -0.3, 0.6
    );
  }
});

// ============================================
// START GAME
// ============================================

$("startButton").addEventListener("click", () => {

  if (gameOver) {
    location.reload();
    return;
  }

  gameStarted = true;

  $("menu").style.display = "none";
  $("hud").style.display = "block";

  renderer.domElement.requestPointerLock?.();

  message("Welcome to Wildlands. Gather resources before night!");
});

// ============================================
// MAIN LOOP
// ============================================

const clock = new THREE.Clock();

function animate() {

  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.04);

  if (gameStarted) {

    elapsed += dt;

    movePlayer(dt);
    updateSurvival(dt);
    updateDayNight();
    updateEnemies(dt);
    updateCamera();
    updateTarget();

    // Campfire flickering
    for (const fire of campfires) {

      fire.userData.light.intensity =
        2.5 + Math.sin(elapsed * 12) * 0.6;

      fire.userData.flame.scale.y =
        1 + Math.sin(elapsed * 15) * 0.12;
    }

    // Light pulse animation
    for (let i = pulses.length - 1; i >= 0; i--) {

      if (!pulses[i].update(dt)) {
        pulses.splice(i, 1);
      }
    }

    if (messageTimer > 0) {

      messageTimer -= dt;

      if (messageTimer <= 0) {
        $("message").textContent = "";
      }
    }

    updateUI();

  } else if (!gameOver) {

    camera.position.set(
      Math.sin(clock.elapsedTime * 0.1) * 16,
      12,
      20
    );

    camera.lookAt(0, 2, 0);
  }

  ocean.position.z = Math.sin(clock.elapsedTime * 0.3) * 0.3;

  renderer.render(scene, camera);
}

// ============================================
// RESIZE
// ============================================

window.addEventListener("resize", () => {

  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();

  renderer.setSize(innerWidth, innerHeight);
});

// READY
$("loadingText").textContent = "World generated! Ready to explore.";

animate();
