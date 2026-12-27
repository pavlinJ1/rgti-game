import type { Component } from "../Component.ts";
import type { WeaponId } from "./WeaponInventory.ts";

export type PickupItem =
    | { kind: "weapon"; weaponId: WeaponId }
    | { kind: "medkit" }
    | { kind: "ammo" };

export class Pickup implements Component {
    constructor(public item: PickupItem) {}

    public pickupRadius = 0.5;
}