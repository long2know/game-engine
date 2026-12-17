import * as THREE from 'three';
import type { Vec3 } from '../../../scene';
import type { AutomobileKind, Press } from './automobiles';
import { detach, type VehicleDamage } from './damage';

export const panel = { shell: 0, bumper: 1, bonnet: 2, trim: 3, mirror: 4, belt: 5, well: 6 };
const wellFinish = 14;

// Classify whole sheets, not individual vertices: when a mount gives way its
// entire moulding must leave, including rolled edges and the plate on a chrome bar.
export function damageForm(kind: AutomobileKind, w: number, size: { length: number; height: number; wheelbase: number },
  cowl: number) {
  const { smoothstep } = THREE.MathUtils;
  const half = size.length / 2, beetle = kind === 'beetle', bus = kind === 'microbus';
  function assembly(xyz: number[], first: number, finish: number, rings: number) {
    if (finish === wellFinish) return panel.well;
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let i = first; i < xyz.length; i += 3) {
      x0 = Math.min(x0, xyz[i]); x1 = Math.max(x1, xyz[i]);
      y0 = Math.min(y0, xyz[i + 1]); y1 = Math.max(y1, xyz[i + 1]);
      z0 = Math.min(z0, xyz[i + 2]); z1 = Math.max(z1, xyz[i + 2]);
    }
    const x = (x0 + x1) / 2, z = (z0 + z1) / 2, dx = x1 - x0, dz = z1 - z0;
    if (finish === 3) {
      // High nibble: front/rear/left/right. Low nibble: aspect and a stable
      // fracture variant, so a row of identical bus windows doesn't repeat.
      const zone = dx > dz && Math.abs(x) < .65 * w ? z < 0 ? 1 : 2 : x < 0 ? 3 : 4;
      const variant = Math.round(3 * z) + (x > .1 ? 1 : 0) + (y0 > 1.72 ? 3 : 0);
      return 16 * zone + (dx > .8 ? 8 : 0) + (variant & 7);
    }
    if (!bus && z0 < -.76 * half && z1 < -.35 * half) {
      const lid = finish === 1 && dx > .9 && dz > .3;
      const bead = beetle ? (finish === 2 || finish === 11) && Math.abs(x) < .46 && y0 > .32 && y1 > .49 :
        finish === 11 && y0 > .6;
      if (lid || bead) return panel.bonnet;
    }
    if (Math.abs(z) > (bus ? .88 : .82) * half) {
      if (y1 > .25 && y1 < (bus || beetle ? .5 : .41) && !(beetle && finish === 1)) return panel.bumper;
      if (finish !== 1 && finish !== 10 && y0 > .31 && y1 < .65 * size.height && y1 - y0 < .48) return panel.trim;
    }
    if (Math.max(-x0, x1) > 1.05 * w && y1 > .62 * size.height && z < 0 && dz < .29) return panel.mirror;
    if (rings && Math.abs(x) > .82 * w && y1 < .61 * size.height && y1 - y0 < .071 && dz > .09 &&
        (finish === 2 || finish === 7 || finish === 11)) return panel.belt;
    return panel.shell;
  }
  // Four signed bytes replace the old float finish ID. Matching coordinates
  // get matching crush weights across panel seams, glass and door hinges.
  return (parts: number[], xyz: number[], first: number, finish: number, rigid: boolean, rings: number) => {
    const part = rigid ? panel.shell : assembly(xyz, first, finish, rings);
    for (let i = first; i < xyz.length; i += 3) {
      if (rigid) { parts.push(finish, part, 0, 0); continue; }
      const x = xyz[i], y = xyz[i + 1], z = xyz[i + 2];
      const low = 127 * (1 - .81 * smoothstep(y, .42 * size.height, .9 * size.height));
      const end = smoothstep(z, half * .49, half * .94) - smoothstep(-z, cowl, half * .94);
      const flank = smoothstep(Math.abs(x) / w, beetle ? .71 : .77, beetle ? .9 : 1);
      const arch = 1 - .68 * smoothstep(Math.abs(z) / size.wheelbase, .27, .47);
      // Mirrors are behind the cowl. Use their spare end weight to keep the
      // first ring of the stalk fixed to the door as the housing drops.
      let longitudinal = low * end;
      if (part === panel.mirror) {
        const row = Math.floor(rings * (i - first) / (xyz.length - first));
        longitudinal = rings > 1 ? 127 * row / (rings - 1) : 127;
      }
      parts.push(finish, part, Math.round(longitudinal), Math.round(low * Math.sign(x) * flank * arch));
    }
    return part;
  };
}

// A recessed tray and ribbed casting show through the opening after the lid
// springs up. They belong to the same indexed shell, not another draw call.
export function bonnetWell(b: Press, lid: (u: number, v: number) => Vec3) {
  const n = b.distant ? 6 : 12;
  b.sheet({ colour: 0x232327, finish: wellFinish }, n, 4, (u, v) => {
    const [x, y, z] = lid(u, v);
    return [x, y - .015 - .17 * Math.min(1, 8 * u, 8 * (1 - u), 4 * v, 4 * (1 - v)), z];
  });
  if (!b.distant) b.sheet({ colour: 0x696c6d, finish: wellFinish }, 16, 4, (u, v) => {
    const [x, y, z] = lid(.37 + .26 * u, .21 + .49 * v);
    return [x, y - (u > 0 && v > 0 && u < 1 && v < 1 ? .068 + .023 * Math.cos(16 * Math.PI * u) : .194), z];
  });
}

// Two normalized RGBA attributes per slot. Slots are repacked every view, so
// even an intact car must overwrite the previous occupant's condition.
export function damageInstances(g: THREE.BufferGeometry, capacity: number) {
  const stream = () => new THREE.InstancedBufferAttribute(new Uint8Array(capacity * 4), 4, true)
    .setUsage(THREE.DynamicDrawUsage);
  const zones = stream(), condition = stream();
  g.setAttribute('zones', zones);
  g.setAttribute('condition', condition);
  return (i: number, d?: VehicleDamage, seconds = 0, speed = 0) => {
    if (!d || !(d.damage || d.front || d.rear || d.left || d.right || d.wreckTick)) {
      zones.setXYZW(i, 0, 0, 0, 0);
      condition.setXYZW(i, 0, 0, 0, 0);
      return;
    }
    const seed = Math.max(1, Math.imul(d.id + 1, 0x9e3779b1) >>> 24) / 255;
    const kick = Math.exp(-2.8 * Math.max(0, seconds - d.hitTick / 60));
    const swing = !seconds || d.wreckTick ? 0 : Math.sin(10 * seconds + 6.28 * seed) *
      (.08 + .45 * Math.min(1, Math.abs(speed) / 18) + .47 * kick);
    zones.setXYZW(i, d.front, d.rear, d.left, d.right);
    condition.setXYZW(i, d.damage, d.wreckTick > 0 ? 1 : 0, .5 + .5 * swing, seed);
  };
}

// Operate in the rest pose, before swinging the door. The opaque, transparent
// and moving-shadow passes all use the same folds and missing triangles.
export const crumple = /* glsl */`
  attribute vec4 coach, zones, condition;
  varying vec4 vCrash;
  vec3 crumple(vec3 p) {
    vCrash = vec4(0.);
    float piece = coach.y, wreck = condition.y;
    if (piece == ${panel.well}. && max(zones.x, wreck) < .09) return vec3(0.);
    if (condition.w == 0.) return p;

    vec2 endSide = max(vec2(.34 * wreck), vec2(p.z < 0. ? zones.x : zones.y, p.x < 0. ? zones.z : zones.w));
    vec2 dent = coach.zw * endSide / 127.;
    bool mirror = piece == ${panel.mirror}.;
    if (mirror) dent.x = 0.;
    float strain = max(abs(dent.x), abs(dent.y));
    if (coach.x == 3.) {
      int pane = int(piece / 16.) - 1;
      float hit = max(zones[pane], .59 * smoothstep(.23, .88, condition.x));
      if (wreck > .5 || (hit >= .92 && pane != 0)) return vec3(0.);
      // Laminated windscreens retain a few teeth along the frame until the fire.
      float variant = step(8., mod(piece, 16.)) + fract(condition.w + .617 * piece);
      if (hit > .035) vCrash = vec4(uv, min(.81, hit), -1. - variant);
    } else {
      vec2 marks = p.xy + vec2(.91, .17) * p.z + condition.w;
      if (mount.x >= 2. || coach.x == 9.) {
        vCrash = vec4(marks, 0., wreck);
        return p;
      }
      vCrash = vec4(marks, strain, max(wreck, .69 * smoothstep(.28, .97, condition.x)));
    }

    float bias = 2. * condition.w - 1., swing = 2. * condition.z - 1.;
    float crease = .67 * sin(dot(p, vec3(13., -17., 16.)) + 5. * bias)
      + .33 * sin(dot(p, vec3(-28., 32., 9.)));
    float crater = max(0., 1. - abs(p.x - .41 * bias) - .8 * abs(p.y - .57));
    p.z -= dent.x * (.193 + .196 * crater + .094 * crease);
    p.x -= dent.y * (.162 + .089 * crease);
    float roof = smoothstep(.92, 1.46, p.y);
    float buckle = sin(3.5 * p.z + bias) + .34 * sin(5. * p.x + p.z);
    p.y += .116 * strain * crease * (1. - .74 * roof) - wreck * roof * (.175 + .062 * buckle);

    float corner = clamp(.54 + sign(bias) * .58 * p.x, 0., 1.);
    if (piece == ${panel.bumper}. || piece == ${panel.trim}.) {
      bool bar = piece == ${panel.bumper}.;
      if (wreck > .5 || endSide.x > (bar ? ${detach.bumper} : .64)) return vec3(0.);
      float loose = smoothstep(.085, .59, endSide.x) * (.11 + corner);
      p.y = max(.024, p.y - loose * (bar ? .218 + .05 * swing : .077));
      p.z += sign(p.z) * loose * (bar ? .136 + .04 * swing : .048);
    } else if (piece == ${panel.bonnet}.) {
      if (wreck > .5 || zones.x > ${detach.bonnet}) return vec3(0.);
      float sprung = smoothstep(.079, .67, zones.x) * smoothstep(.02, .83, abs(coach.z) / 127.);
      p.y += sprung * (.245 + .171 * corner + .058 * swing);
      p.z += .067 * sprung;
    } else if (mirror || piece == ${panel.belt}.) {
      if (wreck > .5 || endSide.y > (mirror ? ${detach.mirror} : ${detach.belt})) return vec3(0.);
      float tip = mirror ? coach.z / 127. : clamp(.45 + .53 * sign(bias) * p.z, 0., 1.);
      float loose = smoothstep(.078, .49, endSide.y) * tip;
      p.y = max(.03, p.y - loose * (.187 + .054 * swing));
      p.x += sign(p.x) * loose * (.059 + .044 * swing);
    }
    return p;
  }
`;

// Jittered spokes, joined by polygonal rings. Each cell falls out as a unit;
// increasing the damage never re-rolls the pattern on the remaining glass.
export const fractures = /* glsl */`
  varying vec4 vCrash;
  float fractures() {
    float seed = fract(-vCrash.w), hit = vCrash.z;
    vec2 origin = vec2(.23 + .54 * seed, .24 + .32 * fract(5.17 * seed));
    vec2 q = (vCrash.xy - origin) * vec2(vCrash.w <= -2. ? 2.14 : 1.14, 1.);
    float r = length(q), pixel = max(.0008, length(fwidth(q)));
    float ray = 2.864789 * atan(q.y, q.x + .00001) + 17. * seed;
    ray += .22 * sin(1.39626 * ray) + .21 * abs(fract(9. * r + seed) - .5);
    vec2 jitter = fract(sin(53.3 * mod(floor(ray) + vec2(0., 1.), 18.) + seed) * 147.1);
    float ring = 7.3 * r + 1.2 * mix(jitter.x, jitter.y, fract(ray));
    float shard = fract(sin(93.7 * floor(ray) + 31.4 * floor(ring) + seed) * 279.3);
    if (2.01 * (hit - .32) > .66 * shard + .053 * floor(ring)) discard;
    vec2 edge = .5 - abs(fract(vec2(ray, ring)) - .5);
    float gap = min(edge.x * r * .32, edge.y * .102);
    float line = (1. - smoothstep(.0004, .0026 + pixel, gap)) * min(1., .016 / pixel);
    float extent = .048 + 1.73 * hit;
    return (1. - smoothstep(.72 * extent, extent, r)) * min(1., line + .24 * shard * hit);
  }
`;

export const scarring = /* glsl */`
  float scuff = 0.;
  if (vCrash.w < 0.) {
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.65, .78, .81), fractures());
  } else if (vCrash.z + vCrash.w > 0.) {
    vec4 grit = texture2D(strata, vCrash.xy * .74);
    vec4 streak = texture2D(strata, vCrash.xy * vec2(.36, 5.2));
    float strike = smoothstep(.026, .2, vCrash.z);
    float score = .6 * streak.b + .27 * streak.g + .13 * grit.a + .12 * vCrash.z;
    float scraped = strike * smoothstep(.51, .72, score);
    vec3 primer = mix(vec3(.028, .026, .024), vec3(.48, .46, .41), smoothstep(.61, .77, score));
    diffuseColor.rgb = mix(diffuseColor.rgb * (1. - .34 * strike), primer, scraped);
    float heat = max(.79 * vCrash.z, vCrash.w) + dot(grit.rgb - .5, vec3(.46, .29, .18));
    float soot = smoothstep(.37, .76, heat);
    vec3 ash = mix(vec3(.135, .046, .019), vec3(.025, .022, .021), smoothstep(.4, .7, heat));
    diffuseColor.rgb = mix(diffuseColor.rgb, ash * (.52 + grit.a), soot);
    scuff = max(soot, .72 * scraped);
    roughnessFactor = mix(roughnessFactor, .89, scuff);
    metalnessFactor *= 1. - scuff;
  }
`;
