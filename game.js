
import * as THREE from "three";

// ==================================
// GAME SETUP
// ==================================

const scene = new THREE.Scene();

scene.background = new THREE.Color(0x83d8f0);
scene.fog = new THREE.Fog(0x83d8f0, 45, 130);

const camera = new THREE.PerspectiveCamera(
  70,
  window.innerWidth / window.innerHeight,
  0.1,
  300
);

const renderer = new THREE.WebGLRenderer({
  antialias: true
});

renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

document.body.appendChild(renderer.domElement);

// ==================================
// LIGHTING
// ==================================

const skyLight = new THREE.HemisphereLight(
  0xffffff,
  0x56834b,
  2
);

scene.add(skyLight);

const sun = new THREE.DirectionalLight(0xffffff, 2);

sun.position.set(-30, 50, 30);
sun.castShadow = true;

scene.add(sun);

// ==================================
// MATERIALS
// ==================================

function material(color) {
  return new THREE.MeshStandardMaterial({
    color: color,
    roughness: 1
  });
}

const grassMat = material(0x55ad4e);
const sandMat = material(0xe7d095);
const woodMat = material(0x86502c);
const leafMat = material(0x238747);
const rockMat = material(0x858b91);

// ==================================
// OCEAN
// ==================================

const ocean = new THREE.Mesh(
  new THREE.PlaneGeometry(300, 300),
  new THREE.MeshStandardMaterial({
    color: 0x168fc4,
    roughness: 0.3
  })
);

ocean.rotation.x = -Math.PI / 2;
ocean.position.y = -0.35;

scene.add(ocean);

// ==================================
// ISLAND
// ==================================

const beach = new THREE.Mesh(
  new THREE.CylinderGeometry(43, 43, 1, 80),
  sandMat
);

beach.position.y = -0.1;
beach.receiveShadow = true;
scene.add(beach);

const grass = new THREE.Mesh(
  new THREE.CylinderGeometry(32, 32, 0.25, 80),
  grassMat
);

grass.position.y = 0.5;
grass.receiveShadow = true;
scene.add(grass);

// ==================================
// TREES
// ==================================

function createTree(x, z, scale = 1) {

  const tree = new THREE.Group();

  tree.position.set(x, 0.55, z);
  tree.scale.setScalar(scale);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.45, 3, 8),
    woodMat
  );

  trunk.position.y = 1.5;
  trunk.castShadow = true;

  tree.add(trunk);

  for (let i = 0; i < 3; i++) {

    const leaves = new THREE.Mesh(
      new THREE.ConeGeometry(2.2 - i * 0.25, 2.8, 8),
      leafMat
    );

    leaves.position.y = 3 + i * 1.2;
    leaves.castShadow = true;

    tree.add(leaves);
  }

  scene.add(tree);
}

for (let i = 0; i < 38; i++) {

  const angle = Math.random() * Math.PI * 2;
  const radius = 9 + Math.random() * 24;

  createTree(
    Math.cos(angle) * radius,
    Math.sin(angle) * radius,
    0.8 + Math.random() * 0.5
  );
}

// ==================================
// ROCKS
// ==================================

function createRock(x, z) {

  const rock = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.8, 0),
    rockMat
  );

  rock.position.set(x, 0.9, z);
  rock.scale.set(1.3, 0.8, 1);
  rock.castShadow = true;

  scene.add(rock);
}

for (let i = 0; i < 25; i++) {

  const angle = Math.random() * Math.PI * 2;
  const radius = 6 + Math.random() * 29;

  createRock(
    Math.cos(angle) * radius,
    Math.sin(angle) * radius
  );
}

// ==================================
// PLAYER
// ==================================

const player = new THREE.Group();

scene.add(player);

const skinMat = material(0xffc18b);
const shirtMat = material(0x2879d0);
const pantsMat = material(0x28394f);

const body = new THREE.Mesh(
  new THREE.CapsuleGeometry(0.4, 0.75, 4, 8),
  shirtMat
);

body.position.y = 1.2;
player.add(body);

const head = new THREE.Mesh(
  new THREE.SphereGeometry(0.38, 16, 12),
  skinMat
);

head.position.y = 2.15;
player.add(head);

const legs = [];

for (const x of [-0.2, 0.2]) {

  const leg = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.14, 0.6, 4, 8),
    pantsMat
  );

  leg.position.set(x, 0.45, 0);

  player.add(leg);
  legs.push(leg);
}

const arms = [];

for (const x of [-0.48, 0.48]) {

  const arm = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.12, 0.55, 4, 8),
    skinMat
  );

  arm.position.set(x, 1.25, 0);

  player.add(arm);
  arms.push(arm);
}

player.position.set(0, 0.65, 0);

// ==================================
// COLLECTABLE ITEMS
// ==================================

const pickups = [];

const inventory = {
  wood: 0,
  stone: 0,
  berries: 0
};

function createPickup(type, x, z) {

  const group = new THREE.Group();

  group.position.set(x, 0.6, z);

  let color = 0xb77b42;
  let geometry = new THREE.BoxGeometry(0.9, 0.3, 0.3);

  if (type === "stone") {
    color = 0x9ba3a9;
    geometry = new THREE.DodecahedronGeometry(0.4);
  }

  if (type === "berry") {
    color = 0x8739c9;
    geometry = new THREE.SphereGeometry(0.3, 12, 12);
  }

  const item = new THREE.Mesh(
    geometry,
    material(color)
  );

  item.castShadow = true;
  group.add(item);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.5, 0.035, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );

  ring.rotation.x = Math.PI / 2;
  ring.position.y = -0.4;

  group.add(ring);

  group.userData = {
    type: type,
    collected: false
  };

  scene.add(group);
  pickups.push(group);
}

function randomIslandPosition() {

  const angle = Math.random() * Math.PI * 2;
  const radius = 5 + Math.random() * 25;

  return {
    x: Math.cos(angle) * radius,
    z: Math.sin(angle) * radius
  };
}

for (let i = 0; i < 20; i++) {
  const p = randomIslandPosition();
  createPickup("wood", p.x, p.z);
}

for (let i = 0; i < 18; i++) {
  const p = randomIslandPosition();
  createPickup("stone", p.x, p.z);
}

for (let i = 0; i < 20; i++) {
  const p = randomIslandPosition();
  createPickup("berry", p.x, p.z);
}

// ==================================
// GAME VARIABLES
// ==================================

const keys = {};

let yaw = 0;
let pitch = 0.2;

let verticalSpeed = 0;
let grounded = true;

let health = 100;
let hunger = 100;
let elapsed = 0;

let gameStarted = false;
let gameOver = false;
let messageTimer = 0;

// ==================================
// USER INTERFACE
// ==================================

const $ = id => document.getElementById(id);

function showMessage(text) {
  $("message").textContent = text;
  messageTimer = 2.5;
}

function updateUI() {

  $("healthFill").style.width = health + "%";
  $("hungerFill").style.width = hunger + "%";

  $("wood").textContent = inventory.wood;
  $("stone").textContent = inventory.stone;
  $("berries").textContent = inventory.berries;

  const mins = Math.floor(elapsed / 60);
  const secs = Math.floor(elapsed % 60);

  $("timer").textContent =
    mins + ":" + String(secs).padStart(2, "0");
}

// ==================================
// COLLECT ITEMS
// ==================================

function collectItem() {

  let nearest = null;
  let nearestDistance = 3;

  for (const item of pickups) {

    if (item.userData.collected) continue;

    const distance = player.position.distanceTo(
      item.position
    );

    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearest = item;
    }
  }

  if (!nearest) {
    showMessage("No items nearby!");
    return;
  }

  const type = nearest.userData.type;

  inventory[type]++;
  nearest.userData.collected = true;

  scene.remove(nearest);

  showMessage("Collected " + type + "!");

  updateUI();
}

// ==================================
// EAT BERRIES
// ==================================

function eatBerry() {

  if (inventory.berries <= 0) {
    showMessage("You have no berries!");
    return;
  }

  if (hunger >= 100) {
    showMessage("You are not hungry!");
    return;
  }

  inventory.berries--;

  hunger = Math.min(100, hunger + 30);

  showMessage("You ate a berry!");

  updateUI();
}

// ==================================
// KEYBOARD CONTROLS
// ==================================

window.addEventListener("keydown", event => {

  keys[event.key.toLowerCase()] = true;

  if (event.code === "Space") {
    event.preventDefault();

    if (grounded && gameStarted) {
      verticalSpeed = 8;
      grounded = false;
    }
  }

  if (event.key.toLowerCase() === "e" && gameStarted) {
    collectItem();
  }

  if (event.key.toLowerCase() === "f" && gameStarted) {
    eatBerry();
  }
});

window.addEventListener("keyup", event => {
  keys[event.key.toLowerCase()] = false;
});

// ==================================
// MOUSE CAMERA
// ==================================

renderer.domElement.addEventListener("click", () => {

  if (gameStarted && document.pointerLockElement !== renderer.domElement) {
    renderer.domElement.requestPointerLock();
  }

});

document.addEventListener("mousemove", event => {

  if (document.pointerLockElement === renderer.domElement) {

    yaw -= event.movementX * 0.0025;

    pitch -= event.movementY * 0.0015;

    pitch = Math.max(-0.35, Math.min(0.65, pitch));
  }
});

// ==================================
// START GAME
// ==================================

$("startButton").addEventListener("click", () => {

  if (gameOver) {
    location.reload();
    return;
  }

  gameStarted = true;

  $("menu").style.display = "none";
  $("hud").style.display = "block";

  renderer.domElement.requestPointerLock?.();

  showMessage("Welcome! Explore and collect supplies.");
});

// ==================================
// CAMERA
// ==================================

function updateCamera() {

  const target = new THREE.Vector3(
    player.position.x,
    player.position.y + 1.6,
    player.position.z
  );

  const distance = 7;

  const offset = new THREE.Vector3(
    Math.sin(yaw) * distance,
    3 + pitch * 3,
    Math.cos(yaw) * distance
  );

  camera.position.copy(target).add(offset);

  camera.lookAt(target);
}

// ==================================
// PLAYER MOVEMENT
// ==================================

function movePlayer(dt) {

  const forward =
    (keys["w"] ? 1 : 0) -
    (keys["s"] ? 1 : 0);

  const sideways =
    (keys["d"] ? 1 : 0) -
    (keys["a"] ? 1 : 0);

  const moving = forward !== 0 || sideways !== 0;

  if (moving) {

    const direction = new THREE.Vector3(
      sideways,
      0,
      -forward
    );

    direction.normalize();
    direction.applyAxisAngle(
      new THREE.Vector3(0, 1, 0),
      yaw
    );

    const speed = keys["shift"] ? 10 : 6;

    player.position.addScaledVector(
      direction,
      speed * dt
    );

    player.rotation.y = Math.atan2(
      -direction.x,
      -direction.z
    );

    const swing = Math.sin(elapsed * 12) * 0.5;

    legs[0].rotation.x = swing;
    legs[1].rotation.x = -swing;

    arms[0].rotation.x = -swing;
    arms[1].rotation.x = swing;

  } else {

    legs.forEach(leg => leg.rotation.x = 0);
    arms.forEach(arm => arm.rotation.x = 0);
  }

  // Island boundary
  const radius = Math.hypot(
    player.position.x,
    player.position.z
  );

  if (radius > 40) {

    player.position.x *= 40 / radius;
    player.position.z *= 40 / radius;
  }

  // Jump physics
  verticalSpeed -= 20 * dt;

  player.position.y += verticalSpeed * dt;

  if (player.position.y <= 0.65) {

    player.position.y = 0.65;
    verticalSpeed = 0;
    grounded = true;
  }
}

// ==================================
// SURVIVAL SYSTEM
// ==================================

function updateSurvival(dt) {

  hunger = Math.max(0, hunger - dt * 0.35);

  if (hunger <= 0) {
    health = Math.max(0, health - dt * 2);
  }

  if (health <= 0) {

    gameStarted = false;
    gameOver = true;

    document.exitPointerLock?.();

    $("hud").style.display = "none";
    $("menu").style.display = "flex";

    $("menu").querySelector("h1").textContent =
      "🏝️ Game Over!";

    $("menu").querySelector("p").textContent =
      "You survived for " + Math.floor(elapsed) + " seconds!";

    $("startButton").textContent = "PLAY AGAIN";
  }
}

// ==================================
// MAIN GAME LOOP
// ==================================

const clock = new THREE.Clock();

function animate() {

  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.05);

  if (gameStarted) {

    elapsed += dt;

    movePlayer(dt);
    updateSurvival(dt);
    updateCamera();

    // Floating collectables
    for (const item of pickups) {

      if (!item.userData.collected) {
        item.rotation.y += dt;
        item.position.y =
          0.6 + Math.sin(elapsed * 2 + item.position.x) * 0.12;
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
      Math.sin(clock.elapsedTime * 0.15) * 13,
      8,
      16
    );

    camera.lookAt(0, 1, 0);
  }

  renderer.render(scene, camera);
}

animate();

// ==================================
// RESIZE
// ==================================

window.addEventListener("resize", () => {

  camera.aspect =
    window.innerWidth / window.innerHeight;

  camera.updateProjectionMatrix();

  renderer.setSize(
    window.innerWidth,
    window.innerHeight
  );
});

// Tell the HTML that the world is ready.
$("loadingText").textContent = "3D world loaded! Ready to play.";
