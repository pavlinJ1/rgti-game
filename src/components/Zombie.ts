import type { Component } from "../Component.ts";

export class Zombie implements Component {
    public moveSpeed = 2.0;
    public health = 100;
    public damage = 10;
}