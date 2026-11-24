import type { Scene } from "../Scene.ts";
import { Player } from "../components/Player.ts";
import { Transform } from "../components/Transform.ts";
import { Zombie } from "../components/Zombie.ts";
import { quat } from "gl-matrix";

export function moveZombies(scene: Scene, dt: number) {
    const player = scene.getEntitiesByComponent(Player)[0];
    const playerTransform = player.getComponent(Transform);
    if (!playerTransform) {
        return;
    }

    const [playerX, playerY, playerZ] = playerTransform.location;

    for (const zombieEntity of scene.getEntitiesByComponent(Zombie)) {
        const zombie = zombieEntity.getComponent(Zombie);
        const zombieTransform = zombieEntity.getComponent(Transform);
        if (!zombie || !zombieTransform) {
            continue;
        }

        const [x, y, z] = zombieTransform.location;
        const moveX = playerX - x;
        const moveZ = playerZ - z;
        const angle = Math.atan2(moveZ, moveX);
        const distance = Math.hypot(moveX, moveZ);

        const stopDistance = 1;
        if (distance <= stopDistance)
            continue;

        const step = Math.min(zombie.moveSpeed * dt, distance - stopDistance) / distance;

        zombieTransform.location = [
            x + moveX * step,
            y,
            z + moveZ * step,
        ];
        zombieTransform.rotation = quat.setAxisAngle(
            quat.create(), [0, 1, 0], -angle
        );
    }
}

export function checkZombieHealth(scene: Scene) {
    for (const zombieEntity of scene.getEntitiesByComponent(Zombie)) {
        const zombie = zombieEntity.getComponent(Zombie);
        if (!zombie) {
            continue;
        }
        if (zombie.health <= 0) {
            scene.removeEntity(zombieEntity);
        }
    }
}