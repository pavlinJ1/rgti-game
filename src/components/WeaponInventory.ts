import type { Component } from "../Component.ts";

export const WEAPONS = {
    rifle: {
        name: "Semi-Automatic Rifle",
        damage: 25,
        fireRate: 2,
        fireMode: "semi",
        spreadDegrees: 10,
        magSize: 10,
        maxSpareAmmo: 30,
    },
    smg: {
        name: "Sub Machine Gun",
        damage: 20,
        fireRate: 10,
        fireMode: "auto",
        spreadDegrees: 12,
        magSize: 30,
        maxSpareAmmo: 90,
    },
    ar: {
        name: "Assault Rifle",
        damage: 35,
        fireRate: 7,
        fireMode: "auto",
        spreadDegrees: 5,
        magSize: 30,
        maxSpareAmmo: 90,
    },
    sniper: {
        name: "Sniper Rifle",
        damage: 150,
        fireRate: 0.5,
        fireMode: "semi",
        spreadDegrees: 1,
        magSize: 5,
        maxSpareAmmo: 15,
    }
};


export type WeaponId = keyof typeof WEAPONS;
export type Weapon = (typeof WEAPONS)[WeaponId];

export class WeaponInventory implements Component {
    private inventory = new Map<WeaponId, { mag: number; reserve: number }>();

    constructor() {
        this.addWeapon("rifle");
    }
    private equippedId: WeaponId = "rifle";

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
        if (this.inventory.has(id)) {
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
        const ammo = this.getEquippedAmmo();
        if (ammo.mag <= 0) {
            return false;
        }

        ammo.mag--;
        return true;
    }

    reload() {
        const ammo = this.getEquippedAmmo();
        const roundsMissing = this.equippedWeapon.magSize - ammo.mag;
        const roundsLoaded = Math.min(roundsMissing, ammo.reserve);

        ammo.mag += roundsLoaded;
        ammo.reserve -= roundsLoaded;
    }
}