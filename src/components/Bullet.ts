import type { Component } from "../Component.ts";
import { vec3 } from "gl-matrix";

export class Bullet implements Component {
    constructor(public direction: vec3) {
        const n = vec3.normalize(vec3.create(), this.direction);
        this.directionalVelocity = vec3.scale(vec3.create(), n, this.velocity);
    }

    public velocity = 50;
    public damage = 25;
    public lifetime = 1;
    public directionalVelocity: vec3;
}