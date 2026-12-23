import * as THREE from "three";
import type { TextureFactory } from "../procedural/TextureFactory.ts";

const skyVertex = /* glsl */ `
  varying vec3 vWorldPosition;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorldPosition = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const skyFragment = /* glsl */ `
  uniform vec3 uTopColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uSunColor;
  uniform vec3 uSunDirection;
  uniform float uSunSize;
  uniform float uNightFactor;
  varying vec3 vWorldPosition;

  void main() {
    vec3 dir = normalize(vWorldPosition);
    float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 color = mix(uHorizonColor, uTopColor, pow(h, 0.65));

    // halo do sol
    float sunDot = max(dot(dir, normalize(uSunDirection)), 0.0);
    float halo = pow(sunDot, 24.0) * 0.55;
    float disc = smoothstep(1.0 - uSunSize, 1.0 - uSunSize * 0.6, sunDot);
    color += uSunColor * (halo + disc * 1.4);

    // estrelas à noite
    if (uNightFactor > 0.01) {
      vec2 uv = dir.xz / max(dir.y, 0.001);
      float star = fract(sin(dot(floor(uv * 180.0), vec2(12.9898, 78.233))) * 43758.5453);
      float twinkle = step(0.9975, star) * smoothstep(0.0, 0.35, dir.y);
      color += vec3(0.85, 0.9, 1.0) * twinkle * uNightFactor;
    }

    gl_FragColor = vec4(color, 1.0);
  }
`;

/**
 * Céu procedural (domo com shader de gradiente + sol + estrelas) e nuvens
 * estilizadas de baixo custo.
 */
export class Sky {
  readonly group = new THREE.Group();
  private dome: THREE.Mesh;
  private material: THREE.ShaderMaterial;
  private clouds: THREE.Sprite[] = [];
  private cloudGroup = new THREE.Group();
  private time = 0;

  constructor(textures: TextureFactory) {
    this.group.name = "sky";

    this.material = new THREE.ShaderMaterial({
      vertexShader: skyVertex,
      fragmentShader: skyFragment,
      uniforms: {
        uTopColor: { value: new THREE.Color(0x2f6fb0) },
        uHorizonColor: { value: new THREE.Color(0xbcd8ec) },
        uSunColor: { value: new THREE.Color(0xfff0c8) },
        uSunDirection: { value: new THREE.Vector3(0.4, 0.7, 0.5).normalize() },
        uSunSize: { value: 0.0012 },
        uNightFactor: { value: 0 },
      },
      side: THREE.BackSide,
      depthWrite: false,
    });

    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 20), this.material);
    this.dome.name = "sky-dome";
    this.group.add(this.dome);

    // nuvens estilizadas (sprites)
    const cloudTex = textures.cloudSprite();
    for (let i = 0; i < 22; i++) {
      const mat = new THREE.SpriteMaterial({
        map: cloudTex,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        fog: false,
      });
      const sprite = new THREE.Sprite(mat);
      const angle = (i / 22) * Math.PI * 2;
      const radius = 380 + (i % 5) * 90;
      sprite.position.set(
        Math.cos(angle) * radius,
        150 + (i % 4) * 45,
        Math.sin(angle) * radius,
      );
      const scale = 120 + (i % 3) * 60;
      sprite.scale.set(scale, scale * 0.45, 1);
      this.clouds.push(sprite);
      this.cloudGroup.add(sprite);
    }
    this.group.add(this.cloudGroup);
  }

  setColors(top: THREE.Color, horizon: THREE.Color, sun: THREE.Color): void {
    (this.material.uniforms.uTopColor!.value as THREE.Color).copy(top);
    (this.material.uniforms.uHorizonColor!.value as THREE.Color).copy(horizon);
    (this.material.uniforms.uSunColor!.value as THREE.Color).copy(sun);
  }

  setSunDirection(dir: THREE.Vector3): void {
    (this.material.uniforms.uSunDirection!.value as THREE.Vector3).copy(dir);
  }

  setNightFactor(f: number): void {
    this.material.uniforms.uNightFactor!.value = f;
    for (const c of this.clouds) {
      (c.material as THREE.SpriteMaterial).opacity = 0.55 * (1 - f * 0.7);
    }
  }

  update(delta: number): void {
    this.time += delta;
    this.cloudGroup.rotation.y += delta * 0.004;
  }
}
