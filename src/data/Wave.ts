import type { ZombieType } from "../components/Zombie.ts";

export class Wave {
    public number = 1
    public spawnInterval = 3;
    public spawnTimer = this.spawnInterval;
    public remainingToSpawn = 5;
    public preparationTimer = 0;
    public scoreMultiplier = 1.0;
    public damageMultiplier = 1.0;

    public nextWave() {
        this.number++;
        this.spawnInterval = Math.max(0.5, this.spawnInterval - 0.2);
        this.remainingToSpawn = 5 + (this.number - 1) * 2;
        this.spawnTimer = this.spawnInterval;
        this.preparationTimer = 10;
        this.scoreMultiplier = 1 + (this.number - 1) * 0.2;
        this.damageMultiplier = 1 + (this.number - 1) * 0.2;
    }

    chooseZombieType(availableTypes: Set<ZombieType>): ZombieType | null {
    let weights: Record<ZombieType, number> = {
        normal: 30, rotten: 70, armored: 0,
    };

    if (this.number >= 10) {
        weights = { normal: 40, rotten: 35, armored: 35 };
    } else if (this.number >= 8) {
        weights = { normal: 40, rotten: 30, armored: 30 };
    } else if (this.number >= 4) {
        weights = { normal: 45, rotten: 45, armored: 10 };
    } else if (this.number >= 2) {
        weights = { normal: 40, rotten: 60, armored: 0 };
    }

    const types = [...availableTypes].filter(type => weights[type] > 0);
    const total = types.reduce((sum, type) => sum + weights[type], 0);
    let roll = Math.random() * total;

    for (const type of types) {
        roll -= weights[type];
        if (roll < 0) return type;
    }

    return null;
    }
}