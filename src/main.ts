import { RenderState } from "./RenderState.ts";
import { updateBuffers } from "./systems/BufferUpdateSystem.ts";
import { prepareRendering } from "./systems/PrepareRenderSystem.ts";
import { render } from "./systems/RenderSystem.ts";
import { computeTransforms } from "./systems/TransformSystem.ts";
import { animate as animateScene, playAnimation} from "./systems/AnimationSystem.ts";
import { createBuffers, _createTransformBuffers } from "./systems/BufferInitSystem.ts";
import { GLTFParser } from "./parsers/GLTFParser.ts";
import { Camera } from "./components/Camera.ts";
import { computeSkins } from "./systems/SkinningSystem.ts";
import { Transform, TransformType } from "./components/Transform.ts";
import { Player } from "./components/Player.ts";
import { Zombie } from "./components/Zombie.ts";
import {movePlayer, updateCamera, aimPlayer, checkGameOver, swapWeapon, updatePlayerAnimation} from "./systems/PlayerSystem.ts";
import { updateZombies, moveZombies, zombieAttack } from "./systems/ZombieSystem.ts";
import { updateProjectiles, shoot } from "./systems/ProjectileSystem.ts";
import { CylinderHitbox } from "./components/CylinderHitbox.ts";
import { Light, LightType } from "./components/Light.ts";
import { Entity } from "./Entity.ts";
import { createCube } from "./Utils.js";
import { vec3, quat } from "gl-matrix";
import { Mesh } from "./components/Mesh.js";
import {resolvePlayerCollision, resolveZombieCollision} from "./systems/CollisionSystem.js";
import { createZombie, waveSpawning } from "./systems/ZombieSpawnSystem.js";
import { Wave } from "./data/Wave.js";
import { WeaponInventory, WEAPONS, type WeaponId } from "./components/WeaponInventory.js";
import { rollPickup, createPickup, updatePickups } from "./systems/PickupSystem.ts";

// ------ Create sample scene ------ //

const gltfParser = new GLTFParser();
/* const gltfContent = await fetch("data/demo_scene.gltf").then((r) => r.text());
gltfParser.setJson(gltfContent, 'data/');

const scene = await gltfParser.parseScene(0);
if (!scene) {
    throw Error("Could not get GLTF scene!");
}
console.log(scene);
const icosphere = scene.getEntityByName('Icosphere');
if (icosphere) {
    playAnimation(scene, icosphere, 'IkosferaAkcija');
}

const cylinder = scene.getEntityByName('Okostje');
if (cylinder) {
    playAnimation(scene, cylinder, 'OkostjeAkcija')
}*/

const gltfContent = await fetch("data/little_guy.gltf").then((r) => r.text());
gltfParser.setJson(gltfContent, 'data/');
const scene = await gltfParser.parseScene(0);
if (!scene) {
    throw Error("Could not get GLTF scene!");
}
console.log(scene);

const little_guy = scene.getEntityByName('Okostje');
scene.removeEntityTree(little_guy!);

const ground = scene.getEntityByName('Ravnina.004');
const groundTransform = ground?.getComponent(Transform);
if (groundTransform) {
    groundTransform.scale = [10, 1, 10];
}

const cameraEntity = scene.getEntitiesByComponent(Camera)[0];
const cameraTransform = cameraEntity?.getComponent(Transform);

//lucka
const lightEntity = new Entity;
lightEntity.name = "DirectionalLight"; //usmerjena (ni tocka oz spot)
lightEntity.addComponent(new Transform(TransformType.Free));

const directionalLight = new Light(LightType.Directional);
directionalLight.color = vec3.fromValues(1.0, 1.0, 1.0);
directionalLight.intensity = 1.0;
lightEntity.addComponent(directionalLight);
scene.addEntity(lightEntity);

//spreminjanje lastnosti luci "tocka", ki se importa iz gltf 
const importedLight = scene.getEntityByName("Točka")?.getComponent(Light);
if (importedLight) {
    importedLight.intensity = 1.0;
    importedLight.color = vec3.fromValues(1.0, 1.0, 1.0);
}

//nova luc:
const pointLightEntity = new Entity();
pointLightEntity.name = "PointLight";

const pointLightTransform = new Transform(TransformType.Free);
pointLightTransform.location = [-3, 2.5, -7];
pointLightEntity.addComponent(pointLightTransform);

const pointLight = new Light(LightType.Point);
pointLight.color = vec3.fromValues(0.2, 0.7, 1.0);
pointLight.intensity = 1.0;
pointLight.range = 8.0;
pointLightEntity.addComponent(pointLight);

scene.addEntity(pointLightEntity);

//const light2Entity = new Entity();
//light2Entity.name = "DirectionalLight2";
//light2Entity.addComponent(new Transform(TransformType.Free))

//const light2 = new Light(LightType.Directional);
//light2.intensity = 2.0;
//lightEntity.addComponent(light2);
//scene.addEntity(light2Entity);

if (cameraTransform) {
    cameraTransform.transformType = TransformType.LookAt;
    cameraTransform.up = [0, 1, 0];
}

// ------ Scena za playerja (zacasno) ------ //
const playerResponse = await fetch("data/player2.gltf");
if (!playerResponse.ok) {
    throw new Error(`Model igralca se ni naložil (${playerResponse.status}).`);
}

const playerParser = new GLTFParser();
await playerParser.setJson(await playerResponse.text(), "data/");
const playerModelScene = await playerParser.parseScene(0);
if (!playerModelScene) {
    throw new Error("V player2.gltf manjka scena 0.");
}

const player = new Entity();
player.name = "Player";

const playerTransform = new Transform(TransformType.Free);
playerTransform.location = [0, 0, 0];

const weaponInventory = new WeaponInventory();
// weaponInventory.addWeapon("smg");
// weaponInventory.addWeapon("ar");
// weaponInventory.addWeapon("sniper");

player.addComponent(playerTransform);
player.addComponent(new Player());
player.addComponent(new CylinderHitbox(0.5));
player.addComponent(weaponInventory);
scene.addEntity(player);

// Skupni vizualni starš za vojaka in puško.
const playerVisual = new Entity();
const visualTransform = new Transform(TransformType.Free);
playerVisual.addComponent(visualTransform);
playerVisual.parent = player;
scene.addEntity(playerVisual);

for (const entity of playerModelScene.entities) {
    if (!entity.parent) {
        entity.parent = playerVisual;
    }
    scene.addEntity(entity);
}

playAnimation(scene, playerVisual, "idle");

const weaponSocket = playerModelScene.getEntityByName("weapon_socket");
if (!weaponSocket) {
    throw new Error("V player2.gltf manjka weapon_socket.");
}

const weaponModels = new Map<WeaponId, Entity[]>();
const weaponFiles = new Map<string, string>();

for (const id of Object.keys(WEAPONS) as WeaponId[]) {
    const { modelPath } = WEAPONS[id];
    let gltf = weaponFiles.get(modelPath);
    if (gltf === undefined) {
        const response = await fetch(modelPath);
        if (!response.ok) {
            throw new Error(`Model orožja ${modelPath} se ni naložil (${response.status}).`);
        }
        gltf = await response.text();
        weaponFiles.set(modelPath, gltf);
    }

    const parser = new GLTFParser();
    const modelDirectory = modelPath.slice(0, modelPath.lastIndexOf("/") + 1);
    await parser.setJson(gltf, modelDirectory);
    const modelScene = await parser.parseScene(0);
    if (!modelScene) {
        throw new Error(`V ${modelPath} manjka scena 0.`);
    }

    weaponModels.set(id, modelScene.entities);
    for (const entity of modelScene.entities) {
        if (!entity.parent) entity.parent = weaponSocket;
        scene.addEntity(entity);
        const transform = entity.getComponent(Transform);
        if (transform) {                                                  // korekcija kota puske
            const correction = quat.setAxisAngle(quat.create(), [0, 1, 0], 4 * Math.PI / 180);
            transform.rotation = quat.multiply(quat.create(), correction, transform.rotation,);
        }
    }
}

// ------ Scena za zombija (zacasno) ------ //

const zombieAssets = [
    { type: "normal", path: "data/zombie_normal.gltf", count: 20 },
    { type: "rotten", path: "data/zombie_rotten.gltf", count: 20 },
    { type: "armored", path: "data/zombie_armor.gltf", count: 10 },
] as const;

const zombiePool: NonNullable<ReturnType<typeof createZombie>>[] = [];

for (const asset of zombieAssets) {
    const response = await fetch(asset.path);
    if (!response.ok) {
        throw new Error(`Model ${asset.path} se ni naložil (${response.status}).`);
    }

    const gltf = await response.text();

    for (let i = 0; i < asset.count; i++) {
        const parser = new GLTFParser();
        await parser.setJson(gltf, "data/");
        const modelScene = await parser.parseScene(0);
        if (!modelScene) throw new Error(`V ${asset.path} manjka scena 0.`);

        const zombie = createZombie(modelScene, asset.type);
        if (!zombie) throw new Error(`V ${asset.path} manjka koren modela.`);

        zombiePool.push(zombie);
        for (const entity of zombie.entities) {
            scene.addEntity(entity);
        }
    }
}


const cube = await createCube();
scene.addEntity(cube);

// ------ Initalize GPU/Rendering specific interfaces ------ //

if (!navigator.gpu) {
    throw Error("WebGPU not supported in this browser!");
}
const gpuAdapter = await navigator.gpu.requestAdapter();
if (!gpuAdapter) {
    throw Error("Could not get WebGPU adapter!");
}
const gpuDevice = await gpuAdapter.requestDevice();
gpuDevice.addEventListener('uncapturederror', (e) => console.error(e.error.message));
gpuDevice.lost.then((v) => {
    console.error(`GPU device lost: ${v.message} (${v.reason})`);
});

const canvas = document.querySelector('canvas');
if (!canvas) {
    throw Error("Could not find a canvas!");
}
const renderState = new RenderState(gpuDevice, canvas);


// ------ Create and write all buffers ------ //

createBuffers(renderState, scene);


// ------ Prepare pipelines ------ //

await prepareRendering(renderState, scene);

let visibleWeaponId = weaponInventory.equippedWeaponId;
for (const [id, entities] of weaponModels) {
    if (id === visibleWeaponId) continue;
    for (const entity of entities) {
        scene.removeEntity(entity);
    }
}

// ------ Pripravimo mesh za bullet (zacasno) ------ //

for (const zombie of zombiePool) {
    scene.removeEntityTree(zombie!.root);
}

const bulletMesh = cube.getComponent(Mesh)!;
scene.removeEntity(cube);


// ------ Events ------ //

function resize() {
    if (!canvas) {
        return;
    }
    let width = canvas.clientWidth;
    let height = canvas.clientHeight;
    if (width === 0 || height === 0) {
        width = 1;
        height = 1;
    }

    let aspect = width / height;

    // Update the camera
    const cameraEntities = scene?.getEntitiesByComponent(Camera) ?? [];
    for (const cameraEntity of cameraEntities) {
        const camera = cameraEntity.getComponent(Camera)!;
        camera.aspect = aspect;
    }
    // Update the rendering textures
    renderState.updateRenderTextureSizes(width, height);
}

window.addEventListener('resize', (_) => resize());
resize();

const pressedKeys = new Set<string>();
let firePressed = false;
let fireHeld = false;
let nextShotAt = 0;

let pointer: { x: number; y: number } | null = null;

window.addEventListener('keydown', (event) => {
    pressedKeys.add(event.code);
});

window.addEventListener('keyup', (event) => {
    pressedKeys.delete(event.code);
});

window.addEventListener('blur', () => {
    pressedKeys.clear();
});

canvas.addEventListener('pointermove', (event) => {
    pointer = { x: event.clientX, y: event.clientY };
});

canvas.addEventListener('pointerleave', () => {
    pointer = null;
});

canvas.addEventListener("pointerdown", (event) => {
    if (event.button === 0) {
        firePressed = true;
        fireHeld = true;
    }
});

window.addEventListener("pointerup", (event) => {
    if (event.button === 0) {
        fireHeld = false;
    }
});

window.addEventListener("pointercancel", () => {
    firePressed = false;
    fireHeld = false;
});

window.addEventListener("blur", () => {
    firePressed = false;
    fireHeld = false;
});

// ------ HUD ------ //
const hud = document.getElementById("hud");
const weaponHud = document.getElementById("weapon-hud");

function updateHud() {
    if (!hud || !weaponHud || !scene) {
        return;
    }

    const player = scene.getEntitiesByComponent(Player)[0]?.getComponent(Player);
    if (!player) {
        return;
    }
    const weaponInventory = scene.getEntitiesByComponent(WeaponInventory)[0]?.getComponent(WeaponInventory);
    if (!weaponInventory) {
        return;
    }
    const ownedWeapons = weaponInventory.getOwnedWeapons();
    const equipped = weaponInventory.equippedWeapon;
    let ammoText = "";
    if (weaponInventory.isReloading) {
        ammoText = "Reloading...";
    } else {
        const ammo = weaponInventory.getEquippedAmmo();
        ammoText = `${ammo.mag} / ${ammo.reserve}`;
    }
    const health = Math.max(0, player.health);
    const score = player.score;
    let waveText = "";

    if (wave.preparationTimer > 0) {
        waveText = "Next wave in " + Math.floor(wave.preparationTimer) + "s";
    } else {
        waveText = "Wave: " + wave.number;
    }
    const remaining = scene.getEntitiesByComponent(Zombie).length + wave.remainingToSpawn;

    hud.textContent = `HP: ${health}\n
                       ${ammoText}\n 
                       Score: ${score}\n
                       ${waveText}\n
                       Zombies remaining: ${remaining}`;

    weaponHud.textContent = ownedWeapons
        .map(weapon => weapon === equipped ? `[${weapon.name}]` : weapon.name)
        .join(" | ");
}

function gameOverHud() {
    if (!hud || !scene) {
        return;
    }
    const player = scene.getEntitiesByComponent(Player)[0]?.getComponent(Player);
    if (!player) {
        return;
    }
    const score = player.score;
    hud.textContent = `GAME OVER\nFinal Score: ${score}\nRefresh the page to play again.`;
}

// ------ Start game loop ------ //

let lastTime = performance.now();
const wave = new Wave();
function update(timestamp: number) {
    if (!scene) {
        return;
    }

    const dt = (timestamp - lastTime) / 1000;
    lastTime = timestamp;

    animateScene(scene, dt);
    const previousPlayerPosition = vec3.clone(playerTransform.location);
    movePlayer(scene, pressedKeys, dt);
    updatePlayerAnimation(scene, previousPlayerPosition);
    weaponInventory.updateReload(dt);
    swapWeapon(scene, pressedKeys);
    const equippedWeaponId = weaponInventory.equippedWeaponId;
    if (equippedWeaponId !== visibleWeaponId) {
        for (const entity of weaponModels.get(visibleWeaponId) ?? []) {
            scene.removeEntity(entity);
        }
        for (const entity of weaponModels.get(equippedWeaponId) ?? []) {
            scene.addEntity(entity);
        }
        visibleWeaponId = equippedWeaponId;
    }
    resolvePlayerCollision(scene);
    resolveZombieCollision(scene);
    updateCamera(scene);
    if (pointer && canvas) {
        aimPlayer(scene, canvas, pointer);
    }
    const weapon = weaponInventory?.equippedWeapon;
    const wantsToShoot = firePressed || (weapon?.fireMode === "auto" && fireHeld);

    firePressed = false;

    if (weapon && wantsToShoot && timestamp >= nextShotAt) {
        const bullet = shoot(scene, bulletMesh, weaponModels.get(equippedWeaponId)!);
        if (bullet) {
            nextShotAt = timestamp + 1000 / weapon.fireRate;
            _createTransformBuffers(renderState, bullet);
            renderState.unlitRenderer?.registerModel(renderState.device, bullet);
        }
    }
    const deathPosition = updateZombies(scene, wave, dt);
    if (deathPosition) {
        const item = rollPickup(wave.number);
        if (item) {
            const pickup = createPickup(item, deathPosition, bulletMesh);
            _createTransformBuffers(renderState, pickup);
            renderState.unlitRenderer?.registerModel(renderState.device, pickup);
            scene.addEntity(pickup);
        }
    }
    updatePickups(scene);

    waveSpawning(scene, zombiePool, wave, dt);
    moveZombies(scene, dt);
    zombieAttack(scene, wave, dt);
    updateProjectiles(scene, dt);

    computeTransforms(scene);
    computeSkins(scene);
    updateBuffers(renderState, scene);

    render(renderState, scene);
    updateHud();
    if (checkGameOver(scene)) {
        gameOverHud();
        return;
    }
    requestAnimationFrame(update);
}

requestAnimationFrame(update);