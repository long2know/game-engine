import * as THREE from 'three';
import { line, oval, seed, wash, type Brush } from '../../museums-paint';
import { grain, paint, stops, type StationId } from './station-paint';

// Red is the physical profile, green the finish. The lamp pools and shadows
// belong only in the colour pass, not in the height of the stone.
function stone(name: string, high: boolean, height: number, repeat: number,
  roughness: number, draw: (c: Brush, profile: boolean) => void) {
  // The long platform repeats twelve times. A half-size map loses the
  // fine grout and wheel marks at the first oblique mip.
  const scale = repeat > 1 ? 1 : .75;
  const map = paint(name, high, 768, height, c => draw(c, false), scale);
  const detail = paint(`${name} / rilievo`, high, 768, height, c => draw(c, true), scale);
  detail.colorSpace = THREE.NoColorSpace;
  for (const texture of [map, detail]) {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.y = repeat;
    if (repeat > 1) texture.anisotropy = 8;
  }
  return new THREE.MeshStandardMaterial({ name, map, emissiveMap: map, emissive: 0x514c46,
    roughness: roughness * 1.35, roughnessMap: detail, bumpMap: detail, bumpScale: high ? .43 : .382 });
}

function slabs(c: Brush, profile: boolean, height: number, w: number, h: number, color: string, block = false) {
  const random = seed(176);
  c.fillStyle = profile ? '#11fc00' : '#635f58';
  c.fillRect(0, 0, 768, height);
  for (let y = 0; y < height; y += h) {
    for (let x = block && y % (2 * h) ? -w / 2 : 0; x < 768; x += w) {
      const delta = random(), chip = random() ** 3, joint = w < 48 ? 1.2 : .86 + chip * .54;
      c.fillStyle = profile ? `rgb(134,${163 + delta * 50},0)` : color;
      c.fillRect(x + joint, y + joint, w - joint, h - joint);
      if (!profile) {
        c.fillStyle = `rgba(59,42,27,${.025 + delta * .128})`;
        c.fillRect(x + joint, y + joint, w - joint, h - joint);
      }
      c.fillStyle = profile ? '#6ac400' : '#fffbea65';
      c.fillRect(x + joint, y + joint, w - 2 * joint, .95);
      c.fillRect(x + joint, y + 2, .65, h - 3);
      c.fillStyle = profile ? '#62d400' : '#45372630';
      c.fillRect(x + joint, y + h - 1, w - joint, .9);
      c.fillRect(x + w - .85, y + joint, .85, h - joint);
      if (chip > .6) {
        const u = x + random() * w;
        line(c, [[u - 2, y], [u, y + 1 + chip * 1.9], [u + 2, y]], profile ? '#34d000' : '#5e574e89', 1);
      }
    }
  }
}

function scuffs(c: Brush, profile: boolean, h: number) {
  const random = seed(147);
  for (let i = 0; i < 128; i++) {
    const x = 21 + random() * 732, y = random() * h, direction = random() * Math.PI;
    const radius = 3 + random() ** 3 * 24;
    c.beginPath();
    c.ellipse(x, y, radius, radius * .62, direction, 0, .24 + random() * 1.27);
    c.strokeStyle = profile ? '#80fc0066' : i % 4 ? '#31282625' : '#fffbef51';
    c.lineWidth = .42 + random() * 1.7;
    c.stroke();
  }
  // Pairs of rubber tracks where carts turn across the walking lane.
  for (let i = 0; i < 8; i++) {
    const x = 73 + random() * 589, y = random() * h, dx = random() * 92 - 46;
    for (const d of [0, 33]) {
      c.beginPath();
      c.moveTo(x + d, y);
      c.quadraticCurveTo(x + d, y + 54, x + dx + d, y + 96);
      c.strokeStyle = profile ? '#80ef002b' : '#261d1a0e';
      c.lineWidth = 1.9;
      c.stroke();
    }
  }
}

function tactile(c: Brush, profile: boolean) {
  c.fillStyle = profile ? '#83c600' : '#d2c9b4';
  c.fillRect(0, 0, 58, 896);
  c.fillStyle = profile ? '#29fb00' : '#4b4439';
  c.fillRect(7, 0, 42, 896);
  const random = seed(94);
  for (let y = 0; y < 896; y += 32) {
    const worn = random() > .64;
    c.fillStyle = profile ? '#70e500' : worn ? '#dfad43' : '#ecb93f';
    c.fillRect(9, y + 1, 38, 31);
    if (y % 64 === 0) {
      c.fillStyle = profile ? '#31ff00' : '#38332d99';
      c.fillRect(0, y, 58, 1);
    }
    for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) {
      const u = 13 + 7.5 * i, v = 4 + y + j * 8;
      if (!profile) oval(c, u + .33, v + .79, 2.47, 2.41, '#824c16');
      oval(c, u, v, 2.23, 2.19, profile ? '#f18100' : worn ? '#f1c15c' : '#f9ce65');
      if (!profile) oval(c, u - .2, v - 1.36, 1.41, .54, '#fff2ba');
    }
  }
}

export function paving(high: boolean, metro: boolean, repeat: number, concourse = false) {
  const floor = stone('Banchina / pietra', high, 896, repeat, metro ? .5 : .38, (c, profile) => {
    slabs(c, profile, 896, concourse ? 768 / 14 : 64, 64, metro ? '#aba599' : '#c6bfb4');
    if (!concourse) tactile(c, profile);
    const shade = c.createLinearGradient(0, 0, 768, 0);
    for (const [u, color, polish] of [[0, '#211c2769', 0], [.09, '#31282525', 0], [.19, '#fffae520', .51],
      [.46, '#382d3011', .08], [.62, '#fff9dc18', .45], [1, '#211e2354', 0]] as const)
      shade.addColorStop(u, profile ? `rgba(132,94,0,${polish})` : color);
    c.fillStyle = shade;
    c.fillRect(0, 0, 768, 896);
    if (!profile) wash(c, 0, 0, 768, 896, ['#18182321', '#ffffff00', '#ffffff0d', '#ffffff00', '#18182321']);
    scuffs(c, profile, 896);
    grain(c, 768, 896, profile ? 13 : 42);
    if (!profile) grain(c, 768, 896, 19, 6, 4);
  });
  floor.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', /* glsl */`
      #include <normal_fragment_maps>
      vec2 at = tourPoint.xz;
      vec3 vein = texture2D(strata, at * vec2(.29, .12)).rga - .5;
      float quartz = texture2D(mineral, at * 1.09 + vein.rg * .013).r - .5;
      float wear = smoothstep(.47, .92, abs(vein.b) + .57 * abs(vein.g) + .35 * quartz);
      float salt = smoothstep(.21, .52, quartz + .51 * vein.g);
      diffuseColor.rgb *= 1. + .61 * quartz + .14 * vein.b + .12 * vein.r - .21 * wear + .17 * salt;
      // Trolleys polish two narrow tracks along the concourse. Keep
      // them in metres across tile boundaries, not in the repeating UVs.
      float x = at.x - (at.x > 2500. ? 3500. : 1800.);
      float traffic = min(abs(x - 4.25), abs(x - 9.1)) + .26 * vein.b + .12 * sin(.81 * at.y);
      float polish = 1. - smoothstep(.09, .53, abs(traffic - .317));
      float track = 1. - smoothstep(.0, .048, abs(traffic - .317) + .034 * quartz);
      float trace = track * smoothstep(-.17, .24, vein.r + .37 * quartz);
      diffuseColor.rgb *= 1. - .093 * polish - .19 * trace;
      roughnessFactor = clamp(roughnessFactor + .37 * quartz + .13 * vein.g + .18 * wear - .127 * polish, .198, .78);
    `);
  };
  return floor;
}

function travertine(c: Brush, profile: boolean, high: boolean) {
  const random = seed(351);
  for (let i = 0; i < (high ? 810 : 320); i++) {
    const x = random() * 768, y = random() * 384;
    for (let j = 0; j < 6; j++) {
      const u = x + random() * 37, v = y + random() ** 2 * 5, r = .48 + random() ** 4 * 3;
      if (!profile) oval(c, u, v + .82, r, .54, '#fff5da65');
      oval(c, u, v, r, .3 + random() * .67, profile ? '#27ef0085' : '#4e342455');
    }
  }
  grain(c, 768, 384, profile ? 14 : 34, 9, 1.7);
}

export function cladding(id: StationId, high: boolean) {
  // Above ground this material covers the concourse and airport link,
  // not a ceramic tunnel wall. Continue the platform courses across them.
  if (stops[id].track !== 'B') return paving(high, false, 1, true);
  const block = id === 'colosseo', tile = id === 'cavour';
  return stone('Rivestimento / ceramica', high, 384, 1, block ? .63 : tile ? .29 : .41, (c, profile) => {
    slabs(c, profile, 384, block ? 96 : tile ? 32 : 64, tile ? 16 : 48,
      block ? '#ddc6a4' : tile ? '#e0e3d4' : '#dfdcd3', block);
    if (block) travertine(c, profile, high);
    grain(c, 768, 384, profile ? 12 : 33);
    if (profile) return;
    grain(c, 768, 384, 24, 4, 8);
    const random = seed(49);
    for (let i = 0; i < 190; i++) {
      const x = random() * 768;
      const stain = c.createLinearGradient(0, 384, 0, 334 - random() ** 2 * 92);
      stain.addColorStop(0, '#34251e39');
      stain.addColorStop(1, '#3c302700');
      c.fillStyle = stain;
      c.fillRect(x, 224, 1 + random() ** 3 * 14, 160);
    }
    wash(c, 0, 0, 768, 384, ['#18171d99', '#27222010', '#52413413', '#42312b48', '#261e1fc2']);
    // The two housings sit 2.17 m to either side of the centre of the bay.
    const y = 384 * (1 - 3.11 / (id === 'termini-metro' ? 4.98 : 3.65));
    for (const x of [176, 592]) {
      c.save();
      c.translate(x, y);
      c.scale(1.38, 1);
      const spill = c.createRadialGradient(0, 4, 2, 0, 43, 145);
      spill.addColorStop(0, '#fffadeae');
      spill.addColorStop(.48, '#fff2d44e');
      spill.addColorStop(1, '#fff3de00');
      c.fillStyle = spill;
      c.fillRect(-148, -110, 296, 306);
      c.restore();
    }
  });
}
