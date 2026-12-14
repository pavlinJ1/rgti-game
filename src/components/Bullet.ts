import type { Component } from "../Component.ts";
import { vec3 } from "gl-matrix";

export class Bullet implements Component {
    constructor(private direction: vec3, public damage:number) {
        const n = vec3.normalize(vec3.create(), this.direction);
        this.directionalVelocity = vec3.scale(vec3.create(), n, this.velocity);
    }

    public velocity = 50;
    public lifetime = 1;
    public directionalVelocity: vec3;
}