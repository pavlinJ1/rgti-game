import type { Component } from "../Component.ts";

const ZOMBIE_TYPES = {
    normal:  {
        health: 100,
        moveSpeed: 2.0,
        damage: 10,
        score_multiplier: 1.0
    },
    rotten:  {
        health: 70,
        moveSpeed: 2.5,
        damage: 8,
        score_multiplier: 0.8
    },
    armored: {
        health: 180,
        moveSpeed: 1.4,
        damage: 15,
        score_multiplier: 2.0
    },
};

export type ZombieType = keyof typeof ZOMBIE_TYPES;

export class Zombie implements Component {
    constructor(public type: ZombieType) {
        const zombieStats = ZOMBIE_TYPES[type];
        this.health = zombieStats.health;
        this.moveSpeed = zombieStats.moveSpeed;
        this.damage = zombieStats.damage;
        this.score_multiplier = zombieStats.score_multiplier;
    }
    
    public health: number;
    public moveSpeed: number;
    public damage: number;
    public score_multiplier: number;

    public attacking = false;
    public coolingDown = false;
    public attackRange = 1.1;
    public attackDuration = 0.5;
    public attackCooldown = 1.0;
    public isStunned = false;
    public stunnedTime = 1.0;

    public resetAttack() {
        this.attacking = false;
        this.attackDuration = 0.5;
        this.attackCooldown = 1.0;
        this.coolingDown = false;
    }

    public stun() {
        this.isStunned = true;
        this.moveSpeed *= 0.5;
    }

    public unStun() {
        this.isStunned = false;
        this.moveSpeed *= 2.0;
        this.stunnedTime = 1.0;
    }
}