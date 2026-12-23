import * as THREE from "three";
import { WORLD } from "../config/sceneConfig.ts";

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uWaveHeight;
  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying float vWave;

  void main() {
    vec3 pos = position;
    float t = uTime;
    // ondas somadas (baixa frequência, custo baixo)
    float w1 = sin(pos.x * 0.055 + t * 0.9) * 0.55;
    float w2 = sin(pos.z * 0.075 - t * 1.15) * 0.45;
    float w3 = sin((pos.x + pos.z) * 0.12 + t * 1.7) * 0.22;
    float w4 = sin((pos.x - pos.z) * 0.19 - t * 2.1) * 0.12;
    float wave = (w1 + w2 + w3 + w4) * uWaveHeight;
    pos.y += wave;
    vWave = wave;

    // normal aproximada por derivadas analíticas
    float dx = cos(pos.x * 0.055 + t * 0.9) * 0.55 * 0.055
             + cos((pos.x + pos.z) * 0.12 + t * 1.7) * 0.22 * 0.12
             + cos((pos.x - pos.z) * 0.19 - t * 2.1) * 0.12 * 0.19;
    float dz = cos(pos.z * 0.075 - t * 1.15) * 0.45 * 0.075
             + cos((pos.x + pos.z) * 0.12 + t * 1.7) * 0.22 * 0.12
             - cos((pos.x - pos.z) * 0.19 - t * 2.1) * 0.12 * 0.19;
    vNormal = normalize(vec3(-dx * uWaveHeight, 1.0, -dz * uWaveHeight));

    vec4 world = modelMatrix * vec4(pos, 1.0);
    vWorldPos = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uTime;
  uniform vec3 uDeepColor;
  uniform vec3 uShallowColor;
  uniform vec3 uSkyColor;
  uniform vec3 uSunColor;
  uniform vec3 uSunDirection;
  uniform float uSunIntensity;
  uniform float uNightFactor;
  uniform float uRainFactor;
  uniform float uFogDensity;
  uniform vec3 uFogColor;
  uniform float uQuayZ;
  uniform float uLandHalfX;
  uniform float uLandMinZ;

  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying float vWave;

  // ruído simples para espuma
  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  void main() {
    // descarta a água sob o continente e sob o porto (evita ondas no piso)
    if (vWorldPos.z < uLandMinZ) discard;
    if (vWorldPos.z < uQuayZ && abs(vWorldPos.x) < uLandHalfX) discard;

    vec3 N = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uSunDirection);

    // Fresnel
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);
    fresnel = clamp(fresnel, 0.0, 1.0);

    // cor base por profundidade aparente
    float depthMix = clamp(0.5 + vWave * 0.35, 0.0, 1.0);
    vec3 base = mix(uDeepColor, uShallowColor, depthMix);

    // reflexo do céu
    vec3 color = mix(base, uSkyColor, fresnel * 0.75);

    // brilho especular do sol
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0), 180.0);
    color += uSunColor * spec * uSunIntensity * 1.6;

    // reflexos estilizados das luzes portuárias à noite
    if (uNightFactor > 0.01) {
      float shimmer = noise(vec2(vWorldPos.x * 0.12, vWorldPos.z * 0.12 + uTime * 0.35));
      float band = smoothstep(0.35, 0.85, shimmer);
      float nearQuay = smoothstep(uQuayZ + 70.0, uQuayZ - 5.0, vWorldPos.z);
      color += vec3(1.0, 0.78, 0.42) * band * nearQuay * uNightFactor * 0.35;
    }

    // espuma discreta junto ao cais e ao casco
    float foamNoise = noise(vec2(vWorldPos.x * 1.4, vWorldPos.z * 1.4 + uTime * 0.5));
    float edge = smoothstep(uQuayZ + 3.0, uQuayZ - 0.5, vWorldPos.z);
    float foam = edge * smoothstep(0.62, 0.92, foamNoise) * 0.35;
    // espuma ao redor do navio (faixa aproximada)
    float shipBand = smoothstep(13.0, 10.0, abs(vWorldPos.z - 78.0)) * smoothstep(82.0, 78.0, abs(vWorldPos.x + 6.0));
    foam += shipBand * smoothstep(0.68, 0.95, foamNoise) * 0.22;
    color = mix(color, vec3(0.92, 0.95, 0.97), clamp(foam, 0.0, 0.5));

    // chuva: mais escuro e mais especular
    color *= mix(1.0, 0.82, uRainFactor);

    // neblina
    float dist = length(cameraPosition - vWorldPos);
    float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
    color = mix(color, uFogColor, clamp(fogFactor, 0.0, 1.0));

    gl_FragColor = vec4(color, 1.0);
  }
`;

export interface WaterUniforms {
  uTime: { value: number };
  uWaveHeight: { value: number };
  uDeepColor: { value: THREE.Color };
  uShallowColor: { value: THREE.Color };
  uSkyColor: { value: THREE.Color };
  uSunColor: { value: THREE.Color };
  uSunDirection: { value: THREE.Vector3 };
  uSunIntensity: { value: number };
  uNightFactor: { value: number };
  uRainFactor: { value: number };
  uFogDensity: { value: number };
  uFogColor: { value: THREE.Color };
  uQuayZ: { value: number };
  uLandHalfX: { value: number };
  uLandMinZ: { value: number };
}

/**
 * Superfície do mar procedural com shader customizado:
 * ondas animadas, Fresnel, brilho especular, espuma e reflexos noturnos.
 */
export class Water {
  readonly mesh: THREE.Mesh;
  readonly uniforms: WaterUniforms;
  private material: THREE.ShaderMaterial;
  private animated = true;

  constructor(segments = 96) {
    const size = WORLD.waterSize;
    const geometry = new THREE.PlaneGeometry(size, size, segments, segments);
    geometry.rotateX(-Math.PI / 2);

    this.uniforms = {
      uTime: { value: 0 },
      uWaveHeight: { value: 0.55 },
      uDeepColor: { value: new THREE.Color(0x124a66) },
      uShallowColor: { value: new THREE.Color(0x2a86a4) },
      uSkyColor: { value: new THREE.Color(0x8fc4e8) },
      uSunColor: { value: new THREE.Color(0xfff2d0) },
      uSunDirection: { value: new THREE.Vector3(0.4, 0.7, 0.5).normalize() },
      uSunIntensity: { value: 1.0 },
      uNightFactor: { value: 0 },
      uRainFactor: { value: 0 },
      uFogDensity: { value: 0.0011 },
      uFogColor: { value: new THREE.Color(0x9fc0d8) },
      uQuayZ: { value: WORLD.quayEdgeZ },
      uLandHalfX: { value: WORLD.landHalfX },
      uLandMinZ: { value: WORLD.yardMinZ + 2 },
    };

    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: this.uniforms as unknown as Record<string, THREE.IUniform>,
      side: THREE.DoubleSide,
    });

    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.position.set(0, WORLD.waterY, 0);
    this.mesh.name = "water";
    this.mesh.frustumCulled = false;
  }

  setAnimated(animated: boolean): void {
    this.animated = animated;
  }

  isAnimated(): boolean {
    return this.animated;
  }

  update(delta: number): void {
    if (this.animated) this.uniforms.uTime.value += delta;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
