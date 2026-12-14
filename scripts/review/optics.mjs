import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { capture, restore } from './browser.mjs';
import {
  atPlane, camera, corners, correlation, difference, floorHit, grid, hypot, inBasin, inFrame, intersects,
  luminance, mean, occluded, percentile, placement, rectAround, refractedProjection, rgb, saveCrop, top, variability,
} from './geometry.mjs';
import { normal, requireThat, viewport } from './packet.mjs';

export const lockedPhase = .35;
const staticWater = { flat: true, phase: lockedPhase, bend: false, focus: false, reflect: false };
const ripple = { ...staticWater, flat: false };
const gi = { ...staticWater };

export const variants = {
  gi: {
    'blue': ['stair', gi], 'repeat': ['stair', gi], 'gi-off': ['stair', { ...gi, gi: false }],
    'red': ['stair', { ...gi, bake: 'red' }], 'restored-blue': ['stair', gi],
  },
  refraction: {
    'off': ['refraction', { ...staticWater, waterSun: false }], 'repeat': ['refraction', { ...staticWater, waterSun: false }],
    'on': ['refraction', { ...staticWater, waterSun: false, bend: true }],
  },
  caustics: {
    'a-focused': ['caustic-a', { ...ripple, focus: true }], 'a-repeat': ['caustic-a', { ...ripple, focus: true }],
    'a-unfocused': ['caustic-a', ripple],
    'b-focused': ['caustic-b', { ...ripple, focus: true }], 'b-unfocused': ['caustic-b', ripple],
    'advance': ['caustic-a', { ...ripple, focus: true, phase: 1.95 }],
    'advance-unfocused': ['caustic-a', { ...ripple, phase: 1.95 }],
    'flat': ['caustic-a', { ...staticWater, focus: true }], 'flat-unfocused': ['caustic-a', staticWater],
    'blocked': ['caustic-a', { ...ripple, focus: true, waterSun: false }],
    'blocked-unfocused': ['caustic-a', { ...ripple, waterSun: false }],
    'flat-blocked': ['caustic-a', { ...staticWater, focus: true, waterSun: false }],
  },
  reflection: {
    'a-on': ['reflect-a', { ...staticWater, reflect: true }], 'a-off': ['reflect-a', staticWater], 'a-repeat': ['reflect-a', staticWater],
    'b-on': ['reflect-b', { ...staticWater, reflect: true }], 'b-off': ['reflect-b', staticWater], 'b-repeat': ['reflect-b', staticWater],
  },
  shadow: {
    'grounded': ['shadow', { ...staticWater, gi: false }], 'repeat': ['shadow', { ...staticWater, gi: false }],
    'lifted': ['shadow', { ...staticWater, gi: false, railLift: .10 }],
  },
};

const dryOk = m => m.dryChange <= Math.max(1.25, 3 * m.dryNoise) && m.dryNoise <= 1;
const justSignal = (value, noise, floor) => value >= Math.max(floor, noise * 3);

export const gates = {
  gi: m => justSignal(m.giIncrease, m.receiverNoise, 2) && justSignal(m.redIncrease, m.receiverNoise, 2) &&
    justSignal(m.blueDecrease, m.receiverNoise, 2) && m.receiverNoise <= 1 && dryOk(m) && m.restoredDiff <= Math.max(1.25, m.receiverNoise * 3),
  refraction: m => m.predictedShift >= 8 && m.errorPx <= 2 && m.correlation >= .62 && m.correlation - m.unshifted >= .12 &&
    m.variance >= 4 && dryOk(m),
  caustics: m => m.samples >= 80 && m.repeatNoise <= 1 && m.sameWorldBand >= .68 &&
    justSignal(m.focusBandA, m.repeatNoise, 3) && justSignal(m.focusBandB, m.repeatNoise, 3) &&
    justSignal(m.advanceDifference, m.repeatNoise, 2) && m.phaseBandCorrelation < m.sameWorldBand - .1 && m.bandShiftMeters >= .05 &&
    m.flatResidual <= Math.max(1.25, m.repeatNoise * 3) && m.blockedResidual <= Math.max(1.25, m.repeatNoise * 3) &&
    justSignal(m.flatSunFootprint, m.repeatNoise, 3) && dryOk(m),
  reflection: m => m.offscreen >= 1 && m.notchErrorA <= 2 && m.notchErrorB <= 2 &&
    justSignal(m.notchContrastA, m.noiseA, 3) && justSignal(m.notchContrastB, m.noiseB, 3) &&
    m.tileErrorA <= 2 && m.tileErrorB <= 2 && m.tileCorrelationA >= .58 && m.tileCorrelationB >= .58 && dryOk(m),
  shadow: m => Math.abs(m.footGap) <= .002 && m.predictedShift >= 8 && m.oldSamples >= 8 && m.newSamples >= 8 &&
    justSignal(m.oldFootprintBrightens, m.noise, 3) && justSignal(m.newFootprintDarkens, m.noise, 3) && dryOk(m),
};

const probeNames = Object.keys(variants);
const pixels2 = p => p.slice(0, 2);
const boxes = scene => scene.objects.filter(o => o.visible !== false);
const takeDelta = (a, b) => a.map((v, i) => v - b[i]);
const move = (p, x, y) => [p[0] + x, p[1] + y];
const averageAbs = values => mean(values.map(Math.abs));
const max = values => Math.max(...values);

function dryRim(scene, cam, id, offset = 0) {
  const box = placement(scene, id);
  const p = box.at.slice();
  p[1] = top(box);
  if (box.size[0] > box.size[2]) p[0] += offset;
  else p[2] += offset;
  requireThat(!occluded(cam.pose.eye, p, boxes(scene).filter(b => b !== box)), `${cam.pose.id}: dry rim control is occluded`);
  return rectAround(cam.project(p), 6);
}

function screenshotMatch(reference, image, expected, other, pad = 4) {
  const x1 = Math.min(0, Math.round(other[0] - expected[0])) - pad;
  const x2 = Math.max(0, Math.round(other[0] - expected[0])) + pad;
  const y1 = Math.min(0, Math.round(other[1] - expected[1])) - pad;
  const y2 = Math.max(0, Math.round(other[1] - expected[1])) + pad;
  requireThat(x2 - x1 <= 100 && y2 - y1 <= 100, 'Measured marker has an unsuitable search window');
  let best = { score: -Infinity };
  for (let y = y1; y <= y2; y++) {
    for (let x = x1; x <= x2; x++) {
      const observed = reference.map(({ p }) => luminance(image, move(p, x, y)));
      const score = correlation(reference.map(({ luma }) => luma), observed);
      if (score > best.score) best = { score, x, y };
    }
  }
  return best;
}

function measureGi(scene, a) {
  const cam = camera(scene, 'stair');
  const web = placement(scene, 'shade-stair-web');
  const wall = placement(scene, 'hall-wall-west');
  const receiverPoint = [web.at[0] + web.size[0] / 2 + .001, web.at[1] + .15, web.at[2] + .06];
  const controlPoint = [wall.at[0] + wall.size[0] / 2 + .001, 3.8, -2.5];
  requireThat(!occluded(cam.pose.eye, receiverPoint, boxes(scene).filter(o => o !== web)) &&
    boxes(scene).some(o => o !== web && intersects(receiverPoint, scene.sun.toSun, o, Infinity)),
  'GI receiver is not a visible, sun-occluded neutral stair surface');
  requireThat(!occluded(cam.pose.eye, controlPoint, boxes(scene).filter(o => o !== wall)), 'GI control is occluded');
  const receiver = rectAround(cam.project(receiverPoint), 17);
  const control = rectAround(cam.project(controlPoint), 17);
  const means = Object.fromEntries(Object.entries(a).map(([id, image]) =>
    [id, { receiver: rgb(image, receiver), control: rgb(image, control) }]));
  const metrics = {
    giIncrease: means.blue.receiver[2] - means['gi-off'].receiver[2],
    redIncrease: means.red.receiver[0] - means.blue.receiver[0],
    blueDecrease: means.blue.receiver[2] - means.red.receiver[2],
    receiverNoise: difference(a.blue, a.repeat, receiver),
    dryNoise: difference(a.blue, a.repeat, control),
    dryChange: difference(a.blue, a.red, control),
    restoredDiff: difference(a.blue, a['restored-blue'], receiver),
  };
  return { metrics, geometry: { receiverPoint, controlPoint, means }, crops: { receiver, control } };
}

function measureRefraction(scene, a) {
  const cam = camera(scene, 'refraction');
  const basin = scene.basin;
  const sight = cam.ray([viewport.width / 2, viewport.height / 2]);
  const entry = atPlane(cam.pose.eye, sight, basin.level);
  const straight = floorHit(cam.pose.eye, sight, basin, false);
  const bent = floorHit(cam.pose.eye, sight, basin, true);
  const tile = .25;
  const col = Math.floor((bent[0] - basin.min[0]) / tile), row = Math.floor((bent[2] - basin.min[1]) / tile);
  const x = basin.min[0] + tile * (col + .5), z = basin.min[1] + tile * (row + .5);
  const center = [x, basin.floor, z];
  const expected = pixels2(refractedProjection(cam, center, basin));
  const bypass = pixels2(cam.project(center));
  const points = grid(x - .092, x + .092, z - .092, z + .092, 15, (x, z) => [x, basin.floor, z]);
  requireThat(inBasin(entry, basin) && inBasin(straight, basin) && inBasin(bent, basin) &&
    points.every(p => inBasin(p, basin, .1)), 'Snell sightline does not intersect the submerged marker grid');
  const reference = points.map(p => ({
    p: refractedProjection(cam, p, basin),
    off: cam.project(p),
    luma: luminance(a.off, cam.project(p)),
  }));
  const best = screenshotMatch(reference, a.on, expected, bypass);
  const dry = dryRim(scene, cam, 'rim-west');
  const metrics = {
    predictedShift: hypot(expected, bypass), errorPx: Math.hypot(best.x, best.y),
    correlation: best.score, unshifted: correlation(reference.map(p => p.luma), reference.map(p => luminance(a.on, p.off))),
    variance: variability(reference.map(p => p.luma)), dryNoise: difference(a.off, a.repeat, dry),
    dryChange: difference(a.off, a.on, dry),
  };
  return { metrics, geometry: {
    incidenceFromVerticalDeg: Math.atan2(Math.hypot(sight[0], sight[2]), -sight[1]) * 180 / Math.PI,
    entry, straight, bent, ior: basin.ior, marker: { col, row, number: row * Math.round((basin.max[0] - basin.min[0]) / tile) + col + 1, center },
    expected, bypass, observed: move(expected, best.x, best.y),
  }, crops: { dry, marker: rectAround(expected.map((v, i) => (v + bypass[i]) / 2), 43) } };
}

function visibleFloor(scene, cam, p) {
  const direction = takeDelta(p, cam.pose.eye);
  return inFrame(cam.project(p), 4) && inBasin(atPlane(cam.pose.eye, direction, scene.basin.level), scene.basin, .045) &&
    !occluded(cam.pose.eye, p, boxes(scene));
}

function measureCaustics(scene, a) {
  const cams = ['caustic-a', 'caustic-b'].map(id => camera(scene, id));
  const { min, max: end, floor } = scene.basin;
  const points = grid(min[0] + .1, end[0] - .1, min[1] + .1, end[1] - .1, 34, (x, z) => [x, floor, z])
    .filter(p => cams.every(cam => visibleFloor(scene, cam, p)));
  requireThat(points.length >= 80, 'Insufficient common geometrically visible floor');
  const sample = (image, cam) => points.map(p => luminance(image, cams[cam].project(p)));
  const diff = (id, baseline, cam = 0) => takeDelta(sample(a[id], cam), sample(a[baseline], cam));
  const f1 = diff('a-focused', 'a-unfocused');
  const f2 = diff('b-focused', 'b-unfocused', 1);
  const advanced = diff('advance', 'advance-unfocused');
  const dry = dryRim(scene, cams[0], 'rim-west');
  const [sx, , sz] = scene.sun.toSun.map(v => v / (Math.hypot(...scene.sun.toSun) * scene.basin.ior));
  const transmitted = [sx, Math.sqrt(1 - sx ** 2 - sz ** 2), sz];
  const lit = points.map((p, i) => {
    const surface = atPlane(p, transmitted, scene.basin.level);
    return inBasin(surface, scene.basin) && !boxes(scene).some(o => intersects(surface, scene.sun.toSun, o, Infinity)) ? i : -1;
  }).filter(i => i >= 0);
  requireThat(lit.length >= 24, 'Expected a direct-lit common floor footprint through the louver');
  const inside = values => lit.map(i => values[i]);
  const band = lit.map(i => Math.min(f1[i], f2[i]));
  const where = points[lit[band.indexOf(max(band))]];
  const after = points[lit[inside(advanced).indexOf(max(inside(advanced)))]];
  const litA = inside(f1), litB = inside(f2), litAdvanced = inside(advanced);
  const metrics = {
    samples: points.length, repeatNoise: averageAbs(diff('a-focused', 'a-repeat')),
    sameWorldBand: correlation(litA, litB), focusBandA: percentile(litA, .9), focusBandB: percentile(litB, .9),
    advanceDifference: percentile(takeDelta(litA, litAdvanced).map(Math.abs), .9),
    phaseBandCorrelation: correlation(litA, litAdvanced), bandShiftMeters: hypot(where, after),
    flatResidual: percentile(diff('flat', 'flat-unfocused').map(Math.abs), .95),
    blockedResidual: percentile(diff('blocked', 'blocked-unfocused').map(Math.abs), .95),
    flatSunFootprint: percentile(diff('flat', 'flat-blocked'), .9),
    dryNoise: difference(a['a-focused'], a['a-repeat'], dry),
    dryChange: max(['a-unfocused', 'advance', 'flat', 'blocked'].map(id => difference(a['a-focused'], a[id], dry))),
  };
  const col = Math.floor((where[0] - min[0]) / .25), row = Math.floor((where[2] - min[1]) / .25);
  return { metrics, geometry: {
    brightestSharedFloor: where, advancedBandFloor: after, numberedTile: row * Math.round((end[0] - min[0]) / .25) + col + 1,
    points, sunlitPointIndices: lit, focusedLumaResidualA: f1, focusedLumaResidualB: f2, advancedLumaResidualA: advanced,
  }, crops: { dry, bandA: rectAround(cams[0].project(where), 15), bandB: rectAround(cams[1].project(where), 15) } };
}

function toothEdge(a, off, [start, end], shift) {
  const contrast = [];
  for (let i = 3; i <= 7; i++) {
    const t = i / 10;
    const [x, y] = start.map((v, j) => v * (1 - t) + end[j] * t);
    const left = [x + shift - 2, y], right = [x + shift + 2, y];
    contrast.push(luminance(a, left) - luminance(off, left) - luminance(a, right) + luminance(off, right));
  }
  return mean(contrast);
}

function reflectionPose(scene, a, key) {
  const cam = camera(scene, `reflect-${key}`);
  const front = placement(scene, 'louver-notch-tooth');
  const { level, floor } = scene.basin;
  const mirror = p => [p[0], 2 * level - p[1], p[2]];
  const physical = corners(front).map(p => cam.project(p));
  const reflected = corners(front).map(p => mirror(p));
  const eye = cam.pose.eye;
  const fixture = reflected.filter(p => p[0] < front.at[0]).map(p => cam.project(p));
  requireThat(reflected.every(p => inBasin(atPlane(eye, takeDelta(p, eye), level), scene.basin)) &&
    fixture.every(p => inFrame(p, 32)), 'Mirrored louver tooth misses the basin or viewport');
  // Match the low-z tooth silhouette against the louver opening.
  const edge = [-1, 1].map(side => cam.project(mirror([
    front.at[0] - front.size[0] / 2, front.at[1] + side * front.size[1] / 2, front.at[2] - front.size[2] / 2,
  ]))).map(pixels2);
  const center = edge[0].map((v, j) => (v + edge[1][j]) / 2);
  const on = a[`${key}-on`], off = a[`${key}-off`], repeat = a[`${key}-repeat`];
  const notchRect = rectAround(center, 30);
  const candidates = Array.from({ length: 15 }, (_, i) => {
    const shift = i - 7;
    return { shift, strength: toothEdge(on, off, edge, shift) };
  }).sort((a, b) => b.strength - a.strength || Math.abs(a.shift) - Math.abs(b.shift));
  const best = candidates[0];
  const tilePoints = grid(2.005, 2.145, -1.395, -1.255, 13, (x, z) => [x, floor, z]);
  requireThat(tilePoints.every(p => visibleFloor(scene, cam, p)), `${key}: transmitted tile check is occluded`);
  const reference = tilePoints.map(p => ({ p: cam.project(p), luma: luminance(off, cam.project(p)) }));
  const tileMid = cam.project(tilePoints[Math.floor(tilePoints.length / 2)]);
  const tile = screenshotMatch(reference, on, tileMid, tileMid);
  const dry = dryRim(scene, cam, key === 'a' ? 'rim-west' : 'rim-south', key === 'a' ? 0 : -.26);
  return {
    metrics: { offscreen: physical.every(p => p[1] < 0) ? 1 : 0, error: Math.abs(best.shift), strength: best.strength,
      noise: difference(off, repeat, notchRect), tileError: Math.hypot(tile.x, tile.y), tileCorrelation: tile.score,
      dryNoise: difference(off, repeat, dry), dryChange: difference(on, off, dry) },
    geometry: { physical, reflected: fixture, exposedEdge: edge, observedEdge: edge.map(p => move(p, best.shift, 0)),
      waterEntry: atPlane(eye, takeDelta(mirror(front.at), eye), level), tileMid },
    crops: { notch: notchRect, tile: rectAround(tileMid, 19), dry },
  };
}

function measureReflection(scene, a) {
  const ra = reflectionPose(scene, a, 'a'), rb = reflectionPose(scene, a, 'b');
  const left = ra.metrics, right = rb.metrics;
  return { metrics: {
    offscreen: left.offscreen + right.offscreen, notchErrorA: left.error, notchErrorB: right.error,
    notchContrastA: left.strength, notchContrastB: right.strength, noiseA: left.noise, noiseB: right.noise,
    tileErrorA: left.tileError, tileErrorB: right.tileError, tileCorrelationA: left.tileCorrelation, tileCorrelationB: right.tileCorrelation,
    dryNoise: Math.max(left.dryNoise, right.dryNoise), dryChange: Math.max(left.dryChange, right.dryChange),
  }, geometry: { a: ra.geometry, b: rb.geometry },
  crops: Object.fromEntries([['a', ra], ['b', rb]].flatMap(([view, result]) =>
    Object.entries(result.crops).map(([id, rect]) => [`${view}-${id}`, rect]))) };
}

function measureShadow(scene, a) {
  const cam = camera(scene, 'shadow');
  const rim = placement(scene, 'rim-south');
  const foot = placement(scene, 'rail-foot');
  const y = top(rim), lift = .10;
  const sun = scene.sun.toSun;
  const offset = [-lift * sun[0] / sun[1], 0, -lift * sun[2] / sun[1]];
  const origin = [foot.at[0], y, foot.at[2]];
  const shifted = origin.map((v, i) => v + offset[i]);
  const rail = boxes(scene).filter(o => /^rail-/.test(o.id));
  const fixed = boxes(scene).filter(o => !rail.includes(o) && o !== rim);
  const p = grid(foot.at[0] - .32, foot.at[0] + .22, rim.at[2] - rim.size[2] / 2 + .012,
    rim.at[2] + rim.size[2] / 2 - .012, 48, (x, z) => [x, y + .001, z]);
  const old = [], next = [];
  for (const point of p) {
    const ray = takeDelta(point, cam.pose.eye);
    if (occluded(cam.pose.eye, point, fixed) || fixed.some(o => intersects(point, sun, o, Infinity)) ||
      rail.some(o => intersects(cam.pose.eye, ray, o) || intersects(cam.pose.eye, ray, o, 1, lift))) continue;
    const before = intersects(point, sun, foot, Infinity);
    const after = intersects(point, sun, foot, Infinity, lift);
    const tube = rail.filter(o => o !== foot);
    if (before && !after && !tube.some(o => intersects(point, sun, o, Infinity, lift))) old.push(cam.project(point));
    if (after && !before && !tube.some(o => intersects(point, sun, o, Infinity))) next.push(cam.project(point));
  }
  requireThat(old.length >= 8 && next.length >= 8, `No direct-lit, visible old/new caster footprint (${old.length}/${next.length})`);
  const dry = dryRim(scene, cam, 'rim-south', -.55);
  const marker = rectAround(cam.project(origin.map((n, i) => (n + shifted[i]) / 2)), 43);
  const delta = points => points.map(p => luminance(a.lifted, p) - luminance(a.grounded, p));
  const metrics = {
    footGap: foot.at[1] - foot.size[1] / 2 - y, predictedShift: hypot(pixels2(cam.project(origin)), pixels2(cam.project(shifted))),
    oldSamples: old.length, newSamples: next.length, oldFootprintBrightens: percentile(delta(old), .5),
    newFootprintDarkens: -percentile(delta(next), .5), noise: difference(a.grounded, a.repeat, marker),
    dryNoise: difference(a.grounded, a.repeat, dry), dryChange: difference(a.grounded, a.lifted, dry),
  };
  return { metrics, geometry: { lift, origin, offset, shifted, sun, oldFootprintPixels: old, newFootprintPixels: next },
    crops: { dry, marker } };
}

const measure = { gi: measureGi, refraction: measureRefraction, caustics: measureCaustics,
  reflection: measureReflection, shadow: measureShadow };

export async function collectOptics(game, dir) {
  const results = {};
  try {
    for (const name of probeNames) {
      const folder = `optics/${name}`;
      await mkdir(join(dir, folder), { recursive: true });
      const frames = {};
      const result = results[name] = { frames, previews: [], status: 'UNMEASURED' };
      try {
        const images = {};
        for (const [id, [pose, diag]] of Object.entries(variants[name])) {
          const { image, meta } = await capture(game.page, dir, `${folder}/${id}.png`, pose, { ...normal, ...diag });
          frames[id] = meta;
          images[id] = image;
        }
        requireThat(new Set(Object.values(frames).map(f => `${f.tick}/${f.exposure}`)).size === 1,
          `${name}: ticks and exposure were not locked`);
        const proof = measure[name](game.info.scene, images);
        result.metrics = proof.metrics;
        result.geometry = proof.geometry;
        result.cropRects = proof.crops;
        for (const [id, rect] of Object.entries(proof.crops)) {
          for (const [shot, image] of Object.entries(images)) {
            if (name === 'reflection' && id[0] !== shot[0]) continue;
            if (name === 'caustics' && (id === 'bandB') !== shot.startsWith('b-')) continue;
            const file = `${folder}/${shot}-${id}.png`;
            await saveCrop(join(dir, file), image, rect);
            result.previews.push(file);
          }
        }
        requireThat(Object.values(result.metrics).every(Number.isFinite), `${name}: undefined pixel comparison`);
        result.status = gates[name](proof.metrics) ? 'PASS' : 'FAIL';
        if (result.status === 'FAIL') result.error = `${name}: predeclared geometric/image thresholds not met`;
      } catch (error) {
        result.error = error.message;
      }
    }
  } finally {
    await restore(game.page);
  }
  return results;
}
