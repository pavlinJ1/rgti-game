import type { Component } from "../Component.ts";

export class Zombie implements Component {
    public moveSpeed = 2.0;
    public health = 100;
    public damage = 10;
    public attacking = false;
    public coolingDown = false;
    public attackRange = 1.1;
    public attackDuration = 0.5;
    public attackCooldown = 1.0;

    public resetAttack() {
        this.attacking = false;
        this.attackDuration = 0.5;
        this.attackCooldown = 1.0;
        this.coolingDown = false;
    }
}