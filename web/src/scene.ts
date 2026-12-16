import type * as THREE from 'three';

export type Vec2 = [number, number];
export type Vec3 = [number, number, number];

export interface Pose {
  id: string;
  eye: Vec3;
  yaw: number;
  pitch: number;
}

export interface Surface {
  color: string;
  roughness: number;
  metalness: number;
  albedo: Vec3;
}

export interface PlacedObject {
  id: string;
  at: Vec3;
  size: Vec3;
  material: string;
  yaw?: number;
  solid?: boolean;
  dynamicSolid?: boolean;
  step?: boolean;
  curb?: boolean;
  visible?: boolean;
  bake?: boolean;
}

export interface SlidingDoor {
  id: string;
  at: Vec3;
  axis: 'x' | 'z';
  width: number;
  height: number;
  yaw?: number; // Radians about +Y, applied to the local normal axis.
}

export interface SceneFile {
  version: 1;
  zone: string;
  entrance: string;
  units: 'meters';
  seed: number;
  fov: number;
  bounds: { min: Vec3; max: Vec3 };
  sun: { toSun: Vec3; color: Vec3; intensity: number };
  sky: {
    tint: Vec3;
    radiance: number;
    openings: { id: string; at: Vec3; halfU: Vec3; halfV: Vec3 }[];
    probes: { min: Vec3; max: Vec3; size: Vec3 };
  };
  basin: { id: string; min: Vec2; max: Vec2; level: number; idleLevel?: number; floor: number; ior: number };
  relay: { id: string; at: Vec3; reach: number; event: string };
  hydraulics?: { fillTicks: number };
  activity?: {
    drone: { id: string; at: Vec3; radius: number };
    roller: { id: string; at: Vec3; radius: number };
    marker?: { id: string; at: Vec3; radius: number };
    patrol: Vec3[];
  };
  materials: Record<string, Surface>;
  poses: Pose[];
  objects: PlacedObject[];
  doors?: SlidingDoor[];
}

export type SceneMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;

export interface RenderContext {
  scene: SceneFile;
  world: THREE.Scene;
  renderer: THREE.WebGLRenderer;
  sun: THREE.DirectionalLight;
  objects: Map<string, SceneMesh>;
  baseUrl: URL;
}

export interface Diagnostics {
  gi: boolean;
  bend: boolean;
  focus: boolean;
  reflect: boolean;
  waterSun: boolean;
  flat: boolean;
  phase: number | null;
  railLift: number;
  bake: 'blue' | 'red';
}

export const normalDiagnostics: Readonly<Diagnostics> = Object.freeze({
  gi: true, bend: true, focus: true, reflect: true, waterSun: true, flat: false,
  phase: null, railLift: 0, bake: 'blue',
});

export type Stage = 'graybox' | 'optics' | 'dressed';
export type Preset = 'High' | 'Low';

export interface ActivityBody {
  id: number;
  kind: 'drone' | 'roller' | 'probe' | 'marker';
  x: number;
  y: number;
  z: number;
  yaw: number;
  roll: number;
  radius: number;
  phase: number;
}

// Each run is [tick count, strafe, forward, yaw radians/tick, pitch radians/tick, action bits].
export type InputRun = [number, number, number, number, number, number];
export interface ReplayFile {
  version: 1;
  zone: string;
  start: string;
  inputs: InputRun[];
}

export interface GameState {
  tick: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  paused: boolean;
  pumpOn: boolean;
  canUse: boolean;
  relayUses: number;
  relayTick: number;
  launches: number;
  contacts: number;
  contactTick: number;
  surveyScan: number;
  scanTarget: number;
  crouched: boolean;
  grounded: boolean;
  sprinting: boolean;
  eyeHeight: number;
  fill: number;
}

export interface ReviewApi {
  readonly stage: Stage;
  readonly preset: Preset;
  readonly scene: SceneFile;
  readonly exposure: number;
  readonly bakeReady: boolean;
  readonly presented: boolean;
  snapshot(): GameState;
  setPose(id: string | null): void;
  setDiagnostics(values: Partial<Diagnostics>): Promise<void>;
  pause(paused: boolean): void;
  reset(): void;
  playReplay(replay: ReplayFile): Promise<GameState>;
  inputLog(): ReplayFile;
  activity(): readonly ActivityBody[];
  water(): { level: number; inlet: number } | null;
  heritage(): { area: string; shower: number };
  doors(): { id: string; open: boolean; fraction: number; inReach: boolean }[];
}
