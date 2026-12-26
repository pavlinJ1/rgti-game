import type { Scene } from "../Scene.ts";
import { Player } from "../components/Player.ts";
import { Transform, TransformType } from "../components/Transform.ts";
import { Camera } from "../components/Camera.ts";
import { quat, vec3, mat4 } from "gl-matrix";
import { Zombie } from "../components/Zombie.ts";
import { Entity } from "../Entity.ts";
import { Bullet } from "../components/Bullet.ts";
import {WeaponInventory} from "../components/WeaponInventory.js";
import { pauseAnimation, playAnimation, resetAnimation } from "./AnimationSystem.ts";

export function movePlayer(scene: Scene, pressedKeys: Set<string>, dt: number) {
    const moveX = Number(pressedKeys.has('KeyD')) - Number(pressedKeys.has('KeyA'));
    const moveZ = Number(pressedKeys.has('KeyS')) - Number(pressedKeys.has('KeyW'));

    const directionLength = Math.hypot(moveX, moveZ);
    if (directionLength === 0) {
        return;
    }

    const playerEntity = scene.getEntitiesByComponent(Player)[0];
    
    const player = playerEntity.getComponent(Player);
    const playerTransform = playerEntity.getComponent(Transform);
    if (!player || !playerTransform) {
        return;
    }

    const step = (player.moveSpeed * dt) / directionLength;
    const [x, y, z] = playerTransform.location;
    playerTransform.location = [x + moveX * step, y, z + moveZ * step];

    const weaponInventory = playerEntity.getComponent(WeaponInventory);
    if (!weaponInventory) {
        return;
    }
}

export function updateCamera(scene: Scene) {
    const cameraEntity = scene.getEntitiesByComponent(Camera)[0];
    const playerEntity = scene.getEntitiesByComponent(Player)[0];
    
    const player = playerEntity.getComponent(Player);
    const cameraTransform = cameraEntity.getComponent(Transform);
    const playerTransform = playerEntity.getComponent(Transform);
    if (!player || !playerTransform || !cameraTransform) {
        return;
    }
    const [x, y, z] = playerTransform.location;
    cameraTransform.location = [x, y + 50, z + 30];
    cameraTransform.target = [x, y, z];
}

export function aimPlayer(scene: Scene, canvas: HTMLCanvasElement, pointer: { x: number; y: number }) {
    const playerEntity = scene.getEntitiesByComponent(Player)[0];
    const player = playerEntity.getComponent(Player);
    const playerTransform = playerEntity.getComponent(Transform);
    const cameraEntity = scene.getEntitiesByComponent(Camera)[0];
    if (!playerTransform || !player) {
        return;
    }

    const pointerPosition = pointerToGround(cameraEntity, pointer.x, pointer.y, canvas);
    if (!pointerPosition) {
        return;
    }

    const [playerX, , playerZ] = playerTransform.location;
    const dx = pointerPosition[0] - playerX;
    const dz = pointerPosition[2] - playerZ;

    const angle = Math.atan2(dx, dz);
    playerTransform.rotation = quat.setAxisAngle(quat.create(), [0, 1, 0], angle,);
}

export function swapWeapon(scene: Scene, pressedKeys: Set<string>) {
    const playerEntity = scene.getEntitiesByComponent(Player)[0];
    const weaponInventory = playerEntity.getComponent(WeaponInventory);
    if (!weaponInventory) {
        return;
    }

    if (pressedKeys.has("Digit1")) {
        weaponInventory.equip("rifle");
    } else if (pressedKeys.has("Digit2")) {
        weaponInventory.equip("smg");
    } else if (pressedKeys.has("Digit3")) {
        weaponInventory.equip("ar");
    } else if (pressedKeys.has("Digit4")) {
        weaponInventory.equip("sniper");
    }

    if (pressedKeys.has("KeyR")) {
        weaponInventory.beginReload();
    }
}

export function checkGameOver(scene: Scene): boolean {
    const playerEntity = scene.getEntitiesByComponent(Player)[0];
    const player = playerEntity.getComponent(Player);
    if (!player) {
        return true;
    }
    if (player.health <= 0) {
        return true;
    }
    return false;
}

export function pointerToGround(cameraEntity: Entity, pointer_x: number, pointer_y: number, canvas: HTMLCanvasElement) {
    const camera = cameraEntity.getComponent(Camera);
    const cameraTransform = cameraEntity.getComponent(Transform);
    const view = cameraTransform?.viewMatrix;

    const rect = canvas.getBoundingClientRect();
    const width = rect.right - rect.left;
    const height = rect.bottom - rect.top;

    if (!camera || !view || width <= 0 || height <= 0)
        return;

    // pretvorba miske v ndc
    const x = (2 * (pointer_x - rect.left)) / width - 1;
    const y = 1 - (2 * (pointer_y - rect.top)) / height;

    // inverzna matrika iz projekcije do koordinat sveta
    const viewProjection = mat4.multiply(
        mat4.create(), camera.perspectiveProjection, view
    );
    const inverse = mat4.invert(mat4.create(), viewProjection);
    if (!inverse) {
        return;
    }

    // projekcija iz ndc near in far v svetovne koordinate, razlika je smer vektorja
    const near = vec3.transformMat4(vec3.create(), [x, y, 0], inverse);
    const far = vec3.transformMat4(vec3.create(), [x, y, 1], inverse);
    const direction = vec3.subtract(vec3.create(), far, near);

    // resimo enacbo near + t * direction, da bo direction[1] = 0, torej near[1] + t * direction[1] = 0, torej t = -near[1] / direction[1]
    const t = -near[1] / direction[1];

    const groundPoint = vec3.scaleAndAdd(vec3.create(), near, direction, t);

    return groundPoint;
}

export function updatePlayerAnimation(scene: Scene, previousPosition: vec3) {
    const playerEntity = scene.getEntitiesByComponent(Player)[0];
    const player = playerEntity?.getComponent(Player);
    const transform = playerEntity?.getComponent(Transform);
    if (!playerEntity || !player || !transform) return;

    const movement = vec3.subtract(
        vec3.create(), transform.location, previousPosition,
    );

    let nextAnimation = "idle";

    if (Math.hypot(movement[0], movement[2]) > 0.0001) {
        const inverseRotation = quat.invert(quat.create(), transform.rotation);
        const localMovement = vec3.transformQuat(
            vec3.create(), movement, inverseRotation,
        );

        const [right, , forward] = localMovement;

        if (Math.abs(forward) >= Math.abs(right)) {
            nextAnimation = forward > 0 ? "walk forward" : "walk backward";
        } else {
            nextAnimation = right > 0 ? "walk left" : "walk right";
        }
    }

    if (nextAnimation === player.currentAnimation) return;

    pauseAnimation(scene, playerEntity, player.currentAnimation);
    resetAnimation(scene, playerEntity, nextAnimation);
    playAnimation(scene, playerEntity, nextAnimation);
    player.currentAnimation = nextAnimation;
}