import * as THREE from "three";

/**
 * Biblioteca de geometrias reutilizáveis e helpers de construção procedural.
 * Todas as geometrias são compartilhadas por chave para reduzir alocações.
 */
export class GeometryFactory {
  private cache = new Map<string, THREE.BufferGeometry>();

  private cached<T extends THREE.BufferGeometry>(key: string, build: () => T): T {
    const hit = this.cache.get(key);
    if (hit) return hit as T;
    const geo = build();
    this.cache.set(key, geo);
    return geo;
  }

  box(w: number, h: number, d: number): THREE.BoxGeometry {
    return this.cached(`box:${w}:${h}:${d}`, () => new THREE.BoxGeometry(w, h, d));
  }

  cylinder(rTop: number, rBottom: number, h: number, seg = 12): THREE.CylinderGeometry {
    return this.cached(`cyl:${rTop}:${rBottom}:${h}:${seg}`, () =>
      new THREE.CylinderGeometry(rTop, rBottom, h, seg),
    );
  }

  cone(r: number, h: number, seg = 12): THREE.ConeGeometry {
    return this.cached(`cone:${r}:${h}:${seg}`, () => new THREE.ConeGeometry(r, h, seg));
  }

  sphere(r: number, seg = 12): THREE.SphereGeometry {
    return this.cached(`sphere:${r}:${seg}`, () => new THREE.SphereGeometry(r, seg, seg));
  }

  plane(w: number, h: number): THREE.PlaneGeometry {
    return this.cached(`plane:${w}:${h}`, () => new THREE.PlaneGeometry(w, h));
  }

  torus(r: number, tube: number, seg = 12): THREE.TorusGeometry {
    return this.cached(`torus:${r}:${tube}:${seg}`, () => new THREE.TorusGeometry(r, tube, 8, seg));
  }

  /** Cria uma viga (barra) entre dois pontos. */
  beamBetween(
    a: THREE.Vector3,
    b: THREE.Vector3,
    thickness: number,
    material: THREE.Material,
    depth = thickness,
  ): THREE.Mesh {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const geo = this.box(thickness, len, depth);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.copy(a).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  /** Treliça planar: duas cordas + diagonais em zigue-zague. */
  truss(
    length: number,
    height: number,
    bays: number,
    thickness: number,
    material: THREE.Material,
  ): THREE.Group {
    const g = new THREE.Group();
    const half = length / 2;
    // cordas
    g.add(this.beamBetween(new THREE.Vector3(-half, 0, 0), new THREE.Vector3(half, 0, 0), thickness, material));
    g.add(this.beamBetween(new THREE.Vector3(-half, height, 0), new THREE.Vector3(half, height, 0), thickness, material));
    // montantes e diagonais
    const step = length / bays;
    for (let i = 0; i <= bays; i++) {
      const x = -half + i * step;
      g.add(this.beamBetween(new THREE.Vector3(x, 0, 0), new THREE.Vector3(x, height, 0), thickness * 0.8, material));
      if (i < bays) {
        const x2 = x + step;
        const up = i % 2 === 0;
        g.add(
          this.beamBetween(
            new THREE.Vector3(x, up ? 0 : height, 0),
            new THREE.Vector3(x2, up ? height : 0, 0),
            thickness * 0.7,
            material,
          ),
        );
      }
    }
    return g;
  }

  /** Guarda-corpo reto (postes + travessas). */
  railing(length: number, height: number, material: THREE.Material, posts = 0): THREE.Group {
    const g = new THREE.Group();
    const n = posts > 0 ? posts : Math.max(2, Math.round(length / 2.5));
    const step = length / n;
    for (let i = 0; i <= n; i++) {
      const x = -length / 2 + i * step;
      const post = new THREE.Mesh(this.box(0.08, height, 0.08), material);
      post.position.set(x, height / 2, 0);
      post.castShadow = true;
      g.add(post);
    }
    for (const y of [height, height * 0.55]) {
      const rail = new THREE.Mesh(this.box(length, 0.07, 0.07), material);
      rail.position.set(0, y, 0);
      rail.castShadow = true;
      g.add(rail);
    }
    return g;
  }

  /** Escada vertical com degraus. */
  ladder(height: number, width: number, material: THREE.Material): THREE.Group {
    const g = new THREE.Group();
    for (const x of [-width / 2, width / 2]) {
      const rail = new THREE.Mesh(this.box(0.07, height, 0.07), material);
      rail.position.set(x, height / 2, 0);
      rail.castShadow = true;
      g.add(rail);
    }
    const rungs = Math.max(2, Math.floor(height / 0.35));
    for (let i = 1; i < rungs; i++) {
      const rung = new THREE.Mesh(this.box(width, 0.05, 0.05), material);
      rung.position.set(0, (i / rungs) * height, 0);
      g.add(rung);
    }
    return g;
  }

  /** Roda/pneu com aro. */
  wheel(radius: number, width: number, tireMat: THREE.Material, rimMat: THREE.Material): THREE.Group {
    const g = new THREE.Group();
    const tire = new THREE.Mesh(this.cylinder(radius, radius, width, 16), tireMat);
    // eixo da roda ao longo de Z (lateral do veículo, cujo frente é +X)
    tire.rotation.x = Math.PI / 2;
    tire.castShadow = true;
    g.add(tire);
    const rim = new THREE.Mesh(this.cylinder(radius * 0.55, radius * 0.55, width * 1.04, 12), rimMat);
    rim.rotation.x = Math.PI / 2;
    g.add(rim);
    return g;
  }

  /** Cilindro entre dois pontos (cabos, tubulações). */
  tubeBetween(
    a: THREE.Vector3,
    b: THREE.Vector3,
    radius: number,
    material: THREE.Material,
    seg = 6,
  ): THREE.Mesh {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const geo = this.cylinder(radius, radius, len, seg);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.copy(a).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return mesh;
  }

  /** Cabo curvo (catenária aproximada) entre dois pontos. */
  cableCurve(
    a: THREE.Vector3,
    b: THREE.Vector3,
    sag: number,
    radius: number,
    material: THREE.Material,
  ): THREE.Mesh {
    const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    mid.y -= sag;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    const geo = new THREE.TubeGeometry(curve, 12, radius, 5, false);
    return new THREE.Mesh(geo, material);
  }

  dispose() {
    for (const geo of this.cache.values()) geo.dispose();
    this.cache.clear();
  }
}
