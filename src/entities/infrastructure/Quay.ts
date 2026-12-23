import * as THREE from "three";
import { WORLD } from "../../config/sceneConfig.ts";
import type { GeometryFactory } from "../../procedural/GeometryFactory.ts";
import type { MaterialFactory } from "../../procedural/MaterialFactory.ts";
import { SeededRandom } from "../../procedural/SeededRandom.ts";
import { mergeStaticGroup } from "../../procedural/MergeUtils.ts";

/**
 * Cais industrial: plataforma de concreto, bordas, defensas, cabeços,
 * trilhos, sinalização e elementos de infraestrutura.
 */
export class Quay {
  readonly group = new THREE.Group();
  private rng: SeededRandom;

  constructor(
    private geo: GeometryFactory,
    private mat: MaterialFactory,
    seed: number,
  ) {
    this.group.name = "quay";
    this.rng = new SeededRandom(seed ^ 0x2f6e2b1);
    this.buildPlatform();
    this.buildEdgeDetails();
    this.buildSignage();
    this.buildUtilities();
    this.buildRoads();
    mergeStaticGroup(this.group);
  }

  private buildPlatform(): void {
    const { landHalfX, quayEdgeZ, quayWidth, quayY } = WORLD;
    const depth = quayWidth;
    const centerZ = quayEdgeZ - depth / 2;

    // plataforma principal do cais
    const deck = new THREE.Mesh(
      this.geo.box(landHalfX * 2, quayY, depth),
      this.mat.concrete(14, 4),
    );
    deck.position.set(0, quayY / 2, centerZ);
    deck.receiveShadow = true;
    deck.castShadow = true;
    this.group.add(deck);

    // parede frontal do cais (face para a água)
    const wall = new THREE.Mesh(
      this.geo.box(landHalfX * 2, quayY + 4, 1.2),
      this.mat.concrete(14, 2),
    );
    wall.position.set(0, (quayY - 4) / 2, quayEdgeZ - 0.6);
    wall.receiveShadow = true;
    this.group.add(wall);

    // terreno restante (pátio) em asfalto/concreto
    const yardDepth = quayEdgeZ - depth - WORLD.yardMinZ;
    const yardCenterZ = WORLD.yardMinZ + yardDepth / 2;
    const yard = new THREE.Mesh(
      this.geo.box(landHalfX * 2, 0.4, yardDepth),
      this.mat.asphalt(18, 12),
    );
    yard.position.set(0, 0.2, yardCenterZ);
    yard.receiveShadow = true;
    this.group.add(yard);

    // continente atrás do porto: estende-se até o horizonte
    const terrainBack = -1500;
    const terrainFront = WORLD.yardMinZ + 2;
    const terrainDepth = terrainFront - terrainBack;
    const terrain = new THREE.Mesh(
      this.geo.box(3200, 1.2, terrainDepth),
      this.mat.paintedSteel(0x39443a, 0.98, 0.0),
    );
    terrain.position.set(0, 0.05, (terrainFront + terrainBack) / 2);
    terrain.receiveShadow = true;
    this.group.add(terrain);

    // borda de proteção (guarda-corpo) ao longo da frente do cais
    const railMat = this.mat.paintedSteel(0xd8b21c, 0.6, 0.4);
    for (let x = -landHalfX + 4; x < landHalfX - 4; x += 8) {
      const post = new THREE.Mesh(this.geo.box(0.14, 1.1, 0.14), railMat);
      post.position.set(x, quayY + 0.55, quayEdgeZ - 1.2);
      this.group.add(post);
    }
    for (const y of [quayY + 1.1, quayY + 0.6]) {
      const rail = new THREE.Mesh(this.geo.box(landHalfX * 2 - 8, 0.08, 0.08), railMat);
      rail.position.set(0, y, quayEdgeZ - 1.2);
      this.group.add(rail);
    }

    // juntas de dilatação (linhas discretas)
    const jointMat = this.mat.paintedSteel(0x5a5a56, 0.9, 0.1);
    for (let x = -landHalfX + 20; x < landHalfX; x += 20) {
      const joint = new THREE.Mesh(this.geo.box(0.12, 0.04, depth - 2), jointMat);
      joint.position.set(x, quayY + 0.02, centerZ);
      this.group.add(joint);
    }
  }

  private buildEdgeDetails(): void {
    const { landHalfX, quayEdgeZ, quayY } = WORLD;

    // defensas de borracha
    const rubber = this.mat.rubber();
    for (let x = -landHalfX + 10; x < landHalfX - 10; x += 14) {
      const fender = new THREE.Mesh(this.geo.cylinder(0.7, 0.7, 2.4, 10), rubber);
      fender.rotation.x = Math.PI / 2;
      fender.position.set(x, quayY - 1.6, quayEdgeZ + 0.4);
      this.group.add(fender);
    }

    // cabeços de amarração
    const dark = this.mat.darkSteel();
    for (let x = -landHalfX + 16; x < landHalfX - 16; x += 22) {
      const bollard = new THREE.Mesh(this.geo.cylinder(0.42, 0.5, 1.0, 10), dark);
      bollard.position.set(x, quayY + 0.5, quayEdgeZ - 2.6);
      bollard.castShadow = true;
      this.group.add(bollard);
      const cap = new THREE.Mesh(this.geo.cylinder(0.62, 0.62, 0.18, 10), dark);
      cap.position.set(x, quayY + 1.05, quayEdgeZ - 2.6);
      this.group.add(cap);
    }

    // escadas de acesso à água
    for (const x of [-70, 0, 70]) {
      const ladder = this.geo.ladder(quayY + 3, 0.9, dark);
      ladder.position.set(x, -1.5, quayEdgeZ + 0.2);
      this.group.add(ladder);
    }

    // trilhos do guindaste
    const railMat = this.mat.galvanized();
    for (const dz of [-9, 9]) {
      const rail = new THREE.Mesh(this.geo.box(landHalfX * 2 - 20, 0.16, 0.5), railMat);
      rail.position.set(0, quayY + 0.08, WORLD.craneRailZ + dz);
      this.group.add(rail);
    }

    // canaletas / caixas de inspeção
    const boxMat = this.mat.paintedSteel(0x4a4f55, 0.7, 0.4);
    for (let x = -landHalfX + 30; x < landHalfX - 20; x += 34) {
      const box = new THREE.Mesh(this.geo.box(1.4, 0.12, 1.0), boxMat);
      box.position.set(x, quayY + 0.06, quayEdgeZ - 8);
      this.group.add(box);
    }
  }

  private buildSignage(): void {
    const { landHalfX, quayEdgeZ, quayY } = WORLD;

    // faixas amarelas de segurança ao longo do cais
    const yellow = this.mat.paintedSteel(0xd8b21c, 0.8, 0.1);
    for (const z of [quayEdgeZ - 4.5, quayEdgeZ - 12]) {
      const stripe = new THREE.Mesh(this.geo.box(landHalfX * 2 - 16, 0.04, 0.4), yellow);
      stripe.position.set(0, quayY + 0.03, z);
      this.group.add(stripe);
    }

    // faixas zebradas nas áreas de exclusão
    for (const x of [-90, -30, 30, 90]) {
      const hazard = new THREE.Mesh(this.geo.box(6, 0.04, 1.2), this.mat.hazard());
      hazard.position.set(x, quayY + 0.03, quayEdgeZ - 6);
      this.group.add(hazard);
    }

    // setas direcionais no piso
    const arrowMat = this.mat.arrowMarking();
    for (let x = -landHalfX + 24; x < landHalfX - 20; x += 30) {
      const arrow = new THREE.Mesh(this.geo.plane(4, 4), arrowMat);
      arrow.rotation.x = -Math.PI / 2;
      arrow.rotation.z = Math.PI / 2;
      arrow.position.set(x, quayY + 0.04, quayEdgeZ - 16);
      this.group.add(arrow);
    }

    // faixas de pedestres
    const crossMat = this.mat.crosswalk();
    for (const x of [-60, 20, 80]) {
      const cross = new THREE.Mesh(this.geo.plane(8, 4), crossMat);
      cross.rotation.x = -Math.PI / 2;
      cross.position.set(x, quayY + 0.04, quayEdgeZ - 20);
      this.group.add(cross);
    }

    // placas de identificação do terminal
    const signMat = this.mat.sign("TERMINAL PORTO SUL", "#12324a", "#e8f4ff");
    for (const x of [-100, 100]) {
      const post = new THREE.Mesh(this.geo.box(0.3, 5, 0.3), this.mat.darkSteel());
      post.position.set(x, quayY + 2.5, quayEdgeZ - 24);
      this.group.add(post);
      const plate = new THREE.Mesh(this.geo.plane(9, 2.2), signMat);
      plate.position.set(x, quayY + 5.2, quayEdgeZ - 24);
      this.group.add(plate);
    }

    // placas de velocidade
    const speedMat = this.mat.sign("20", "#f0f0e8", "#1b1b1b");
    for (const x of [-40, 60]) {
      const post = new THREE.Mesh(this.geo.box(0.16, 2.6, 0.16), this.mat.galvanized());
      post.position.set(x, quayY + 1.3, quayEdgeZ - 28);
      this.group.add(post);
      const plate = new THREE.Mesh(this.geo.plane(1.4, 1.4), speedMat);
      plate.position.set(x, quayY + 2.8, quayEdgeZ - 28);
      this.group.add(plate);
    }
  }

  private buildUtilities(): void {
    const { landHalfX, quayEdgeZ, quayY } = WORLD;
    const pipeMat = this.mat.paintedSteel(0x8a8f96, 0.5, 0.7);

    // tubulações ao longo do cais
    for (const dz of [0, 0.7]) {
      const pipe = new THREE.Mesh(this.geo.cylinder(0.18, 0.18, landHalfX * 2 - 40, 8), pipeMat);
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(0, quayY + 0.5 + dz, quayEdgeZ - 30);
      this.group.add(pipe);
    }
    // suportes das tubulações
    for (let x = -landHalfX + 30; x < landHalfX - 20; x += 18) {
      const support = new THREE.Mesh(this.geo.box(0.3, 0.9, 1.6), this.mat.darkSteel());
      support.position.set(x, quayY + 0.45, quayEdgeZ - 30);
      this.group.add(support);
    }

    // hidrantes
    const red = this.mat.paintedSteel(0xb02a22, 0.6, 0.3);
    for (const x of [-80, -10, 50, 110]) {
      const hydrant = new THREE.Mesh(this.geo.cylinder(0.22, 0.26, 1.1, 8), red);
      hydrant.position.set(x, quayY + 0.55, quayEdgeZ - 26);
      this.group.add(hydrant);
      const cap = new THREE.Mesh(this.geo.sphere(0.24, 8), red);
      cap.position.set(x, quayY + 1.15, quayEdgeZ - 26);
      this.group.add(cap);
    }

    // cones e barreiras
    const coneMat = this.mat.plastic(0xe06a1c);
    for (let i = 0; i < 14; i++) {
      const x = this.rng.range(-landHalfX + 20, landHalfX - 20);
      const z = this.rng.range(quayEdgeZ - 26, quayEdgeZ - 6);
      const cone = new THREE.Mesh(this.geo.cone(0.28, 0.8, 8), coneMat);
      cone.position.set(x, quayY + 0.4, z);
      this.group.add(cone);
      const base = new THREE.Mesh(this.geo.box(0.6, 0.06, 0.6), this.mat.rubber());
      base.position.set(x, quayY + 0.03, z);
      this.group.add(base);
    }

    // caixas metálicas / quadros elétricos
    for (const x of [-110, -50, 40, 100]) {
      const cabinet = new THREE.Mesh(this.geo.box(1.6, 2.0, 0.9), this.mat.paintedSteel(0x5a6a72, 0.6, 0.4));
      cabinet.position.set(x, quayY + 1.0, quayEdgeZ - 32);
      cabinet.castShadow = true;
      this.group.add(cabinet);
    }
  }

  /** Vias internas de circulação de veículos (acesso e anel do pátio). */
  private buildRoads(): void {
    const { landHalfX, quayEdgeZ } = WORLD;
    const roadMat = this.mat.asphalt(8, 4);
    const lineMat = this.mat.paintedSteel(0xe8e8e0, 0.9, 0.1);

    // via norte-sul: portaria → cais
    const nsLength = quayEdgeZ - WORLD.yardMinZ;
    const ns = new THREE.Mesh(this.geo.box(14, 0.02, nsLength), roadMat);
    ns.position.set(4, 0.395, (quayEdgeZ + WORLD.yardMinZ) / 2);
    ns.receiveShadow = true;
    this.group.add(ns);

    // via leste-oeste: circulação entre pátio e cais
    const ew = new THREE.Mesh(this.geo.box(landHalfX * 2, 0.02, 14), roadMat);
    ew.position.set(0, 0.395, 14);
    ew.receiveShadow = true;
    this.group.add(ew);

    // faixas centrais tracejadas
    for (let z = WORLD.yardMinZ + 4; z < quayEdgeZ - 4; z += 8) {
      const dash = new THREE.Mesh(this.geo.box(0.3, 0.01, 3), lineMat);
      dash.position.set(4, 0.41, z);
      this.group.add(dash);
    }
    for (let x = -landHalfX + 4; x < landHalfX - 4; x += 8) {
      const dash = new THREE.Mesh(this.geo.box(3, 0.01, 0.3), lineMat);
      dash.position.set(x, 0.41, 14);
      this.group.add(dash);
    }
  }
}
