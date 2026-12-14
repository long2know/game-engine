import * as THREE from 'three';
import { addDaylightBeam } from '../../atmosphere-sun-haze';
import type { RenderContext, Vec3 } from '../../scene';
import { baths, bathWindows, gallery, galleryWindows, type Opening } from './heritage-layout';

function archTransmission(aperture: Opening) {
  const size = 96, data = new Uint8Array(size * size);
  const height = aperture.top - aperture.bottom, spring = height - aperture.rise;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = 2 * (x + .5) / size - 1, v = (y + .5) * height / size;
    const arch = spring + aperture.rise * Math.sqrt(1 - u * u);
    const mullion = (v < spring && Math.min(Math.abs(u), Math.abs(Math.abs(u) - .61)) < .023) ||
      Math.min(Math.abs(v - .89), Math.abs(v - spring + .05)) < .027;
    data[y * size + x] = v < arch && !mullion ? 255 : 0;
  }
  const map = new THREE.DataTexture(data, size, size, THREE.RedFormat);
  map.minFilter = map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

export function addHeritageAir(ctx: RenderContext) {
  const specs = [
    { x: gallery.right, opening: galleryWindows[2], humidity: .035, reach: 5.3 },
    { x: baths.right, opening: bathWindows[1], humidity: .043, reach: 7.7 },
    { x: baths.right, opening: bathWindows[3], humidity: .035, reach: 7.7 },
  ];
  const beams = specs.map(({ x, opening, humidity, reach }) => {
    const at: Vec3 = [x - .16, (opening.top + opening.bottom) / 2, opening.center];
    return addDaylightBeam(ctx, { id: 'heritage-glazing', at,
      halfU: [0, 0, -opening.width / 2], halfV: [0, (opening.top - opening.bottom) / 2, 0],
    }, {
      name: 'Heritage / window shafts', reach, lowEdge: .02, humidity,
      samples: ctx.renderer.getPixelRatio() >= 1 ? 18 : 12, mask: () => archTransmission(opening),
    });
  });
  return (time: number) => beams.forEach(update => update?.(time));
}
