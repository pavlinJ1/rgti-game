import type { Scene } from "../Scene.ts";
import { Player } from "../components/Player.ts";
import {Transform, TransformType} from "../components/Transform.ts";
import { Camera } from "../components/Camera.ts";
import { mat4, quat, vec3 } from "gl-matrix";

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
    const playerTransform = playerEntity.getComponent(Transform);
    if (!playerTransform) {
        return;
    }
    const rect = canvas.getBoundingClientRect();

    const dx = pointer.x - rect.left - rect.width / 2;
    const dy = pointer.y - rect.top - rect.height / 2;

    const angle = Math.atan2(dx, dy);

    playerTransform.rotation = quat.setAxisAngle(
        quat.create(), [0, 1, 0], angle
    );
}
