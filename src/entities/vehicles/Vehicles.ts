import * as THREE from "three";
import type { GeometryFactory } from "../../procedural/GeometryFactory.ts";
import type { MaterialFactory } from "../../procedural/MaterialFactory.ts";
import { ContainerFactory, CONTAINER_PALETTE } from "../container/ContainerFactory.ts";
import { mergeStaticGroup } from "../../procedural/MergeUtils.ts";

/** Caminhão de transporte de contêiner. */
export class Truck {
  readonly group = new THREE.Group();
  readonly wheels: THREE.Object3D[] = [];
  readonly id: string;
  private headlights: THREE.Mesh[] = [];
  private taillights: THREE.Mesh[] = [];
  private container: THREE.Group | null = null;

  constructor(
    private geo: GeometryFactory,
    private mat: MaterialFactory,
    private containerFactory: ContainerFactory,
    id: string,
    color: number,
    withContainer: boolean,
  ) {
    this.id = id;
    this.group.name = `truck:${id}`;

    const cabMat = this.mat.paintedSteel(color, 0.45, 0.5);
    const dark = this.mat.darkSteel();
    const rubber = this.mat.rubber();

    // chassi
    const chassis = new THREE.Mesh(this.geo.box(15.5, 0.5, 2.2), dark);
    chassis.position.set(0, 1.15, 0);
    chassis.castShadow = true;
    this.group.add(chassis);

    // cabine
    const cab = new THREE.Mesh(this.geo.box(3.2, 2.6, 2.4), cabMat);
    cab.position.set(6.2, 2.6, 0);
    cab.castShadow = true;
    this.group.add(cab);

    // para-brisa
    const windshield = new THREE.Mesh(this.geo.box(0.12, 1.2, 2.1), this.mat.glass(0.7));
    windshield.position.set(7.85, 3.0, 0);
    this.group.add(windshield);

    // janelas laterais
    for (const side of [-1, 1]) {
      const win = new THREE.Mesh(this.geo.box(1.6, 1.0, 0.1), this.mat.glass(0.7));
      win.position.set(6.2, 3.0, side * 1.22);
      this.group.add(win);
    }

    // retrovisores
    for (const side of [-1, 1]) {
      const mirror = new THREE.Mesh(this.geo.box(0.2, 0.5, 0.12), dark);
      mirror.position.set(7.6, 3.0, side * 1.5);
      this.group.add(mirror);
    }

    // para-choque
    const bumper = new THREE.Mesh(this.geo.box(0.4, 0.5, 2.5), dark);
    bumper.position.set(7.9, 1.2, 0);
    this.group.add(bumper);

    // faróis
    for (const side of [-1, 1]) {
      const head = new THREE.Mesh(this.geo.box(0.16, 0.32, 0.5), this.mat.emissive(0xfff0c0, 1.8));
      head.position.set(7.95, 1.7, side * 0.85);
      this.group.add(head);
      this.headlights.push(head);
    }

    // lanternas traseiras
    for (const side of [-1, 1]) {
      const tail = new THREE.Mesh(this.geo.box(0.16, 0.3, 0.4), this.mat.emissive(0xe03a2f, 1.6));
      tail.position.set(-7.8, 1.6, side * 0.9);
      this.group.add(tail);
      this.taillights.push(tail);
    }

    // tanque de combustível
    const tank = new THREE.Mesh(this.geo.cylinder(0.45, 0.45, 1.6, 10), this.mat.galvanized());
    tank.rotation.z = Math.PI / 2;
    tank.position.set(3.6, 1.0, 1.2);
    this.group.add(tank);

    // rodas
    const wheelPositions: Array<[number, number]> = [
      [6.0, 1.25],
      [6.0, -1.25],
      [2.0, 1.25],
      [2.0, -1.25],
      [-2.5, 1.25],
      [-2.5, -1.25],
      [-6.0, 1.25],
      [-6.0, -1.25],
    ];
    for (const [x, z] of wheelPositions) {
      const wheel = this.geo.wheel(0.62, 0.42, rubber, dark);
      wheel.position.set(x, 0.62, z);
      this.group.add(wheel);
      this.wheels.push(wheel);
    }

    // carreta (suporte)
    const trailer = new THREE.Mesh(this.geo.box(12.4, 0.35, 2.4), dark);
    trailer.position.set(-1.6, 1.55, 0);
    this.group.add(trailer);

    if (withContainer) {
      const c = this.containerFactory.create({
        type: "40ft",
        color: CONTAINER_PALETTE[Math.floor(Math.random() * CONTAINER_PALETTE.length)]!,
        withDoors: true,
        withCorners: true,
      });
      c.position.set(-1.6, 3.05, 0);
      this.group.add(c);
      this.container = c;
    }

    for (const w of this.wheels) w.userData.noMerge = true;
    mergeStaticGroup(this.group);
  }

  setLightsOn(on: boolean): void {
    for (const l of this.headlights) {
      (l.material as THREE.MeshStandardMaterial).emissiveIntensity = on ? 2.2 : 0.15;
    }
    for (const l of this.taillights) {
      (l.material as THREE.MeshStandardMaterial).emissiveIntensity = on ? 1.8 : 0.15;
    }
  }

  rotateWheels(distance: number): void {
    const angle = distance / 0.62;
    for (const w of this.wheels) w.rotation.x += angle;
  }

  getContainer(): THREE.Group | null {
    return this.container;
  }
}

/** Empilhadeira industrial com garfos móveis. */
export class Forklift {
  readonly group = new THREE.Group();
  private forks = new THREE.Group();
  private mast = new THREE.Group();
  private forkHeight = 0;
  private time = 0;
  private wheels: THREE.Object3D[] = [];

  constructor(
    private geo: GeometryFactory,
    private mat: MaterialFactory,
  ) {
    this.group.name = "forklift";
    const bodyMat = this.mat.paintedSteel(0xd8a020, 0.5, 0.4);
    const dark = this.mat.darkSteel();

    const body = new THREE.Mesh(this.geo.box(3.2, 1.2, 1.8), bodyMat);
    body.position.set(0, 1.0, 0);
    body.castShadow = true;
    this.group.add(body);

    // contrapeso
    const counter = new THREE.Mesh(this.geo.box(1.0, 1.0, 1.7), dark);
    counter.position.set(-1.8, 1.0, 0);
    this.group.add(counter);

    // cabine / estrutura de proteção
    const cageMat = dark;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = new THREE.Mesh(this.geo.box(0.12, 1.8, 0.12), cageMat);
        post.position.set(sx * 0.9, 2.4, sz * 0.8);
        this.group.add(post);
      }
    }
    const roof = new THREE.Mesh(this.geo.box(2.0, 0.12, 1.8), cageMat);
    roof.position.set(0, 3.3, 0);
    this.group.add(roof);

    // assento
    const seat = new THREE.Mesh(this.geo.box(0.7, 0.5, 0.7), this.mat.rubber());
    seat.position.set(-0.3, 1.85, 0);
    this.group.add(seat);

    // mastro
    for (const sz of [-1, 1]) {
      const rail = new THREE.Mesh(this.geo.box(0.16, 3.4, 0.16), dark);
      rail.position.set(1.7, 2.2, sz * 0.55);
      this.mast.add(rail);
    }
    const cross = new THREE.Mesh(this.geo.box(0.16, 0.16, 1.2), dark);
    cross.position.set(1.7, 3.9, 0);
    this.mast.add(cross);
    this.group.add(this.mast);

    // cilindros hidráulicos estilizados
    for (const sz of [-1, 1]) {
      const cyl = new THREE.Mesh(this.geo.cylinder(0.1, 0.1, 2.6, 8), this.mat.galvanized());
      cyl.position.set(1.55, 2.0, sz * 0.35);
      this.group.add(cyl);
    }

    // garfos móveis
    for (const sz of [-1, 1]) {
      const fork = new THREE.Mesh(this.geo.box(1.6, 0.12, 0.18), dark);
      fork.position.set(0.8, 0, sz * 0.4);
      this.forks.add(fork);
    }
    const forkBack = new THREE.Mesh(this.geo.box(0.14, 1.0, 1.1), dark);
    forkBack.position.set(0, 0.5, 0);
    this.forks.add(forkBack);
    this.forks.position.set(1.75, 0.4, 0);
    this.group.add(this.forks);

    // luz de advertência
    const beacon = new THREE.Mesh(this.geo.sphere(0.16, 6), this.mat.emissive(0xffb020, 2.2));
    beacon.position.set(-0.6, 3.5, 0);
    this.group.add(beacon);

    // rodas
    for (const [x, z] of [
      [1.0, 0.95],
      [1.0, -0.95],
      [-1.1, 0.95],
      [-1.1, -0.95],
    ] as const) {
      const wheel = this.geo.wheel(0.45, 0.3, this.mat.rubber(), dark);
      wheel.position.set(x, 0.45, z);
      this.group.add(wheel);
      this.wheels.push(wheel);
    }

    this.forks.userData.noMerge = true;
    mergeStaticGroup(this.group);
  }

  update(delta: number): void {
    this.time += delta;
    // ciclo demonstrativo dos garfos
    this.forkHeight = (Math.sin(this.time * 0.6) * 0.5 + 0.5) * 2.2;
    this.forks.position.y = 0.4 + this.forkHeight;
  }
}

/** Reach stacker para movimentação de contêineres. */
export class ReachStacker {
  readonly group = new THREE.Group();
  private boom = new THREE.Group();
  private spreader = new THREE.Group();
  private wheels: THREE.Object3D[] = [];
  private time = 0;

  constructor(
    private geo: GeometryFactory,
    private mat: MaterialFactory,
  ) {
    this.group.name = "reach-stacker";
    const bodyMat = this.mat.paintedSteel(0xc02a22, 0.5, 0.4);
    const dark = this.mat.darkSteel();

    // chassi pesado
    const chassis = new THREE.Mesh(this.geo.box(8.5, 1.6, 3.2), bodyMat);
    chassis.position.set(0, 1.6, 0);
    chassis.castShadow = true;
    this.group.add(chassis);

    // contrapeso
    const counter = new THREE.Mesh(this.geo.box(2.2, 1.8, 3.0), dark);
    counter.position.set(-4.2, 1.8, 0);
    this.group.add(counter);

    // cabine
    const cab = new THREE.Mesh(this.geo.box(2.4, 2.2, 2.4), bodyMat);
    cab.position.set(1.2, 3.2, 0);
    cab.castShadow = true;
    this.group.add(cab);
    const cabGlass = new THREE.Mesh(this.geo.box(2.5, 1.2, 2.5), this.mat.glass(0.7));
    cabGlass.position.set(1.2, 3.5, 0);
    this.group.add(cabGlass);

    // braço telescópico articulado
    const boomBase = new THREE.Mesh(this.geo.box(1.2, 1.0, 1.4), dark);
    boomBase.position.set(0, 0, 0);
    this.boom.add(boomBase);

    const boomArm = new THREE.Mesh(this.geo.box(11, 0.9, 1.0), bodyMat);
    boomArm.position.set(5.5, 0, 0);
    boomArm.castShadow = true;
    this.boom.add(boomArm);

    const boomExt = new THREE.Mesh(this.geo.box(5, 0.6, 0.7), dark);
    boomExt.position.set(12.5, 0, 0);
    this.boom.add(boomExt);

    // cilindros hidráulicos
    const cyl = new THREE.Mesh(this.geo.cylinder(0.16, 0.16, 5, 8), this.mat.galvanized());
    cyl.rotation.z = Math.PI / 2;
    cyl.position.set(3.5, -0.8, 0);
    this.boom.add(cyl);

    this.boom.position.set(0.5, 3.0, 0);
    this.boom.rotation.z = 0.35;
    this.group.add(this.boom);

    // spreader
    const spreaderFrame = new THREE.Mesh(this.geo.box(2.4, 0.4, 12.2), this.mat.paintedSteel(0xe0b020, 0.5, 0.4));
    this.spreader.add(spreaderFrame);
    this.spreader.position.set(14.5, 0, 0);
    this.boom.add(this.spreader);

    // luzes
    for (const sz of [-1, 1]) {
      const lamp = new THREE.Mesh(this.geo.sphere(0.2, 6), this.mat.emissive(0xfff0c0, 1.8));
      lamp.position.set(2.4, 4.4, sz * 0.9);
      this.group.add(lamp);
    }

    // pneus industriais
    for (const [x, z] of [
      [2.6, 1.7],
      [2.6, -1.7],
      [-2.6, 1.7],
      [-2.6, -1.7],
    ] as const) {
      const wheel = this.geo.wheel(0.95, 0.7, this.mat.rubber(), dark);
      wheel.position.set(x, 0.95, z);
      this.group.add(wheel);
      this.wheels.push(wheel);
    }

    this.boom.userData.noMerge = true;
    mergeStaticGroup(this.group);
  }

  update(delta: number): void {
    this.time += delta;
    // movimentação angular e extensão visual do braço
    this.boom.rotation.z = 0.35 + Math.sin(this.time * 0.45) * 0.22;
    this.spreader.position.x = 14.5 + Math.sin(this.time * 0.45) * 1.2;
  }
}
