import * as THREE from 'three';
import { breaker, canvas, print, randomStream } from '../football/stadium-art';

type Ink = CanvasRenderingContext2D;
const pi = Math.PI, white = '#fffdf5', navy = '#101f46', gold = '#ffda5a', mint = '#57f2e4';

function lettering(ctx: Ink, word: string, x: number, z: number, w: number, h: number, ink: string) {
  ctx.save();
  ctx.font = 'italic 900 100px sans-serif';
  ctx.textAlign = 'center';
  ctx.translate(x, z);
  ctx.scale(w / ctx.measureText(word).width, h / 72);
  ctx.fillStyle = ink;
  ctx.fillText(word, 0, 36);
  ctx.restore();
}

function arc(ctx: Ink, r: number) {
  ctx.beginPath();
  ctx.arc(0, -1.5, r, -pi / 2, 0);
  ctx.arc(0, 1.5, r, 0, pi / 2);
}

function end(ctx: Ink, x: number) {
  ctx.save();
  ctx.translate(x, 0);
  if (x) ctx.rotate(pi);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, -10, 10, 20);
  ctx.clip();

  arc(ctx, 9);
  ctx.fillStyle = '#def7ff25';
  ctx.fill();
  ctx.strokeStyle = white;
  ctx.lineWidth = .079;
  ctx.setLineDash([.19, .19]);
  ctx.stroke();
  ctx.setLineDash([]);
  const blue = ctx.createLinearGradient(0, -5, 6, 2);
  blue.addColorStop(0, '#293d98');
  blue.addColorStop(1, '#225bc1');
  arc(ctx, 6);
  ctx.fillStyle = blue;
  ctx.fill();
  ctx.lineWidth = .09;
  ctx.stroke();
  ctx.fillStyle = white;
  ctx.fillRect(6.96, -.5, .08, 1);
  ctx.fillRect(3.965, -.12, .07, .24);
  ctx.clip();
  ctx.save();
  ctx.translate(0, 4.5);
  ctx.rotate(-.46);
  for (let i = -4; i < 6; i++) {
    ctx.fillStyle = '#d1ebff0b';
    ctx.fillRect(-5, i * 1.25, 16, .72);
    ctx.fillStyle = '#d1ebff12';
    ctx.fillRect(-5, i * 1.25 + .8, 16, .06);
  }
  ctx.restore();
  for (let i = 1; i <= 6; i++) {
    arc(ctx, 6 - i * .24);
    ctx.strokeStyle = `rgba(157,232,255,${.23 - .035 * i})`;
    ctx.lineWidth = .034;
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = white;
  ctx.fillRect(-.052, -1.55, .104, 3.1);
  ctx.translate(-1.42, 0);
  ctx.rotate(-pi / 2);
  for (const s of [-1, 1]) {
    lettering(ctx, s > 0 ? 'H A R B O R' : 'A T H L E T I C', s * 5.82, 0, 5.6, .61, white);
    ctx.fillStyle = gold;
    ctx.fillRect(s * 5.82 - 2.82, .54, 5.64, .049);
    breaker(ctx, s * 9.44, .03, 1.17);
  }
  ctx.restore();
}

function medallion(ctx: Ink) {
  const disc = (r: number, ink: string) => {
    ctx.beginPath();
    ctx.arc(20, 0, r, 0, 2 * pi);
    ctx.fillStyle = ink;
    ctx.fill();
  };
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(20, 0);
    if (s < 0) ctx.rotate(pi);
    ctx.fillStyle = '#2257b6';
    ctx.fill(new Path2D('M0 -1.18H5.1L4.52 -.63H0ZM0 -.46H4.2L3.66 .08H0Z'));
    ctx.fillStyle = white;
    ctx.fill(new Path2D('M0 -1.34H5.32L5.22 -1.24H0ZM0 .23H3.28L3.14 .36H0Z'));
    ctx.restore();
  }
  disc(2.14, navy);
  disc(2.04, white);
  disc(1.96, '#153970');
  disc(1.51, mint);
  disc(1.46, '#13305e');
  disc(1.32, '#f19a32');
  disc(1.24, gold);
  ctx.strokeStyle = navy;
  ctx.lineWidth = .05;
  ctx.stroke(new Path2D('M18.9 -.57Q20 -.8 20.5 -1.13L20 .05L18.84 .34M20.5 -1.13L21.2 -.39M20 .05L20.4 1.14'));
  breaker(ctx, 20, .03, 3.32);
  for (const d of [-1, 1]) {
    const name = d < 0 ? 'HARBOR' : 'HANDBALL';
    for (let i = 0; i < name.length; i++) {
      ctx.save();
      ctx.translate(20, 0);
      ctx.rotate(-d * (i - (name.length - 1) / 2) * .22);
      lettering(ctx, name[i], 0, d * 1.734, .23, .221, white);
      ctx.restore();
    }
  }
}

function surface(ctx: Ink) {
  ctx.fillStyle = '#0a1830';
  ctx.fillRect(-5, -14, 50, 28);
  ctx.fillStyle = '#dc3755';
  ctx.fillRect(-2.86, -11.78, 45.72, 23.56);
  ctx.fillStyle = navy;
  ctx.fillRect(-2.62, -11.54, 45.24, 23.08);
  for (let x = -2.5; x < 42; x += .52) {
    ctx.fillStyle = '#31456b';
    ctx.fill(new Path2D(`M${x} -11.54h.3l-.31 .4h-.3zM${x} 11.54h.3l.31 -.4h-.3z`));
  }
  const vinyl = ctx.createRadialGradient(18, -3, 4, 20, 0, 25);
  vinyl.addColorStop(0, '#6cbce1');
  vinyl.addColorStop(.72, '#4fa7d9');
  vinyl.addColorStop(1, '#4299d4');
  ctx.fillStyle = vinyl;
  ctx.fillRect(0, -10, 40, 20);
  ctx.fillStyle = white;
  ctx.fillRect(19.966, -10, .068, 20);
  medallion(ctx);
  end(ctx, 0);
  end(ctx, 40);
  ctx.strokeStyle = white;
  ctx.lineWidth = .076;
  ctx.strokeRect(0, -10, 40, 20);
  for (const s of [-1, 1]) {
    ctx.fillStyle = white;
    ctx.fillRect(19.97, 10 * s, .06, .33 * s);
    for (const x of [15.5, 24.5]) ctx.fillRect(x - .034, s * 9.82, .068, .38 * s);
    lettering(ctx, 'S I D E L I N E', 16.1, 10.61 * s, 5.34, .42, mint);
    lettering(ctx, 'H A N D B A L L', 23.9, 10.61 * s, 5.57, .42, white);
    breaker(ctx, 20, 10.67 * s, 1.14);
    for (const x of [6.5, 33.5]) {
      ctx.fillStyle = '#386496';
      ctx.fillRect(x - 4.82, 10.63 * s, 9.64, .037);
      ctx.fillStyle = gold;
      ctx.fillRect(x - 1.52, 10.61 * s, 3.04, .087);
    }
  }
  const rand = randomStream(3615);
  for (let i = 0; i < 430; i++) {
    const z = 18 * rand() - 9, x = 3 + 13 * rand(), angle = 2 * pi * rand();
    ctx.beginPath();
    ctx.arc(i % 2 ? 40 - x : x, z, .058 + .22 * rand(), angle, angle + .23 + rand());
    ctx.strokeStyle = i % 5 ? '#0319381c' : '#fff7c93a';
    ctx.lineWidth = .009 + .016 * rand();
    ctx.stroke();
  }
  for (let z = -8; z <= 8; z += 2) {
    ctx.fillStyle = '#17315a1d';
    ctx.fillRect(0, z, 40, .009);
    ctx.fillStyle = '#ffffff21';
    ctx.fillRect(0, z + .009, 40, .009);
  }
  for (const x of [-.43, 40.43]) {
    ctx.save();
    ctx.translate(x, 0);
    ctx.scale(1.39, 2.57);
    const shade = ctx.createRadialGradient(0, 0, .2, 0, 0, 1);
    shade.addColorStop(0, '#080f2aa8');
    shade.addColorStop(1, '#080f2a00');
    ctx.fillStyle = shade;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
}

export function court(scene: THREE.Scene, low: boolean) {
  const size = low ? 40 : 80, ctx = canvas(50 * size, 28 * size);
  ctx.setTransform(size, 0, 0, size, 5 * size, 14 * size);
  surface(ctx);
  const material = new THREE.MeshPhongMaterial({
    map: print(ctx, low ? 4 : 8), color: 0xe1e6ed, specular: 0x10161d, shininess: 39, toneMapped: false,
  });
  // Broad, soft images of the ceiling light banks on a rolled vinyl surface.
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec2 p = (vMapUv - .5) * vec2(50., -28.);
      vec2 viewRay = (p + vec2(20., 0.) - cameraPosition.xz) / max(cameraPosition.y, 1.);
      vec2 ceiling = p + 10. * viewRay;
      vec2 panel = abs(mod(ceiling, vec2(6.7, 9.4)) - vec2(3.35, 4.7));
      vec2 bank = 1. - smoothstep(vec2(.7, .04), vec2(2.25, 1.25), panel);
      float edge = max(abs(p.x / 22.6), abs(p.y / 11.55));
      float strip = 1. - smoothstep(.03, .67, abs(fract(panel.x * .8 + .5) - .5));
      float glow = 1. - smoothstep(.01, 3.8, length(panel));
      float gloss = (.16 * bank.x * bank.y * (.58 + .42 * strip) + .07 * glow)
        * (1. - smoothstep(14., 23., length(ceiling * vec2(1., 1.33))));
      outgoingLight += vec3(.76, .88, 1.) * gloss * (1. - smoothstep(.78, .98, edge));
      outgoingLight *= 1. - .27 * smoothstep(.57, 1., edge);
      #include <opaque_fragment>
    `);
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(50, 28), material);
  mesh.position.x = 20;
  mesh.rotation.x = -pi / 2;
  mesh.receiveShadow = !low;
  scene.add(mesh);
}
