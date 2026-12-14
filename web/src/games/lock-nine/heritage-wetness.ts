import { Vector4 } from 'three';
import type { Footfall } from '../../body-motion';

const capacity = 8;

export function createWetSoles() {
  const prints = Array.from({ length: capacity }, () => new Vector4());
  const marks: { step: Footfall; yaw: number; strength: number }[] = [];
  const count = { value: 0 };
  let leftWater = -Infinity, strength = 0;
  function reset() {
    leftWater = -Infinity;
    strength = count.value = marks.length = 0;
  }
  function update(seconds: number, step: Footfall | null, yaw: number, soaked: boolean, deck: boolean, locked: boolean) {
    if (soaked) {
      leftWater = seconds;
      strength = 1;
    } else if (step && deck && seconds - leftWater < 12 && strength > .15) {
      if (marks.length === capacity) marks.shift();
      marks.push({ step, yaw, strength });
      strength *= .72;
    }
    while (marks.length && seconds - marks[0].step.time > 18) marks.shift();
    count.value = locked ? 0 : marks.length;
    for (let i = 0; i < count.value; i++) {
      const mark = marks[i];
      const evaporated = Math.max(0, seconds - mark.step.time - 3) / 15;
      prints[i].set(mark.step.x, mark.step.z, mark.yaw, mark.step.side * mark.strength * (1 - evaporated));
    }
  }
  return { uniforms: { hPrints: { value: prints }, hPrintCount: count }, reset, update };
}

export const wetSolesGLSL = /* glsl */`
  uniform vec4 hPrints[${capacity}];
  uniform int hPrintCount;
  float hTracks(vec2 p, float grain) {
    float wet = .0;
    for (int i = 0; i < hPrintCount; i++) {
      vec4 mark = hPrints[i];
      vec2 offset = p - mark.xy;
      if (dot(offset, offset) > .030) continue;
      vec2 right = vec2(cos(mark.z), sin(mark.z));
      vec2 shoe = vec2(dot(offset, right) * sign(mark.w), dot(offset, vec2(right.y, -right.x)));
      float heel = length((shoe - vec2(.0, -.087)) / vec2(.049, .057));
      float tread = length((shoe - vec2(-.007, .057)) / vec2(.058, .096));
      float shape = 1.0 - smoothstep(.76, 1.11, min(heel, tread) + .29 * grain);
      float grooves = smoothstep(.23, .7, sin(280.0 * (shoe.y + .46 * abs(shoe.x))));
      wet = max(wet, shape * abs(mark.w) * (.92 - .26 * grooves));
    }
    return wet;
  }
`;
