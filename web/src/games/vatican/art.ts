import * as THREE from 'three';
import type { PlacedObject, Vec3 } from '../../scene';

export type Finish = 'stone' | 'plaster' | 'marble' | 'gold' | 'bronze' | 'granite' |
  'wood' | 'cloth' | 'paint' | 'glass' | 'roof';

export interface Studio {
  root: THREE.Group;
  high: boolean;
  finish(kind: Finish, color?: string): THREE.MeshStandardMaterial;
  solid(id: string, at: Vec3, size: Vec3, yaw?: number, step?: boolean | 'curb'): void;
}

// These canvases are painted once and read back into WebGL, never composited on screen.
export function brush(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Could not prepare the painted surfaces.');
  return context;
}

export function magnifier(root: THREE.Group) {
  const ray = new THREE.Raycaster(), center = new THREE.Vector2();
  const last = new THREE.Matrix4();
  let label = '';
  function readLabel() {
    // A grille, a jamb or a wall can hide the painting under the reticle.
    const hit = ray.intersectObject(root)[0];
    if (!hit?.uv || !(hit.object instanceof THREE.Mesh) || !(hit.object.material instanceof THREE.MeshStandardMaterial))
      return '';
    const caption: unknown = hit.object.material.map?.userData.caption;
    if (typeof caption === 'string') return caption;
    if (typeof caption === 'function') {
      const text: unknown = caption(hit.uv);
      if (typeof text !== 'string') throw new Error('Invalid artwork caption.');
      return text;
    }
    return '';
  }
  return (camera: THREE.PerspectiveCamera) => {
    camera.updateMatrixWorld();
    if (!last.equals(camera.matrixWorld)) {
      last.copy(camera.matrixWorld);
      ray.setFromCamera(center, camera);
      label = readLabel();
    }
    return label;
  };
}

const palette: Record<Finish, [string, number, number]> = {
  stone: ['#dac6a6', .77, 0], plaster: ['#e9d6b2', .89, 0], marble: ['#f1e5d2', .28, .04],
  gold: ['#efb854', .32, .68], bronze: ['#534638', .39, .62], granite: ['#a26358', .4, .05],
  wood: ['#603e2b', .51, 0], cloth: ['#823731', .88, 0], paint: ['#fffdf4', .63, 0],
  glass: ['#e6f4ff', .18, .09], roof: ['#ad6542', .75, .04],
};

export function createStudio(high: boolean) {
  const materials = new Map<string, THREE.MeshStandardMaterial>();
  const objects: PlacedObject[] = [];
  const studio: Studio = {
    high, root: new THREE.Group(),
    finish(kind, color = palette[kind][0]) {
      const key = `${kind}/${color}`;
      const cached = materials.get(key);
      if (cached) return cached;
      const [, roughness, metalness] = palette[kind];
      const m = new THREE.MeshStandardMaterial({ name: key, color, roughness, metalness });
      m.userData.finish = kind;
      if (kind === 'glass') {
        m.userData.noShadow = true;
        m.emissive.copy(m.color);
        m.emissiveIntensity = 1.45;
      }
      materials.set(key, m);
      return m;
    },
    solid(id, at, size, yaw = 0, step = false) {
      objects.push({ id, at, size, yaw, step: !!step, curb: step === 'curb' || undefined, solid: true, material: 'stone' });
    },
  };
  return { studio, objects };
}

// Use the same placement for visible meshes and the managed oriented boxes.
export function position(studio: Studio, [x, y, z]: Vec3, span = 1, height = span, turn = 0): Studio {
  const root = new THREE.Group();
  root.position.set(x, y, z);
  root.scale.set(span, height, span);
  root.rotation.y = turn;
  studio.root.add(root);
  const cos = Math.cos(turn), sin = Math.sin(turn);
  return {
    ...studio, root,
    solid(id, [u, v, w], [a, b, c], yaw = 0, step) {
      studio.solid(id, [x + span * (cos * u + sin * w), y + height * v, z + span * (cos * w - sin * u)],
        [span * a, height * b, span * c], yaw + turn, step);
    },
  };
}
