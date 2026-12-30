export { createWebGL, warmViewports } from './browser-host';
export { loadOutdoorAssets, type OutdoorAssets } from './outdoor-assets';
export { applyOutdoorGround } from './outdoor-ground';
export { createOutdoorLighting, type OutdoorWeather } from './outdoor-light';
export { sampleStride, sampleFooting, pivotFoot, turnBank, type Stride, type WalkingSurface } from './footing';
export { sampleBreath, sampleBlink, type Breath } from './living-body';
export { solveTwoLink } from './locomotion';
export { walkProgress, walked, fitSteps, type WalkingLeg, type StepPlan } from './walking-path';
export { DressingBatch } from '../dressing-geometry';
export { applyOutdoorResponse, makeResponse, makeWeather, type Response } from '../dressing-response';
export { createStudio, type Studio } from '../games/vatican/art';
export { automobileSize, buildAutomobiles, buildOutdoorAutomobiles, type AutomobileKind,
  type AutomobileState } from '../games/vatican/rome/automobiles';
export { sward } from '../games/vatican/rome/country/meadow-plants';
export { createFigures, type FigurePose, type Figures } from '../games/vatican/rome/figures';
export { buildStreetLitter, type LitterSource } from '../games/vatican/rome/litter';
export { createOutdoorMirrors } from '../games/vatican/rome/rear-views';
export { skids } from '../games/vatican/rome/skids';
export { streetReflection } from '../games/vatican/rome/street-reflection';
export { nursery } from '../games/vatican/rome/tree-mesh';
export { buildStreetWeeds, buildStreetWeeds as buildOutdoorWeeds, type WeedAnchor } from '../games/vatican/rome/weeds';
export { default as wheelHand } from '../games/vatican/rome/wheel-hand.json';
export { createDebris, createStreetWind, sampleStreetWind, type StreetDebris } from '../games/vatican/rome/wind';
export { BackSide, BoxGeometry, BufferGeometry, CanvasTexture, CircleGeometry, Color, CylinderGeometry,
  DirectionalLight, DoubleSide, DynamicDrawUsage, EquirectangularReflectionMapping, Euler, Float32BufferAttribute,
  FrontSide, Group, HemisphereLight, InstancedMesh, LatheGeometry, LinearFilter, LinearMipmapLinearFilter,
  Matrix3, Matrix4, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, Object3D,
  PerspectiveCamera, PlaneGeometry, PolyhedronGeometry, Quaternion, RepeatWrapping, Scene, SphereGeometry,
  SRGBColorSpace, Texture, TorusGeometry, Vector2, Vector3, WebGLRenderTarget } from 'three';

declare const __OUTDOOR_REVISION__: string;
export const engineRevision = __OUTDOOR_REVISION__;
