import type { QualityLevel, WeatherMode } from "../types/index.ts";

export interface SceneConfig {
  seed: number;
  quality: QualityLevel;
  simulation: {
    autoStart: boolean;
    speed: number;
    craneEnabled: boolean;
    vehiclesEnabled: boolean;
    tugboatEnabled: boolean;
  };
  environment: {
    hour: number;
    weather: WeatherMode;
    windSpeed: number;
    waterAnimation: boolean;
    fogEnabled: boolean;
    fogDensity: number;
    autoCycle: boolean;
    cycleSpeed: number;
  };
  ship: {
    length: number;
    beam: number;
    containerLevels: number;
  };
  yard: {
    containerCount: number;
    maxStackHeight: number;
  };
  vehicles: {
    trucks: number;
    reachStackers: number;
    forklifts: number;
  };
  rendering: {
    shadows: boolean;
    bloom: boolean;
    maxPixelRatio: number;
  };
}

export const sceneConfig: SceneConfig = {
  seed: 2026,
  quality: "medium",
  simulation: {
    autoStart: true,
    speed: 1,
    craneEnabled: true,
    vehiclesEnabled: true,
    tugboatEnabled: true,
  },
  environment: {
    hour: 16.5,
    weather: "clear",
    windSpeed: 0.3,
    waterAnimation: true,
    fogEnabled: true,
    fogDensity: 0.0011,
    autoCycle: false,
    cycleSpeed: 1,
  },
  ship: {
    length: 160,
    beam: 25,
    containerLevels: 3,
  },
  yard: {
    containerCount: 420,
    maxStackHeight: 4,
  },
  vehicles: {
    trucks: 4,
    reachStackers: 1,
    forklifts: 1,
  },
  rendering: {
    shadows: true,
    bloom: false,
    maxPixelRatio: 1.5,
  },
};

/** World layout constants (metres). Y is up. */
export const WORLD = {
  /** Land slab: x from -125..125, z from -90..90 */
  landHalfX: 125,
  landHalfZ: 90,
  /** Quay edge (water starts at z > quayEdgeZ) */
  quayEdgeZ: 62,
  quayWidth: 35,
  /** Water plane extent */
  waterSize: 3200,
  /** Ship berth centre */
  shipX: -6,
  shipZ: 78,
  /** Crane rail line */
  craneRailZ: 52,
  craneX: 6,
  /** Yard area bounds */
  yardMinX: -118,
  yardMaxX: 62,
  yardMinZ: -88,
  yardMaxZ: 22,
  /** Ground level */
  groundY: 0,
  /** Quay deck height above water */
  quayY: 2.2,
  /** Water surface level */
  waterY: 0,
} as const;

export const CONTAINER_DIMS = {
  "20ft": { length: 6.06, width: 2.44, height: 2.59 },
  "40ft": { length: 12.19, width: 2.44, height: 2.59 },
  "high-cube": { length: 12.19, width: 2.44, height: 2.9 },
  reefer: { length: 12.19, width: 2.44, height: 2.59 },
} as const;

export const QUALITY_PRESETS: Record<
  QualityLevel,
  {
    pixelRatio: number;
    shadowMapSize: number;
    shadows: boolean;
    bloom: boolean;
    waterSegments: number;
    particleScale: number;
    decorDensity: number;
  }
> = {
  low: {
    pixelRatio: 1,
    shadowMapSize: 1024,
    shadows: false,
    bloom: false,
    waterSegments: 48,
    particleScale: 0.35,
    decorDensity: 0.4,
  },
  medium: {
    pixelRatio: 1.25,
    shadowMapSize: 2048,
    shadows: true,
    bloom: false,
    waterSegments: 96,
    particleScale: 0.7,
    decorDensity: 0.7,
  },
  high: {
    pixelRatio: 1.5,
    shadowMapSize: 2048,
    shadows: true,
    bloom: true,
    waterSegments: 160,
    particleScale: 1,
    decorDensity: 1,
  },
  ultra: {
    pixelRatio: 2,
    shadowMapSize: 4096,
    shadows: true,
    bloom: true,
    waterSegments: 256,
    particleScale: 1.4,
    decorDensity: 1.3,
  },
};
