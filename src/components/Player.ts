import type { Component } from "../Component.ts";

export class Player implements Component {
    public angle = 0

    public moveSpeed = 5
    public health = 100
    public damage = 25
}

