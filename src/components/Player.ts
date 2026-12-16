import type { Component } from "../Component.ts";

export class Player implements Component {
    public moveSpeed = 5;
    public health = 100;
    public score = 0;
    public currentAnimation = "idle";
}



