export { createWebGL, warmViewports } from './browser-host';
export { createOutdoorLighting, type OutdoorWeather } from './outdoor-light';
export { DressingBatch } from '../dressing-geometry';
export { applyOutdoorResponse, makeResponse, makeWeather, type Response } from '../dressing-response';
export { createStudio, type Studio } from '../games/vatican/art';
export { automobileSize, buildAutomobiles, buildOutdoorAutomobiles, type AutomobileKind,
  type AutomobileState } from '../games/vatican/rome/automobiles';
export { createFigures, type FigurePose, type Figures } from '../games/vatican/rome/figures';
export { buildStreetLitter, type LitterSource } from '../games/vatican/rome/litter';
export { skids } from '../games/vatican/rome/skids';
export { streetReflection } from '../games/vatican/rome/street-reflection';
export { buildStreetWeeds, buildStreetWeeds as buildOutdoorWeeds, type WeedAnchor } from '../games/vatican/rome/weeds';
export { createDebris, createStreetWind, sampleStreetWind, type StreetDebris } from '../games/vatican/rome/wind';
export { BackSide, BoxGeometry, BufferGeometry, Color, DirectionalLight, DoubleSide, DynamicDrawUsage,
  Float32BufferAttribute, FrontSide, Group, HemisphereLight, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial,
  MeshPhysicalMaterial, MeshStandardMaterial, Object3D, PerspectiveCamera, PlaneGeometry, PolyhedronGeometry,
  Scene, SphereGeometry, Vector3, WebGLRenderTarget } from 'three';

declare const __OUTDOOR_REVISION__: string;
export const engineRevision = __OUTDOOR_REVISION__;
