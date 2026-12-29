import * as THREE from 'three';
import { breaker, canvas, print, randomStream } from '../football/stadium-art';

type Ink = CanvasRenderingContext2D;
const navy = '#082842', aqua = '#3ce3c8', gold = '#ffbe43', chalk = '#fffcef';
const pi = Math.PI;

function maple(ctx: Ink, finish: Ink) {
  const random = randomStream(1707), grain = randomStream(5721), plank = .1;
  const stains = ['#ebc487', '#f0cd98', '#f4d4a5', '#dfb479', '#ebbe84', '#e5bc87', '#efd09c'];
  ctx.fillStyle = '#a96e3b';
  ctx.fillRect(0, -7.5, 28, 15);
  // A small linear map shares the board cuts, even under the painted lanes.
  // Red controls gloss; green and blue are slight changes in the reflected ray.
  finish.fillStyle = '#a88080';
  finish.fillRect(-4, -11, 36, 22);
  for (let row = 0; row < 150; row++) {
    const z = -7.5 + row * plank;
    for (let x = 0; x < 28;) {
      const w = Math.min(28 - x, (x ? .77 : .15) + 2.1 * random());
      finish.fillStyle = `rgb(${132 + 123 * random()} ${38 + 180 * random()} ${38 + 180 * random()})`;
      finish.fillRect(x, z, w, plank);
      ctx.fillStyle = stains[Math.floor(random() * stains.length)];
      ctx.fillRect(x + .003, z, w - .006, plank - .004);
      ctx.fillStyle = '#fff7d95a';
      ctx.fillRect(x, z, w, .007);
      const knot = .16 + .56 * grain(), lift = (grain() - .5) * .078;
      for (let i = 0; i < 5; i++) {
        const y = z + plank * (.14 + .16 * i);
        ctx.lineWidth = i === 2 ? .019 : .003 + .005 * grain();
        ctx.strokeStyle = i === 2 ? '#ffecbe42' : i % 2 ? '#8e49142b' : '#fff9ce5c';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.bezierCurveTo(x + knot * w, y + lift, x + w * (knot + .17), y - lift * grain(), x + w, y);
        ctx.stroke();
      }
      x += w;
    }
  }
}

function shoeMarks(ctx: Ink, finish: Ink) {
  const random = randomStream(8213);
  for (let i = 0; i < 155; i++) {
    const x = 1.1 + 9 * random(), z = (random() - .5) * 11, a = random() * 2 * pi;
    const size = .07 + .19 * random(), turn = .28 + .94 * random();
    for (const layer of [ctx, finish]) {
      layer.strokeStyle = layer === ctx ? '#41200d1b' : '#207f7f94';
      layer.lineWidth = layer === ctx ? .018 : .044;
      layer.beginPath();
      layer.arc(i % 2 ? x : 28 - x, z, size, a, a + turn);
      layer.stroke();
    }
  }
}

function lettering(ctx: Ink, text: string, x: number, y: number, w: number, h: number, ink: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.font = 'italic 900 100px sans-serif';
  ctx.scale(w / ctx.measureText(text).width, h / 73);
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.fillText(text, 0, 36);
  ctx.restore();
}

function crest(ctx: Ink) {
  ctx.save();
  ctx.translate(14, 0);
  function disc(r: number, ink: string) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, 2 * pi);
    ctx.fillStyle = ink;
    ctx.fill();
  }
  disc(1.84, navy);
  disc(1.78, gold);
  disc(1.735, navy);
  disc(1.38, aqua);
  disc(1.345, '#006477');
  disc(1.19, navy);
  disc(1.15, gold);
  ctx.strokeStyle = navy;
  ctx.lineWidth = .056;
  ctx.stroke(new Path2D('M0 -1.15V1.15M-1.15 0H1.15M-.86 -.75Q0 .69 .86 -.75M-.86 .75Q0 -.69 .86 .75'));
  breaker(ctx, 0, .03, 3.17);
  for (const side of [-1, 1]) {
    const word = side < 0 ? 'HARBOR' : 'BREAKERS';
    for (let j = 0; j < word.length; j++) {
      ctx.save();
      ctx.rotate(-side * (j - (word.length - 1) / 2) * .21);
      lettering(ctx, word[j], 0, 1.55 * side, .21, .2, chalk);
      ctx.restore();
    }
  }
  ctx.restore();
}

function halfCourt(ctx: Ink, end: number) {
  const r = 6.75, corner = 6.6, angle = Math.asin(corner / r);
  ctx.save();
  ctx.translate(end, 0);
  if (end) ctx.rotate(pi);
  ctx.beginPath();
  ctx.moveTo(0, -corner);
  ctx.arc(1.575, 0, r, -angle, angle);
  ctx.lineTo(0, corner);
  ctx.fillStyle = '#ffedba39';
  ctx.fill();
  ctx.strokeStyle = navy;
  ctx.lineWidth = .06;
  ctx.stroke();

  const paint = ctx.createLinearGradient(0, 0, 5.8, 0);
  paint.addColorStop(0, '#024961f9');
  paint.addColorStop(1, '#007b81f7');
  ctx.fillStyle = paint;
  ctx.fillRect(0, -2.45, 5.8, 4.9);
  ctx.strokeRect(0, -2.45, 5.8, 4.9);
  ctx.beginPath();
  ctx.arc(5.8, 0, 1.8, -pi / 2, pi / 2);
  ctx.stroke();
  ctx.strokeStyle = chalk;
  ctx.lineWidth = .05;
  ctx.strokeRect(0, -2.425, 5.775, 4.85);
  ctx.beginPath();
  ctx.arc(5.8, 0, 1.8, pi / 2, 1.5 * pi);
  ctx.setLineDash([.3, .21]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(1.2, -1.3);
  ctx.arc(1.575, 0, 1.3, -pi / 2, pi / 2);
  ctx.lineTo(1.2, 1.3);
  ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.fillStyle = navy;
    for (const x of [1.75, 2.65, 3.95, 4.85]) ctx.fillRect(x, side * 2.45, x === 2.65 ? .4 : .05, side * .15);
    ctx.fillStyle = aqua;
    ctx.fillRect(.05, side * 2.31, 5.6, side * .038);
    ctx.fillStyle = chalk;
    ctx.fillRect(8.325, side * 7.5, .05, side * .2);
  }
  ctx.translate(-1.2, 0);
  ctx.rotate(-pi / 2);
  for (const side of [-1, 1]) breaker(ctx, side * 5.99, 0, 1.53);
  lettering(ctx, end ? 'B R E A K E R S' : 'H A R B O R', 0, .05, 9.45, 1.08, '#007b81');
  lettering(ctx, end ? 'B R E A K E R S' : 'H A R B O R', 0, -.04, 9.45, 1.08, chalk);
  ctx.restore();
}

function floor(ctx: Ink, finish: Ink, low: boolean) {
  ctx.fillStyle = '#081423';
  ctx.fillRect(-4, -11, 36, 22);
  for (const [inset, ink] of [[0, '#007782'], [.18, gold], [.23, navy]] as const) {
    ctx.fillStyle = ink;
    ctx.fillRect(-2.5 + inset, -9.05 + inset, 33 - 2 * inset, 18.1 - 2 * inset);
  }
  maple(ctx, finish);
  for (const end of [0, 28]) halfCourt(ctx, end);
  shoeMarks(ctx, finish);
  ctx.fillStyle = navy;
  ctx.fillRect(13.97, -7.5, .06, 15);
  ctx.lineWidth = .063;
  ctx.strokeStyle = chalk;
  ctx.strokeRect(0, -7.5, 28, 15);
  crest(ctx);
  for (const s of [-1, 1]) {
    for (const x of [3, 25]) {
      ctx.fillStyle = aqua;
      ctx.fillRect(x - 2.85, 8.11 * s, 5.7, .085);
      ctx.fillStyle = gold;
      ctx.fillRect(x - 2.85, 8.11 * s + .15, 4.9, .032);
    }
    lettering(ctx, s < 0 ? 'H A R B O R' : 'B R E A K E R S', 14 + s * 4.11, 8.14, 5.8, .4, chalk);
  }
  breaker(ctx, 14, 8.12, 1.08);
  lettering(ctx, 'S I D E L I N E    B A S K E T B A L L', 14, -8.08, 8.4, .36, aqua);

  function contact(x: number, z: number, w: number, h: number) {
    ctx.save();
    ctx.translate(x, z);
    ctx.scale(w, h);
    const shade = ctx.createRadialGradient(0, 0, .18, 0, 0, 1);
    shade.addColorStop(0, '#020e1bdb');
    shade.addColorStop(1, '#010e1b00');
    ctx.fillStyle = shade;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  contact(14, -9.24, 6.8, 1.34);
  for (const d of [-1, 1]) {
    contact(14 + d * 8.56, -9.53, 5.15, 1.32);
    contact(14 + d * 16.46, 0, 1.95, 1.25);
    if (low) {
      ctx.globalAlpha = .48;
      contact(14 + d * 14.67, 0, 2.4, .8);
      ctx.globalAlpha = 1;
    }
  }
}

export function hardwood(scene: THREE.Scene, low: boolean) {
  const scale = low ? 56 : 108, ctx = canvas(36 * scale, 22 * scale);
  const resolution = low ? 20 : 30, finish = canvas(36 * resolution, 22 * resolution);
  ctx.setTransform(scale, 0, 0, scale, 4 * scale, 11 * scale);
  finish.setTransform(resolution, 0, 0, resolution, 4 * resolution, 11 * resolution);
  floor(ctx, finish, low);
  const material = new THREE.MeshPhongMaterial({
    map: print(ctx, low ? 4 : 8), color: 0xe4e4e4, specular: 0x191f24, shininess: 68, toneMapped: false,
    specularMap: new THREE.CanvasTexture(finish.canvas),
  });
  // Intersect the reflected view ray with the lamps and the upper ribbon.
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <specularmap_fragment>', /* glsl */`
      vec3 finish = texture2D(specularMap, vSpecularMapUv).rgb;
      float specularStrength = finish.r;
    `).replace('#include <opaque_fragment>', /* glsl */`
      vec2 floorPoint = (vMapUv - .5) * vec2(36., -22.);
      vec2 sight = (floorPoint - cameraPosition.xz + vec2(14., 0.)) / max(cameraPosition.y, 1.);
      float edge = max(abs(floorPoint.x) / 16.5, abs(floorPoint.y) / 9.05);
      float grazing = 1. - inversesqrt(1. + dot(sight, sight));
      float polish = finish.r * (.75 + grazing * grazing) * (1. - smoothstep(.92, 1., edge));
      vec2 tilt = (finish.gb - .5) * vec2(.30, .57);
      vec2 lamps = floorPoint + 8.6 * sight + tilt;
      vec2 bank = abs(mod(lamps, vec2(6.6, 8.2)) - vec2(3.3, 4.1));
      vec2 strip = 1. - smoothstep(vec2(.93, .06), vec2(1.95, .81), bank);
      float panel = 1. - .5 * smoothstep(.1, .49, abs(fract(bank.x + .5) - .5));
      float glow = 1. - smoothstep(.1, 3.4, length(bank * vec2(.83, 1.12)));
      vec2 ends = 1. - smoothstep(vec2(11., 12.8), vec2(14., 15.8), abs(lamps));
      float glint = ends.x * ends.y * (.38 * panel * strip.x * strip.y + .15 * glow);
      vec2 wall = abs(floorPoint + 7. * sight + tilt) - vec2(13.5, 6.5);
      float ribbon = 1. - smoothstep(.15, 2.7, abs(length(max(wall, 0.)) - 13.34));
      outgoingLight *= 1. - .19 * smoothstep(.38, .98, edge);
      outgoingLight += polish * (.32 + diffuseColor.r) *
        (vec3(.88, .95, 1.) * glint + vec3(.016, .071, .08) * ribbon);
      #include <opaque_fragment>
    `);
  };
  const court = new THREE.Mesh(new THREE.PlaneGeometry(36, 22), material);
  court.rotation.x = -pi / 2;
  court.position.x = 14;
  court.receiveShadow = !low;
  scene.add(court);
}
