export class Wave {
    public number = 1
    public spawnInterval = 3;
    public spawnTimer = this.spawnInterval;
    public remainingToSpawn = 5;

    public nextWave() {
        this.number++;
        this.spawnInterval = Math.max(0.5, this.spawnInterval - 0.2);
        this.remainingToSpawn = 5 + (this.number - 1) * 2;
        this.spawnTimer = this.spawnInterval;
    }
}