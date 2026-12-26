import {quat, vec3, mat4} from "gl-matrix";
import type { Scene } from "../Scene.ts";
import { Bullet } from "../components/Bullet.ts";
import { Transform, TransformType } from "../components/Transform.ts";
import { Player } from "../components/Player.ts";
import { Entity } from "../Entity.ts";
import { Zombie } from "../components/Zombie.ts";
import { CylinderHitbox } from "../components/CylinderHitbox.ts";
import type {Mesh} from "../components/Mesh.js";
import {WeaponInventory} from "../components/WeaponInventory.js";
import {computeTransforms} from "./TransformSystem.js";

export function updateProjectiles(scene: Scene, dt: number) {
    const zombies = scene.getEntitiesByComponent(Zombie);

    for (const bulletEntity of scene.getEntitiesByComponent(Bullet)) {
        const bullet = bulletEntity.getComponent(Bullet);
        const bulletTransform = bulletEntity.getComponent(Transform);
        if (!bullet || !bulletTransform) {
            continue;
        }

        bullet.lifetime -= dt;
        if (bullet.lifetime <= 0) {
            scene.removeEntity(bulletEntity);
            continue;
        }

        // da nebo metek slucajno med frami preskocil zombija ker gre prehitro
        const start = bulletTransform.location;
        const end = vec3.scaleAndAdd(vec3.create(), start, bullet.directionalVelocity, dt);

        let hitZombie: Zombie | null = null;
        let earliestHit = Infinity;

        for (const zombieEntity of zombies) {
            const zombie = zombieEntity.getComponent(Zombie);
            const hitbox = zombieEntity.getComponent(CylinderHitbox);
            const transform = zombieEntity.getComponent(Transform);
            if (!zombie || zombie.health <= 0 || !hitbox || !transform) continue;

            const entry = firstCylinderHit(
                start, end, transform.location, hitbox.radius,
            );

            if (entry !== null && entry < earliestHit) {
                earliestHit = entry;
                hitZombie = zombie;
            }
        }

        if (hitZombie) {
            hitZombie.health -= bullet.damage;
            if (hitZombie.isStunned) {
                hitZombie.unStun();
            }
            hitZombie.stun();
            console.log("Zombie health:", hitZombie.health);
            scene.removeEntity(bulletEntity);
            continue;
        }

        bulletTransform.location = end;
    }
}

export function shoot(scene: Scene, bulletMesh: Mesh, weaponEntities: Entity[]): Entity | null {
    const playerEntity = scene.getEntitiesByComponent(Player)[0];
    const playerTransform = playerEntity.getComponent(Transform);
    const player = playerEntity.getComponent(Player);
    const muzzle = weaponEntities.find(entity => entity.name === "muzzle")?.getComponent(Transform);

    if (!player || !playerTransform || !muzzle) {
        return null;
    }
    const inventory = playerEntity.getComponent(WeaponInventory);
    if (!inventory) {
        return null;
    }

    const weapon = inventory.equippedWeapon;
    if (!weapon || !inventory.consumeRound()) {
        return null;
    }

    const spreadAngle = (Math.random() - 0.5) * weapon.spreadDegrees * Math.PI / 180;
    const shotRotation = quat.rotateY(quat.create(), playerTransform.rotation, spreadAngle);
    const shotDirection = vec3.transformQuat(vec3.create(), [0, 0, 1], shotRotation);
    
    const bullet = new Entity();
    const bulletTransform = new Transform(TransformType.Free);
    computeTransforms(scene);
    bulletTransform.location = mat4.getTranslation(vec3.create(), muzzle.worldMatrix);
    bulletTransform.rotation = shotRotation;
    bulletTransform.scale = vec3.fromValues(0.05, 0.05, 0.1);

    bullet.addComponent(bulletTransform);
    bullet.addComponent(new Bullet(shotDirection, weapon.damage));
    bullet.addComponent(bulletMesh);
    scene.addEntity(bullet)
    return bullet;
}

// funkcija vrne koliko dalec med 2 frami metek zadene hitbox od zombija, ce ga ne zadene vrne null
function firstCylinderHit(start: vec3, end: vec3, center: vec3, radius: number): number | null {
    
    const relativeStartX = start[0] - center[0];
    const relativeStartZ = start[2] - center[2];
    // kvadrat hipotenuze med metkom in centrom
    const distanceFromCenter = Math.hypot(relativeStartX, relativeStartZ);
    if (distanceFromCenter <= radius) {
        return 0; 
    }

    const dx = end[0] - start[0];
    const dz = end[2] - start[2];

    // iscemo resitev t enacbe (relativeStartX + t * dx)^2 + (relativeStartZ + t * dz)^2 = radius^2
    // pridemo do kvadratne enacbe:
    // a = dx^2 + dz^2
    // b = 2 * (relativeStartX * dx + relativeStartZ * dz)
    // c = relativeStartX^2 + relativeStartZ^2 - radius^2

    const a = dx ** 2 + dz ** 2;
    const b = 2 * (relativeStartX * dx + relativeStartZ * dz);
    const c = relativeStartX ** 2 + relativeStartZ ** 2 - radius ** 2;
    const D = b ** 2 - 4 * a * c;
    if (D < 0) {
        return null; // taka resite t ne obstaja, metek zgresi
    }
    // za vstop vzamemo manjsega
    const entry = (-b - Math.sqrt(D)) / (2 * a);
    if (entry >= 0 && entry <= 1) {
        return entry;
    } else {
        return null; // metek je se predalec ali je sel ze mimo
    }
}