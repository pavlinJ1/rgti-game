import type { Component } from "../Component.ts";

export const WEAPONS = {
    rifle: {
        modelPath: "data/sniper.gltf",
        name: "Rifle",
        damage: 25,
        fireRate: 2,
        fireMode: "semi",
        spreadDegrees: 7,
        magSize: 10,
        maxSpareAmmo: 30,
        reloadTime: 2,
    },
    smg: {
        modelPath: "data/sniper.gltf",
        name: "Sub Machine Gun",
        damage: 20,
        fireRate: 10,
        fireMode: "auto",
        spreadDegrees: 12,
        magSize: 30,
        maxSpareAmmo: 90,
        reloadTime: 1.2,
    },
    ar: {
        modelPath: "data/sniper.gltf",
        name: "Assault Rifle",
        damage: 35,
        fireRate: 7,
        fireMode: "auto",
        spreadDegrees: 8,
        magSize: 30,
        maxSpareAmmo: 90,
        reloadTime: 1.8,
    },
    sniper: {
        modelPath: "data/sniper.gltf",
        name: "Sniper Rifle",
        damage: 150,
        fireRate: 1,
        fireMode: "semi",
        spreadDegrees: 1,
        magSize: 5,
        maxSpareAmmo: 15,
        reloadTime: 2.5,
    }
};


export type WeaponId = keyof typeof WEAPONS;
export type Weapon = (typeof WEAPONS)[WeaponId];

export class WeaponInventory implements Component {
    constructor() {
        this.addWeapon("rifle");
    }

    private inventory = new Map<WeaponId, { mag: number; reserve: number }>();

    private equippedId: WeaponId = "rifle";

    public reloadTimer = 0;

    get isReloading(): boolean {
        return this.reloadTimer > 0;
    }

    get equippedWeaponId(): WeaponId {
        return this.equippedId;
    }

    hasWeapon(id: WeaponId): boolean {
    return this.inventory.has(id);
    }

    get equippedWeapon() {
        return WEAPONS[this.equippedId];
    }

    addWeapon(id: WeaponId) {
        if (this.inventory.has(id)) {
            return;
        }

        const weapon = WEAPONS[id];
        this.inventory.set(id, {
            mag: weapon.magSize,
            reserve: weapon.maxSpareAmmo,
        });
    }

    equip(id: WeaponId) {
        if (this.inventory.has(id) && id !== this.equippedId) {
            this.reloadTimer = 0;
            this.equippedId = id;
        }
    }

    getOwnedWeapons(): Weapon[] {
        return Array.from(this.inventory).map(([id, _]) => WEAPONS[id]);
    }

    getEquippedAmmo() {
        return this.inventory.get(this.equippedId)!;
    }

    consumeRound(): boolean {
        if (this.isReloading) {
            return false;
        }

        const ammo = this.getEquippedAmmo();
        if (ammo.mag <= 0) {
            return false;
        }

        ammo.mag--;
        return true;
    }

    beginReload() {
        const ammo = this.getEquippedAmmo();

        if (this.isReloading || ammo.mag >= this.equippedWeapon.magSize || ammo.reserve <= 0) {
            return;
        }

        this.reloadTimer = this.equippedWeapon.reloadTime;
    }

    updateReload(dt: number) {
        if (!this.isReloading) {
            return;
        }

        this.reloadTimer = Math.max(0, this.reloadTimer - dt);

        if (this.reloadTimer === 0) {
            const ammo = this.getEquippedAmmo();
            const roundsMissing = this.equippedWeapon.magSize - ammo.mag;
            const roundsLoaded = Math.min(roundsMissing, ammo.reserve);

            ammo.mag += roundsLoaded;
            ammo.reserve -= roundsLoaded;
        }
    }

    addAmmo(id: WeaponId, amount: number): boolean {
        const ammo = this.inventory.get(id);
        if (!ammo) return false;

        const added = Math.min(amount, WEAPONS[id].maxSpareAmmo - ammo.reserve);
        if (added <= 0) return false;

        ammo.reserve += added;
        return true;
    }
}