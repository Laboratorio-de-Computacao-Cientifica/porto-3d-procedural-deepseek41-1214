import * as THREE from "three";

export interface LightingState {
  hour: number;
  nightFactor: number;
  sunDirection: THREE.Vector3;
  sunColor: THREE.Color;
  skyTop: THREE.Color;
  skyHorizon: THREE.Color;
  ambientIntensity: number;
  sunIntensity: number;
  exposure: number;
}

function lerpColor(a: THREE.Color, b: THREE.Color, k: number): THREE.Color {
  return a.clone().lerp(b, Math.max(0, Math.min(1, k)));
}

/**
 * Sistema de iluminação com ciclo dia/noite: sol direcional, luz hemisférica,
 * ambiente, luzes de preenchimento e atualização de exposição.
 */
export class Lighting {
  readonly group = new THREE.Group();
  readonly sun: THREE.DirectionalLight;
  readonly hemi: THREE.HemisphereLight;
  readonly ambient: THREE.AmbientLight;
  readonly fill: THREE.DirectionalLight;
  private state: LightingState;

  constructor() {
    this.group.name = "lighting";

    this.sun = new THREE.DirectionalLight(0xfff2d0, 2.4);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.near = 10;
    this.sun.shadow.camera.far = 600;
    const s = 220;
    this.sun.shadow.camera.left = -s;
    this.sun.shadow.camera.right = s;
    this.sun.shadow.camera.top = s;
    this.sun.shadow.camera.bottom = -s;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.6;
    this.group.add(this.sun);
    this.group.add(this.sun.target);
    this.sun.target.position.set(0, 0, 20);

    this.hemi = new THREE.HemisphereLight(0xbcd8ec, 0x4a4a44, 0.85);
    this.group.add(this.hemi);

    this.ambient = new THREE.AmbientLight(0xffffff, 0.25);
    this.group.add(this.ambient);

    this.fill = new THREE.DirectionalLight(0x9fc0e8, 0.35);
    this.fill.position.set(-120, 80, -140);
    this.group.add(this.fill);

    this.state = this.computeState(16.5);
    this.applyState(this.state);
  }

  /** Calcula o estado de iluminação para uma hora do dia (0..24). */
  computeState(hour: number): LightingState {
    const h = ((hour % 24) + 24) % 24;
    // ângulo solar: nasce ~6h, pico ~12h, põe ~18h
    const dayPhase = (h - 6) / 12;
    const sunAngle = dayPhase * Math.PI;
    const elevation = Math.sin(sunAngle);
    const azimuth = Math.cos(sunAngle);

    const sunDirection = new THREE.Vector3(azimuth * 0.75, Math.max(0.06, elevation), 0.55).normalize();

    const smooth = (a: number, b: number, x: number): number => {
      const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
      return t * t * (3 - 2 * t);
    };

    // fatores
    const dayFactor = smooth(0.0, 0.35, elevation);
    const nightFactor = 1 - smooth(-0.12, 0.12, elevation);
    const sunsetFactor = Math.exp(-Math.pow((elevation - 0.06) / 0.16, 2)) * (h > 4 && h < 21 ? 1 : 0);

    const dayTop = new THREE.Color(0x3f86c8);
    const dayHorizon = new THREE.Color(0xcfe4f2);
    const sunsetTop = new THREE.Color(0x2f4f86);
    const sunsetHorizon = new THREE.Color(0xf7a860);
    const nightTop = new THREE.Color(0x050a16);
    const nightHorizon = new THREE.Color(0x0d1a2e);

    // o crepúsculo mantém o céu iluminado mesmo com o sol abaixo do horizonte
    const skyDay = Math.max(dayFactor, sunsetFactor * 0.55);
    let skyTop = lerpColor(nightTop, dayTop, skyDay);
    let skyHorizon = lerpColor(nightHorizon, dayHorizon, skyDay);
    if (sunsetFactor > 0.01) {
      skyTop = lerpColor(skyTop, sunsetTop, sunsetFactor * 0.8);
      skyHorizon = lerpColor(skyHorizon, sunsetHorizon, sunsetFactor * 0.9);
    }

    const daySun = new THREE.Color(0xfff2d0);
    const sunsetSun = new THREE.Color(0xffa860);
    const nightSun = new THREE.Color(0x6a7a9a);
    let sunColor = lerpColor(nightSun, daySun, dayFactor);
    if (sunsetFactor > 0.01) sunColor = lerpColor(sunColor, sunsetSun, sunsetFactor);

    const sunIntensity = 0.1 + dayFactor * 3.0 + sunsetFactor * 1.6;
    const ambientIntensity = 0.3 + dayFactor * 0.4 + sunsetFactor * 0.3;
    const exposure = 0.95 + dayFactor * 0.28 + sunsetFactor * 0.18;

    return {
      hour: h,
      nightFactor,
      sunDirection,
      sunColor,
      skyTop,
      skyHorizon,
      ambientIntensity,
      sunIntensity,
      exposure,
    };
  }

  private applyState(s: LightingState): void {
    this.sun.position.copy(s.sunDirection).multiplyScalar(260);
    this.sun.color.copy(s.sunColor);
    this.sun.intensity = s.sunIntensity;

    this.hemi.color.copy(s.skyHorizon);
    this.hemi.groundColor.setHex(0x4a4a44);
    this.hemi.intensity = 0.75 + (1 - s.nightFactor) * 0.95;

    this.ambient.intensity = s.ambientIntensity;
    this.fill.intensity = 0.2 + (1 - s.nightFactor) * 0.45;
  }

  setHour(hour: number): LightingState {
    this.state = this.computeState(hour);
    this.applyState(this.state);
    return this.state;
  }

  getState(): LightingState {
    return this.state;
  }

  setShadowMapSize(size: number): void {
    this.sun.shadow.mapSize.set(size, size);
    if (this.sun.shadow.map) {
      this.sun.shadow.map.dispose();
      this.sun.shadow.map = null;
    }
  }

  setShadowsEnabled(enabled: boolean): void {
    this.sun.castShadow = enabled;
  }
}
