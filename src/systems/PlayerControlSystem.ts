import type { Scene } from "../Scene.ts";
import { Player } from "../components/Player.ts";
import {Transform, TransformType} from "../components/Transform.ts";
import { Camera } from "../components/Camera.ts";
import { mat4, quat, vec3 } from "gl-matrix";

export function movePlayer(scene: Scene, pressedKeys: ReadonlySet<string>, dt: number) {
    const moveX = Number(pressedKeys.has('KeyD')) - Number(pressedKeys.has('KeyA'));
    const moveZ = Number(pressedKeys.has('KeyS')) - Number(pressedKeys.has('KeyW'));

    const directionLength = Math.hypot(moveX, moveZ);
    if (directionLength === 0) {
        return;
    }

    const playerEntity = scene.getEntitiesByComponent(Player)[0];
    const cameraEntity = scene.getEntitiesByComponent(Camera)[0];
    if (!playerEntity || !cameraEntity) {
        return;
    }
    const player = playerEntity.getComponent(Player);
    const playerTransform = playerEntity.getComponent(Transform);
    const cameraTransform = cameraEntity?.getComponent(Transform);
    if (!player || !playerTransform || !cameraTransform) {
        return;
    }

    const step = (player.moveSpeed * dt) / directionLength;
    const [pX, pY, pZ] = playerTransform.location;
    const [camX, camY, camZ] = cameraTransform.location;
    const [focusX, focusY, focusZ] = cameraTransform.target
    playerTransform.location = [pX + moveX * step, pY, pZ + moveZ * step];
    cameraTransform.location = [camX + moveX * step, camY, camZ + moveZ * step];
    cameraTransform.target = [focusX + moveX * step, focusY, focusZ + moveZ * step];

}



export function aimPlayer(scene: Scene, canvas: HTMLCanvasElement, pointer: { x: number; y: number }) {
    const player = scene.getEntitiesByComponent(Player)[0];
    const playerTransform = player?.getComponent(Transform);

    const cameraEntity = scene.getEntitiesByComponent(Camera)[0];
    const camera = cameraEntity?.getComponent(Camera);
    const cameraTransform = cameraEntity?.getComponent(Transform);

    if (!playerTransform || !camera || !cameraTransform) {
        return;
    }

    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) {
        return;
    }

    const x = ((pointer.x - rect.left) / rect.width) * 2 - 1;
    const y = 1 - ((pointer.y - rect.top) / rect.height) * 2;

    // Pri trenutni kameri LookAt brez starša je localMatrix matrika pogleda.
    const viewProjection = mat4.multiply(
        mat4.create(),
        camera.perspectiveProjection,
        cameraTransform.localMatrix,
    );
    const inverse = mat4.invert(mat4.create(), viewProjection);
    if (!inverse) {
        return;
    }

    const near = vec3.transformMat4(vec3.create(), [x, y, 0], inverse);
    const far = vec3.transformMat4(vec3.create(), [x, y, 1], inverse);
    const ray = vec3.subtract(vec3.create(), far, near);

    if (Math.abs(ray[1]) < 0.000001) {
        return;
    }

    const t = -near[1] / ray[1];
    if (t < 0) {
        return;
    }

    const targetX = near[0] + t * ray[0];
    const targetZ = near[2] + t * ray[2];

    const [playerX, , playerZ] = playerTransform.location;
    const dx = targetX - playerX;
    const dz = targetZ - playerZ;
    if (Math.hypot(dx, dz) < 0.001) {
        return;
    }

    const angle = Math.atan2(dx, dz);
    playerTransform.rotation = quat.setAxisAngle(quat.create(), [0, 1, 0], angle);
}
