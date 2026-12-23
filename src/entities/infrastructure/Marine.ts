import * as THREE from "three";
import { WORLD } from "../../config/sceneConfig.ts";
import type { GeometryFactory } from "../../procedural/GeometryFactory.ts";
import type { MaterialFactory } from "../../procedural/MaterialFactory.ts";
import { mergeStaticGroup } from "../../procedural/MergeUtils.ts";

/** Rebocador procedural com percurso lento delimitado. */
export class Tugboat {
  readonly group = new THREE.Group();
  private time = 0;
  private pathRadius = 46;
  private center = new THREE.Vector3(96, 0, 104);
  private lights: THREE.Mesh[] = [];

  constructor(
    private geo: GeometryFactory,
    private mat: MaterialFactory,
  ) {
    this.group.name = "tugboat";
    const hullMat = this.mat.paintedSteel(0x1f3a52, 0.55, 0.4);
    const white = this.mat.paintedSteel(0xe4e6e8, 0.55, 0.25);
    const dark = this.mat.darkSteel();

    // casco
    const hull = new THREE.Mesh(this.geo.box(14, 2.6, 5.2), hullMat);
    hull.position.y = 1.0;
    hull.castShadow = true;
    this.group.add(hull);
    const bow = new THREE.Mesh(this.geo.cone(2.6, 4, 8), hullMat);
    bow.rotation.z = -Math.PI / 2;
    bow.position.set(8.5, 1.0, 0);
    this.group.add(bow);

    // faixa vermelha
    const stripe = new THREE.Mesh(this.geo.box(14.2, 0.5, 5.3), this.mat.paintedSteel(0x8f2f24, 0.6, 0.3));
    stripe.position.y = 0.1;
    this.group.add(stripe);

    // cabine
    const cabin = new THREE.Mesh(this.geo.box(5, 2.6, 3.6), white);
    cabin.position.set(1.5, 3.4, 0);
    cabin.castShadow = true;
    this.group.add(cabin);
    const cabinGlass = new THREE.Mesh(this.geo.box(5.1, 1.2, 3.7), this.mat.glass(0.7));
    cabinGlass.position.set(1.5, 3.8, 0);
    this.group.add(cabinGlass);

    // chaminé
    const funnel = new THREE.Mesh(this.geo.cylinder(0.7, 0.8, 3.2, 10), dark);
    funnel.position.set(-1.5, 6.2, 0);
    this.group.add(funnel);
    const funnelBand = new THREE.Mesh(this.geo.cylinder(0.72, 0.72, 0.6, 10), this.mat.paintedSteel(0xd8b21c, 0.6, 0.3));
    funnelBand.position.set(-1.5, 6.8, 0);
    this.group.add(funnelBand);

    // antena
    const antenna = new THREE.Mesh(this.geo.cylinder(0.06, 0.06, 3, 5), dark);
    antenna.position.set(2.5, 6.2, 0);
    this.group.add(antenna);

    // defensas
    const rubber = this.mat.rubber();
    for (const x of [-4, 0, 4]) {
      for (const side of [-1, 1]) {
        const fender = new THREE.Mesh(this.geo.cylinder(0.35, 0.35, 1.2, 8), rubber);
        fender.rotation.x = Math.PI / 2;
        fender.position.set(x, 1.2, side * 2.7);
        this.group.add(fender);
      }
    }

    // luzes de navegação
    for (const [x, y, z, color] of [
      [2.5, 7.8, 0, 0xffffff],
      [1.5, 5.2, 2.0, 0x2fbf5f],
      [1.5, 5.2, -2.0, 0xe03a2f],
    ] as const) {
      const light = new THREE.Mesh(this.geo.sphere(0.2, 6), this.mat.emissive(color, 2.2));
      light.position.set(x, y, z);
      this.group.add(light);
      this.lights.push(light);
    }

    this.group.position.copy(this.center);
    mergeStaticGroup(this.group);
  }

  update(delta: number): void {
    this.time += delta;
    const angle = this.time * 0.045;
    const x = this.center.x + Math.cos(angle) * this.pathRadius;
    const z = this.center.z + Math.sin(angle) * this.pathRadius * 0.55;
    this.group.position.set(x, Math.sin(this.time * 1.1) * 0.18, z);
    // orientação pela tangente
    const dx = -Math.sin(angle) * this.pathRadius;
    const dz = Math.cos(angle) * this.pathRadius * 0.55;
    this.group.rotation.y = Math.atan2(dx, dz);
    this.group.rotation.z = Math.sin(this.time * 0.8) * 0.02;

    const blink = Math.sin(this.time * 2.4) > 0.3 ? 2.4 : 0.4;
    for (const l of this.lights) {
      (l.material as THREE.MeshStandardMaterial).emissiveIntensity = blink;
    }
  }
}

/** Boias marítimas com luz intermitente e movimento vertical. */
export class Buoys {
  readonly group = new THREE.Group();
  private buoys: Array<{ mesh: THREE.Group; light: THREE.Mesh; phase: number }> = [];
  private time = 0;

  constructor(
    private geo: GeometryFactory,
    private mat: MaterialFactory,
  ) {
    this.group.name = "buoys";
    const positions: Array<[number, number, number]> = [
      [-120, 0, 120],
      [40, 0, 150],
      [150, 0, 70],
      [-60, 0, 170],
    ];
    positions.forEach(([x, y, z], i) => {
      const buoy = new THREE.Group();
      const body = new THREE.Mesh(this.geo.cylinder(0.9, 1.2, 2.4, 10), this.mat.paintedSteel(0xc02a22, 0.6, 0.3));
      body.position.y = 1.2;
      buoy.add(body);
      const band = new THREE.Mesh(this.geo.cylinder(0.95, 0.95, 0.5, 10), this.mat.paintedSteel(0xe8e8e0, 0.6, 0.2));
      band.position.y = 1.8;
      buoy.add(band);
      const top = new THREE.Mesh(this.geo.cylinder(0.12, 0.12, 2.2, 6), this.mat.darkSteel());
      top.position.y = 3.4;
      buoy.add(top);
      const light = new THREE.Mesh(this.geo.sphere(0.28, 8), this.mat.emissive(0xffb020, 2.4));
      light.position.y = 4.6;
      buoy.add(light);
      buoy.position.set(x, y, z);
      this.group.add(buoy);
      this.buoys.push({ mesh: buoy, light, phase: i * 1.7 });
    });
  }

  update(delta: number): void {
    this.time += delta;
    for (const b of this.buoys) {
      b.mesh.position.y = Math.sin(this.time * 1.2 + b.phase) * 0.35;
      b.mesh.rotation.z = Math.sin(this.time * 0.9 + b.phase) * 0.06;
      const blink = Math.sin(this.time * 2.6 + b.phase) > 0.2 ? 2.6 : 0.3;
      (b.light.material as THREE.MeshStandardMaterial).emissiveIntensity = blink;
    }
  }
}

/** Elementos marítimos auxiliares: quebra-mar e sinalização. */
export function createBreakwater(geo: GeometryFactory, mat: MaterialFactory): THREE.Group {
  const g = new THREE.Group();
  g.name = "breakwater";
  const rockMat = mat.paintedSteel(0x5a5a52, 0.95, 0.05);
  for (let i = 0; i < 14; i++) {
    const rock = new THREE.Mesh(geo.sphere(3 + (i % 3), 8), rockMat);
    rock.scale.set(1.4, 0.7, 1.2);
    rock.position.set(-150 + i * 22, 0.5, 190 + Math.sin(i) * 6);
    g.add(rock);
  }
  return g;
}

export const MARINE_WATER_LEVEL = WORLD.waterY;
