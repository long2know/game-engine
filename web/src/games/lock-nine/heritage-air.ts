import * as THREE from 'three';
import { addDaylightBeam } from '../../atmosphere-sun-haze';
import type { RenderContext, Vec3 } from '../../scene';
import { baths, bathWindows, gallery, galleryWindows, gardenDoors, leafProfile, type Opening } from './heritage-layout';

function archTransmission(aperture: Opening, pane: THREE.CanvasTexture) {
  const size = 128, data = new Uint8Array(size * size * 4);
  const height = aperture.top - aperture.bottom, spring = height - aperture.rise;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('Could not sample the heritage fanlight.');
  g.drawImage(pane.image, 0, 0, size, size);
  const pattern = g.getImageData(0, 0, size, size).data;
  const door = aperture === galleryWindows[1] ? gardenDoors[0] : undefined;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = 2 * (x + .5) / size - 1, v = (y + .5) * height / size;
    if (door && v < door.height + leafProfile.header) continue;
    const arch = spring + aperture.rise * Math.sqrt(1 - u * u);
    const mullion = (v < spring && Math.min(Math.abs(u), Math.abs(Math.abs(u) - .61)) < .023) ||
      Math.min(Math.abs(v - .89), Math.abs(v - spring + .05)) < .027;
    if (v >= arch || mullion) continue;
    const t = v < spring ? .75 * v / spring : .75 + .25 * (v - spring) / aperture.rise;
    const pixel = 4 * (Math.floor((1 - t) * size) * size + size - 1 - x);
    data.set(pattern.subarray(pixel, pixel + 4), 4 * (y * size + x));
  }
  const map = new THREE.DataTexture(data, size, size);
  map.colorSpace = THREE.SRGBColorSpace;
  map.minFilter = map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  let last = -1;
  function slide(travel: number) {
    if (!door) return;
    const half = door.width / 2;
    const gap = Math.round(travel * (half + leafProfile.recess) * size / aperture.width);
    if (gap === last) return;
    last = gap;
    // Only the lower part of the gallery shaft changes as the leaves retract.
    for (let x = 0; x < size; x++) {
      const u = Math.abs(x + .5 - size / 2) * aperture.width / size;
      if (u > half) continue;
      const leaf = u - gap * aperture.width / size;
      for (let y = 0; y < size; y++) {
        const v = (y + .5) * height / size;
        if (v >= door.height) break;
        const glass = leaf > leafProfile.meeting && leaf < half - leafProfile.outer &&
          v > leafProfile.bottom && v < door.height - leafProfile.top;
        const i = 4 * (y * size + x);
        data[i] = leaf < 0 ? 255 : glass ? 205 : 0;
        data[i + 1] = data[i + 2] = leaf < 0 ? 255 : glass ? 228 : 0;
      }
    }
    map.needsUpdate = true;
  }
  slide(0);
  return { map, slide };
}

export function addHeritageAir(ctx: RenderContext, pane: THREE.CanvasTexture) {
  const specs = [
    { x: gallery.right, opening: galleryWindows[1], humidity: .062, reach: 6.9 },
    { x: gallery.right, opening: galleryWindows[2], humidity: .052, reach: 6.9 },
    { x: baths.right, opening: bathWindows[1], humidity: .072, reach: 8.65 },
    { x: baths.right, opening: bathWindows[3], humidity: .060, reach: 8.65 },
  ];
  const beams = specs.map(({ x, opening, humidity, reach }) => {
    const at: Vec3 = [x + .055, (opening.top + opening.bottom) / 2, opening.center];
    const mask = archTransmission(opening, pane);
    const beam = addDaylightBeam(ctx, { id: 'heritage-glazing', at,
      halfU: [0, 0, -opening.width / 2], halfV: [0, (opening.top - opening.bottom) / 2, 0],
    }, {
      name: 'Heritage / window shafts', reach, lowEdge: .02, humidity,
      samples: ctx.renderer.getPixelRatio() >= 1 ? 18 : 12, mask: () => mask.map,
    });
    return { beam, mask };
  });
  return (time: number, galleryTravel: number) => {
    for (const { beam, mask } of beams) {
      mask.slide(galleryTravel);
      beam?.(time);
    }
  };
}
