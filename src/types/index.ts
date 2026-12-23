export type QualityLevel = "low" | "medium" | "high" | "ultra";
export type WeatherMode = "clear" | "rain" | "fog";

export type SimulationState =
  | "INITIALIZING"
  | "READY"
  | "RUNNING"
  | "PAUSED"
  | "STOPPED";

export type PortEvent =
  | "CRANE_STARTED"
  | "CRANE_PAUSED"
  | "CONTAINER_PICKED"
  | "CONTAINER_DROPPED"
  | "TRUCK_ARRIVED"
  | "TRUCK_DEPARTED"
  | "LIGHTS_ENABLED"
  | "WEATHER_CHANGED"
  | "TIME_CHANGED"
  | "QUALITY_CHANGED"
  | "SCENE_REGENERATED"
  | "SELECTION_CHANGED"
  | "CAMERA_CHANGED"
  | "SIM_STATE_CHANGED";

export type CameraMode =
  | "orbital"
  | "aerial"
  | "isometric"
  | "cinematic"
  | "follow";

export type ContainerType = "20ft" | "40ft" | "high-cube" | "reefer";
export type ContainerLocation = "ship" | "yard" | "truck" | "crane";
export type ContainerStatus = "stored" | "moving" | "loading" | "unloading";

export interface ContainerData {
  id: string;
  type: ContainerType;
  color: number;
  location: ContainerLocation;
  position: { x: number; y: number; z: number };
  status: ContainerStatus;
  rotationY: number;
  /** Slot key used by the occupancy system (e.g. "yard:3:2:1"). */
  slot?: string;
}

export interface EntityInfo {
  id: string;
  name: string;
  type: string;
  /** Technical facts shown in the inspector. */
  facts: Array<{ label: string; value: string }>;
  /** Actions the inspector can trigger. */
  actions: Array<{ id: string; label: string; kind?: "primary" | "danger" }>;
  /** Object used as the camera focus target. */
  focus?: { x: number; y: number; z: number };
  /** Whether the follow camera can track this entity. */
  followable?: boolean;
}

export interface SelectableEntity {
  info: EntityInfo;
  /** Called when the user triggers an inspector action. */
  onAction?: (actionId: string) => void;
  /** Live facts refreshed every UI tick. */
  liveFacts?: () => Array<{ label: string; value: string }>;
}

export interface LayerId {
  ship: boolean;
  crane: boolean;
  containers: boolean;
  vehicles: boolean;
  buildings: boolean;
  lighting: boolean;
  signage: boolean;
  marine: boolean;
  decor: boolean;
}

export type LayerKey = keyof LayerId;
