import { mat4, vec3, vec4, quat } from "gl-matrix";
import { Entity } from "../Entity.ts";
import type { Mesh } from "../components/Mesh.ts";
import { Transform, TransformType } from "../components/Transform.ts";
import { Zombie } from "../components/Zombie.ts";
import { CylinderHitbox } from "../components/CylinderHitbox.ts";
import type {Scene} from "../Scene.js";
import type {RenderState} from "../RenderState.js";
import { isPositionBlocked } from "./CollisionSystem.js";
import {_createTransformBuffers} from "./BufferInitSystem.js";
import type {Wave} from "../data/Wave.js";
import { Camera } from "../components/Camera.js";
import { playAnimation, resetAnimation } from "./AnimationSystem.ts";
import type { ZombieType } from "../components/Zombie.ts";

const spawnPoints: vec3[] = [
    [-5, 1, -5],
    [5, 1, -5],
    [-5, 1, 5],
    [5, 1, 5],
    [0, 1, -10],
    [0, 1, 10],
    [-10, 1, 0],
    [10, 1, 0],
    [0, 1, -15],
    [0, 1, 15],
    [-15, 1, 0],
    [15, 1, 0],
    [-20, 1, -20],
    [20, 1, -20],
    [-20, 1, 20],
    [20, 1, 20],
    [-25, 1, -25],
    [25, 1, -25],
    [-25, 1, 25],
    [25, 1, 25]
];

function getRandomSpawnPoint(): vec3 {
    return spawnPoints[Math.floor(Math.random() * spawnPoints.length)];
}

function isOutsideFov(cameraEntity: Entity, position: vec3, margin: number): boolean {
    const camera = cameraEntity.getComponent(Camera);
    const cameraTransform = cameraEntity.getComponent(Transform);
    if (!cameraTransform || !camera){
        return false;
    }
    const view = cameraTransform.localMatrix;
    const projection = camera.perspectiveProjection;
    const [x, y, z] = position;

    const viewProjection = mat4.multiply(mat4.create(), projection, view);

    const clip = vec4.transformMat4(vec4.create(), [x, y, z, 1], viewProjection);
    const ndc = [clip[0] / clip[3], clip[1] / clip[3], clip[2] / clip[3]];

    return ndc[0] < -1 - margin || ndc[0] > 1 + margin || ndc[1] < -1 - margin || ndc[1] > 1 + margin;
}

export function createZombie(modelScene: Scene, type: ZombieType) {
    const model = modelScene.entities.find(entity => !entity.parent);
    const modelTransform = model?.getComponent(Transform);

    if (!model || !modelTransform) {
        return
    }

    const root = new Entity();
    const transform = new Transform(TransformType.Free);
    
    root.addComponent(transform);
    root.addComponent(new Zombie(type));
    root.addComponent(new CylinderHitbox(0.5));

    model.parent = root;

    return { type, root, transform, entities: [root, ...modelScene.entities] };
}

export function waveSpawning(scene: Scene, zombiePool: ReturnType<typeof createZombie>[], wave: Wave, dt: number) {
    if (wave.preparationTimer > 0) {
    wave.preparationTimer = Math.max(0, wave.preparationTimer - dt);
    if (wave.preparationTimer > 0) {
        return;
    }
    wave.spawnTimer = 0;
    }

    if (wave.remainingToSpawn <= 0) {
        if (scene.getEntitiesByComponent(Zombie).length === 0) {
            wave.nextWave();
        }
        return;
    }

    wave.spawnTimer -= dt;
    if (wave.spawnTimer > 0) {
        return;
    }
    const cameraEntity = scene.getEntitiesByComponent(Camera)[0];
    if (!cameraEntity) {
        return;
    }
    const position: vec3 = getRandomSpawnPoint();

    const available = zombiePool.filter(instance => instance !== undefined && !scene.entities.includes(instance.root));
    const availableTypes = new Set(available.map(instance => instance!.type));
    const type = wave.chooseZombieType(availableTypes);
    const zombie = available.find(instance => instance!.type === type);

    if (!zombie || isPositionBlocked(scene, zombie.root, position[0], position[2]) || !isOutsideFov(cameraEntity, position, 0.1)) {
        wave.spawnTimer = 0.25;
        return;
    }

    zombie.transform.location = vec3.clone(position);
    
    zombie.root.addComponent(new Zombie(zombie.type));

    for (const entity of zombie.entities) {
        scene.addEntity(entity);
    }

    resetAnimation(scene, zombie.root, "slower walk");
    playAnimation(scene, zombie.root, "slower walk");

    wave.remainingToSpawn--;
    wave.spawnTimer = wave.spawnInterval;
}