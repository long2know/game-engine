import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DataUtils } from 'three';
import { createCaustics } from '../../web/src/optics-caustics.ts';

const scene = JSON.parse(readFileSync(new URL('../../web/public/scene/w1.json', import.meta.url), 'utf8'));
const caustics = createCaustics(scene);
const samples = texture => Array.from(texture.image.data, DataUtils.fromHalfFloat);
const sum = values => values.reduce((a, b) => a + b, 0);
const flat = samples(caustics.update(0, 0));
const wave = samples(caustics.update(.35, 1));
const later = samples(caustics.update(1.95, 1));
const open = createCaustics({ ...scene, objects: scene.objects.filter(o => !o.id.startsWith('louver-')) });

assert(Math.max(...flat) <= 1.001 && sum(flat) > 0, 'flat water transmits but does not focus sunlight');
assert(Math.max(...wave) > 2, 'changing normals concentrate sunlight');
assert(Math.abs(sum(flat) - sum(wave)) < .15 * sum(flat), 'the ripple primarily redistributes incident flux');
assert(sum(wave.map((v, i) => Math.abs(v - later[i]))) > .2 * sum(flat), 'advancing the wave moves the landing field');
assert(sum(samples(open.update(0, 0))) > 1.1 * sum(flat), 'actual louver geometry occludes the sun');
assert.deepEqual(samples(caustics.update(1.95, 0)), flat, 'flattening removes phase-dependent focusing');
console.log('Caustic checks passed: louver visibility, flat normalization, focusing, flux and motion.');
