import { vec3 } from "gl-matrix";
import { Entity } from "../Entity.ts";
import type { Scene } from "../Scene.ts";
import type { Mesh } from "../components/Mesh.ts";
import { Pickup, type PickupItem } from "../components/Pickup.ts";
import { Player } from "../components/Player.ts";
import { Transform, TransformType } from "../components/Transform.ts";
import { WEAPONS, WeaponInventory, type WeaponId } from "../components/WeaponInventory.ts";

const weaponIds = Object.keys(WEAPONS) as WeaponId[];

export function rollPickup(waveNumber: number): PickupItem | null {
    const chance = Math.min(0.40, 0.25 + 0.02 * (waveNumber - 1));
    if (Math.random() >= chance) {
        return null;
    }

    const roll = Math.random();
    if (roll < 0.50) {
        return { kind: "ammo" };
    }
    if (roll < 0.80) {
        return { kind: "medkit" };
    }

    const weaponId = weaponIds[Math.floor(Math.random() * weaponIds.length)];
    return { kind: "weapon", weaponId };
}

export function createPickup(item: PickupItem, position: vec3, mesh: Mesh): Entity {
    const entity = new Entity();
    const transform = new Transform(TransformType.Free);
    transform.location = [position[0], 0.35, position[2]];
    transform.scale = [0.25, 0.25, 0.25];

    entity.addComponent(transform);
    entity.addComponent(mesh);
    entity.addComponent(new Pickup(item));
    return entity;
}

export function updatePickups(scene: Scene) {
    const playerEntity = scene.getEntitiesByComponent(Player)[0];
    const player = playerEntity?.getComponent(Player);
    const transform = playerEntity?.getComponent(Transform);
    const inventory = playerEntity?.getComponent(WeaponInventory);
    if (!player || !transform || !inventory) {
        return;
    }
    const [x, y, z] = transform.location;

    for (const entity of scene.getEntitiesByComponent(Pickup)) {
        const pickup = entity.getComponent(Pickup);
        const pickupTransform = entity.getComponent(Transform);
        if (!pickup || !pickupTransform) continue;

        const [pickupX, , pickupZ] = pickupTransform.location;
        if (Math.hypot(pickupX - x, pickupZ - z) > pickup.pickupRadius) {
            continue;
        }

        const item = pickup.item;

        switch (item.kind) {
            case "medkit":
                player.health = Math.min(100, player.health + 25);
                break;

            case "ammo": {
                const id = inventory.equippedWeaponId;
                if (!inventory.addAmmo(id, WEAPONS[id].maxSpareAmmo)) continue;
                break;
            }

            case "weapon": {
                const id = item.weaponId;
                if (!inventory.hasWeapon(id)) {
                    inventory.addWeapon(id);
                } else if (!inventory.addAmmo(id, WEAPONS[id].magSize)) {
                    continue;
                }
                break;
            }
        }

        scene.removeEntity(entity);
    }
}