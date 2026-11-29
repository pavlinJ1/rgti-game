import type { Entity } from "../Entity.ts";
import type { Scene } from "../Scene.ts";
import { CylinderHitbox } from "../components/CylinderHitbox.ts";
import { Transform } from "../components/Transform.ts";
import {vec3} from "gl-matrix";
import {Bullet} from "../components/Bullet.js";
import {Player} from "../components/Player.js";

// za zombije, da se ne premikajo eden v drugega
export function isPositionBlocked(scene: Scene, movingEntity: Entity, nextX: number, nextZ: number,): boolean {
    const ownHitbox = movingEntity.getComponent(CylinderHitbox);
    if (!ownHitbox) {
        return false;
    }
    for (const otherEntity of scene.getEntitiesByComponent(CylinderHitbox)) {
        if (otherEntity === movingEntity) {
            continue;
        }

        const otherHitbox = otherEntity.getComponent(CylinderHitbox);
        const otherTransform = otherEntity.getComponent(Transform);
        if (!otherHitbox || !otherTransform) {
            continue;
        }

        const [otherX, otherY, otherZ] = otherTransform.location;
        const distance = Math.hypot(nextX - otherX, nextZ - otherZ);

        if (distance < ownHitbox.radius + otherHitbox.radius) {
            return true;
        }
    }
    return false;
}

// za playerja, da lahko drsi ob zombijih
export function resolvePlayerCollision(scene: Scene) {
    const playerEntity = scene.getEntitiesByComponent(Player)[0];
    const playerHitbox = playerEntity.getComponent(CylinderHitbox);
    const playerTransform = playerEntity.getComponent(Transform);
    if (!playerHitbox || !playerTransform) {
        return;
    }

    for (const otherEntity of scene.getEntitiesByComponent(CylinderHitbox)) {
        if (otherEntity === playerEntity) {
            continue;
        }
        const otherHitbox = otherEntity.getComponent(CylinderHitbox);
        const otherTransform = otherEntity.getComponent(Transform);
        if (!otherHitbox || !otherTransform) {
            continue;
        }
        const [playerX, playerY, playerZ] = playerTransform.location;
        const [otherX, otherY, otherZ] = otherTransform.location;
        const overlap = playerHitbox.radius + otherHitbox.radius - Math.hypot(playerX - otherX, playerZ - otherZ);
        if (overlap > 0) {
            const driection = vec3.normalize(vec3.create(), [playerX - otherX, 0, playerZ - otherZ]);
            playerTransform.location = vec3.scaleAndAdd(vec3.create(), playerTransform.location, driection, overlap);
        }
    }
}