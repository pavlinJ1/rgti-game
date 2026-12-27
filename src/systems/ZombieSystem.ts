import type { Scene } from "../Scene.ts";
import { Player } from "../components/Player.ts";
import { Transform } from "../components/Transform.ts";
import { Zombie } from "../components/Zombie.ts";
import { quat, vec3 } from "gl-matrix";
import { pauseAnimation, playAnimation, resetAnimation } from "./AnimationSystem.ts";
import type { Wave } from "../data/Wave.ts";

export function moveZombies(scene: Scene, dt: number) {
    const playerEntity = scene.getEntitiesByComponent(Player)[0];
    const playerTransform = playerEntity.getComponent(Transform);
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

        const nextX = x + moveX * step;
        const nextZ = z + moveZ * step;

        if (!zombie.attacking) {
            zombieTransform.location = [nextX, y, nextZ];
        }
        zombieTransform.rotation = quat.setAxisAngle(quat.create(), [0, 1, 0], -angle);
    }
}

export function updateZombies(scene: Scene, wave: Wave, dt: number): vec3 | null {
    const playerEntity = scene.getEntitiesByComponent(Player)[0];
    const player = playerEntity.getComponent(Player);
    if (!player) {
        return null;
    }
    for (const zombieEntity of scene.getEntitiesByComponent(Zombie)) {
        const zombie = zombieEntity.getComponent(Zombie);
        if (!zombie) {
            continue;
        }
        if (zombie.isStunned) {
            zombie.stunnedTime -= dt;
            if (zombie.stunnedTime <= 0) {
                zombie.unStun();
            }
        }
        if (zombie.health <= 0) {
            const deathPosition = zombieEntity.getComponent(Transform)!.location;
            scene.removeEntityTree(zombieEntity);
            player.score += 100 * zombie.score_multiplier * wave.scoreMultiplier;
            return deathPosition;
        }
    }
    return null;
}

export function zombieAttack(scene: Scene, wave: Wave, dt: number) {
    const playerEntity = scene.getEntitiesByComponent(Player)[0];
    const playerTransform = playerEntity.getComponent(Transform);
    const player = playerEntity.getComponent(Player);
    if (!playerTransform || !player) {
        return;
    }
    const [playerX, playerY, playerZ] = playerTransform.location;

    for (const zombieEntity of scene.getEntitiesByComponent(Zombie)) {
        const zombie = zombieEntity.getComponent(Zombie);
        const zombieTransform = zombieEntity.getComponent(Transform);
        if (!zombie || !zombieTransform) {
            continue;
        }
        const [zombieX, zombieY, zombieZ] = zombieTransform.location;
        let distanceToPlayer = Math.hypot(playerX - zombieX, playerZ - zombieZ);

        if (zombie.attacking && !zombie.coolingDown) {
            zombie.attackDuration -= dt;
            if (zombie.attackDuration <= 0) {
                if (distanceToPlayer <= zombie.attackRange) {
                    player.health -= zombie.damage * wave.damageMultiplier;
                }
                zombie.coolingDown = true;
            }
        } else {
            if (!zombie.attacking && distanceToPlayer <= zombie.attackRange) {
                zombie.attacking = true;
                pauseAnimation(scene, zombieEntity, "slower walk");
                resetAnimation(scene, zombieEntity, "attack");
                playAnimation(scene, zombieEntity, "attack");
            }
            if (zombie.coolingDown) {
                zombie.attackCooldown -= dt;
                if (zombie.attackCooldown <= 0) {
                    zombie.resetAttack();
                    pauseAnimation(scene, zombieEntity, "attack");
                    playAnimation(scene, zombieEntity, "slower walk");
                }
            }
        }
    }
}