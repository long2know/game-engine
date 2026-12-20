import * as THREE from 'three';
import type { Vec2 } from '../../../scene';
import { brush } from '../art';
import { line, oval, seed, wash, type Brush, type Rect } from '../museums-paint';
import type { CommonSurfaces } from '../surfaces';
import { beginMask } from './block-paint';
import { drop } from './trevi-plan';

export const atlas: Vec2 = [2048, 2048];
export const white: Rect = [1640, 1232, 80, 80], slats: Rect = [1840, 0, 208, 640];
export const address: Rect = [992, 976, 640, 256], fanlight: Rect = [1632, 976, 416, 232];
export const pane = (n: number): Rect => [992 + n * 176, 640, 176, 336];
export const shop = (n: number): Rect => [n * 256, 1344, 256, 512];
export const sign = (n: number): Rect => n < 8 ? [n % 4 * 512, 1856 + Math.floor(n / 4) * 96, 512, 96]
  : [992 + (n - 8) * 320, 1236, 320, 96];

function ink(g: Brush) {
  return (color: string, x: number, y: number, w: number, h: number) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  };
}

function joinery(g: Brush) {
  const rect = ink(g);
  g.save();
  g.translate(slats[0], slats[1]);
  rect('#9c9386', 0, 0, 208, 640);
  rect('#eee8df', 6, 4, 196, 630);
  for (const y of [24, 332]) {
    rect('#766e63', 19, y - 2, 170, 288);
    for (let i = 0; i < 15; i++)
      wash(g, 22, y + i * 19, 164, 19, ['#4f4c46', '#aeaaa6', '#dad8d1', '#fffcf1', '#8f8884']);
    for (const x of [22, 178]) rect('#20191955', x, y, 8, 284);
  }
  for (const y of [28, 305, 590]) {
    rect('#635f56', 3, y, 21, 8);
    oval(g, 15, y + 4, 2, 2, '#eee6ce');
  }
  g.restore();
  for (let i = 0; i < 6; i++) {
    g.save();
    const [u, v] = pane(i);
    g.translate(u, v);
    rect('#281e19', 0, 0, 176, 336);
    rect(i % 3 ? '#c4b8a3' : '#766650', 7, 9, 162, 320);
    for (const x of [15, 92]) {
      const reflection = ['#4a565c', '#778c9e', '#272829', '#556570', '#a2acac', '#454b51'][i];
      wash(g, x, 16, 69, 305, [reflection, '#414043', '#211f1d']);
      if (i === 1 || i === 4 || i === 5 && x === 15) {
        for (let k = 0; k < 10; k++) {
          const u = x + (x === 15 ? k * 4 : 65 - k * 4);
          rect(k % 3 ? '#ded3ba62' : '#fff8e5a3', u, 17, 4, 299 - k % 3 * 3);
        }
      }
      beginMask(g, .47);
      g.fillRect(x, 16, 69, 305);
      g.restore();
      for (const y of [110, 218]) {
        rect('#16131594', x, y, 69, 8);
        rect(i % 3 ? '#bfb9aa' : '#655344', x, y, 69, 4);
      }
      rect('#10181e6b', x, 16, 4, 305);
      rect('#d1e2e62a', x + 5, 16, 2, 305);
    }
    wash(g, 5, 6, 166, 59, ['#120c0abe', '#1b141000']);
    g.restore();
  }
  g.save();
  g.translate(fanlight[0], fanlight[1]);
  rect('#211d1e', 0, 0, 416, 232);
  for (const radius of [61, 186, 202]) {
    g.beginPath();
    g.arc(208, 226, radius, Math.PI, Math.PI * 2);
    g.strokeStyle = '#9c8a6d';
    g.lineWidth = 5;
    g.stroke();
  }
  for (let j = 1; j < 12; j++) {
    const a = j * Math.PI / 12;
    line(g, [[208, 226], [208 + Math.cos(a) * 185, 226 - Math.sin(a) * 185]], '#867057', 4);
  }
  g.restore();
}

function stock(g: Brush, i: number, art: CommonSurfaces) {
  const rect = ink(g);
  if (i === 6) {
    // Framed prints reuse the three licensed street elevations. Keep
    // the mats and cast shadows in the window, not on the glass.
    for (const [j, [x, y, w, h]] of [[26, 132, 129, 149], [181, 106, 128, 117], [204, 253, 91, 127],
      [42, 307, 94, 109], [142, 341, 56, 76]].entries()) {
      rect('#1e140dd1', x + 5, y + 6, w, h);
      rect(j % 2 ? '#875833' : '#c49d62', x, y, w, h);
      rect('#382318', x + 3, y + 3, w - 6, h - 6);
      rect('#eadcbe', x + 6, y + 6, w - 12, h - 12);
      g.drawImage(art.street.image, 512 * (j % 3) + 41, 47, 406, 362, x + 13, y + 13, w - 26, h - 28);
    }
  } else if (i === 7) {
    for (const [j, [x, y, w, h]] of [[36, 191, 83, 53], [138, 178, 67, 68], [225, 202, 75, 43],
      [41, 301, 112, 87], [192, 314, 104, 74]].entries()) {
      const leather = ['#944a2d', '#292423', '#bd813b', '#863432', '#916139'][j];
      g.lineWidth = 7;
      g.strokeStyle = leather;
      g.beginPath();
      g.ellipse(x + w * .5, y, w * .31, h * .59, 0, Math.PI, 2 * Math.PI);
      g.stroke();
      oval(g, x + w * .5, y + h, w * .65, 5, '#241812a6');
      wash(g, x, y, w, h, [leather, '#341814', leather, '#281c17']);
      rect(leather, x + 2, y + 3, w - 4, h * .38);
      rect('#e6b565', x + w / 2 - 6, y + h * .37, 12, 6);
    }
    for (const y of [246, 392]) wash(g, 18, y, 305, 12, ['#dbc99d', '#65472e', '#1b1817']);
  } else if (i === 3) {
    // A necklace on velvet, above low trays rather than another row of bottles.
    for (const [x, y, scale] of [[84, 159, 1.18], [252, 196, .91]]) {
      g.save();
      g.translate(x, y); g.scale(scale, scale);
      rect('#17171d', -39, 132, 78, 10);
      oval(g, 0, 58, 43, 83, '#28252b');
      oval(g, -4, -19, 28, 6, '#493a37');
      for (let j = -18; j <= 18; j++)
        oval(g, 1.94 * j, 84 - .227 * j * j, 2.5, 3, j % 2 ? '#e7be68' : '#fff1b4');
      oval(g, 0, 91, 6, 9, '#b75c42');
      g.restore();
    }
  } else if (i === 1) {
    wash(g, 34, 286, 267, 135, ['#725843', '#211d1e', '#111316']);
    wash(g, 38, 173, 204, 104, ['#c1c4b6', '#72685a', '#303535', '#796a55']);
    rect('#31201c', 44, 212, 190, 49);
    for (const x of [83, 126, 167, 204]) {
      rect('#a6967a', x, 215, 7, 28);
      oval(g, x + 3, 259, 17, 4, '#ece0be');
      rect('#efe1ba', x - 7, 244, 19, 14);
    }
    rect('#ecc18b', 39, 281, 248, 5);
    rect('#35281e', 252, 132, 48, 151);
    oval(g, 277, 134, 27, 21, '#967354');
  }
}

function botteghe(g: Brush, art: CommonSurfaces) {
  const random = seed(1732), rect = ink(g);
  for (let i = 0; i < 8; i++) {
    g.save();
    g.translate(shop(i)[0], shop(i)[1]);
    g.scale(shop(i)[2] / 340, 1);
    rect('#211c1a', 0, 0, 340, 512);
    if (i === 5) {
      for (const x of [12, 172]) {
        rect('#61402c', x, 7, 156, 498);
        for (const y of [20, 255]) {
          for (const [j, color] of ['#2b1912', '#936448', '#412518', '#73452c', '#382415', '#65412e'].entries())
            rect(color, x + 9 + j * 4, y + j * 4, 138 - j * 8, 223 - j * 8);
        }
        for (let k = 0; k < 64; k++) rect('#36211724', x + 149 * random(), 8, 3, 496 * random());
        oval(g, x === 12 ? 148 : 192, 245, 10, 10, '#bd975a');
        oval(g, x === 12 ? 145 : 189, 241, 4, 4, '#ffe2a2');
      }
    } else {
      const lining = ['#637577', '#845231', '#513f33', '#622b23', '#395047', '', '#6e6755', '#a08054'][i];
      wash(g, 14, 15, 312, 475, ['#121215', '#39312a', lining, '#1e1e20']);
      for (const x of [38, 168, 299]) {
        const glow = g.createRadialGradient(x, 90, 4, x, 93, 67);
        glow.addColorStop(0, '#ffcd75ac');
        glow.addColorStop(1, '#fc995000');
        g.fillStyle = glow;
        g.fillRect(14, 18, 312, 164);
        oval(g, x, 88, 9, 3, '#fff2c5');
      }
      stock(g, i, art);
      const shelves = [[301, 361, 414], [], [158, 213, 263, 317, 369, 421],
        [365, 414], [173, 232, 303, 363, 415], [], [], []][i];
      for (const y of shelves) {
        for (let x = 23; x < 308; x += 14 + 15 * random()) {
          const color = ['#c35738', '#ecc96f', '#d2d5c9', '#9aab98', '#d59f6e', '#434653'][Math.floor(random() * 6)];
          const h = 11 + random() * 31;
          if (i === 2 || i === 4) {
            rect('#15151690', x, y - h, 16, h);
            rect(color, x + 1, y - h + 2, 12, h - 4);
            rect('#fff2c497', x + 2, y - h + 4, 8, 3);
          } else if (i === 3) {
            oval(g, x, y - 8, 10, 8, '#231c21');
            oval(g, x, y - 12, 5, 6, '#dba459');
            oval(g, x, y - 12, 3, 4, '#251c20');
            oval(g, x - 3, y - 16, 1.8, 1.3, '#fff8e3');
          } else {
            oval(g, x, y - h * .45, 3 + random() * 6, h * .45, color);
            rect('#fff0bf7c', x - 3, y - h * .74, 2, h * .53);
            rect('#9a876c', x - 7, y - 3, 15, 3);
          }
        }
        rect('#30221b', 16, y, 308, 9);
        rect('#c39e61', 16, y, 308, 2);
      }
      wash(g, 14, 15, 312, 470, ['#93b0c324', '#8ba5b11a', '#4339392d', '#1b1d1e94']);
      beginMask(g, .47);
      g.fillRect(14, 15, 312, 416);
      g.restore();
      for (const x of i === 1 || i === 7 ? [111, 220] : [165]) {
        rect('#241f1e', x, 12, 11, 480);
        rect('#a68858', x, 12, 2, 480);
        rect('#e4bf76', x - 8, 258, 4, 64);
      }
      for (const y of [62, 430, 481]) {
        rect('#221d19', 13, y, 316, 12);
        rect('#9e7d56', 13, y, 316, 2);
      }
      rect('#473727', 15, 444, 310, 36);
    }
    g.restore();
  }
  g.fillStyle = '#fff';
  g.fillRect(...white);
  g.save();
  g.translate(address[0], address[1]);
  rect('#9a856d', 0, 0, 640, 256);
  rect('#ebe1c9', 6, 6, 628, 244);
  rect('#b5a58d', 18, 18, 604, 220);
  rect('#e8e1cf', 21, 21, 598, 214);
  g.fillStyle = '#665344';
  g.font = '64px Georgia, serif';
  g.fillText('P I A Z Z A', 320, 80);
  g.font = 'bold 81px Georgia, serif';
  g.fillText('DI TREVI', 320, 167);
  g.restore();
  const names = ['SEGATORI', 'RELIGIOUS', 'ARTICLES', 'GELATERIA', 'C A F F È', 'CARTOLERIA', 'OREFICERIA', 'SOUVENIR',
    'S T A M P E', 'PELLETTERIA'];
  for (const [i, name] of names.entries()) {
    const [x, y, w] = sign(i);
    if (i > 2) {
      rect(['#753928', '#30473d', '#39414c', '#734825'][i % 4], x, y, w, 96);
      rect('#d9ae728f', x + 4, y + 5, w - 8, 2);
      rect('#eacb86a1', x + 4, y + 88, w - 8, 2);
    }
    g.font = i === 0 ? '900 84px sans-serif' : i === 6 || i === 8 ? '61px Georgia, serif' :
      i === 3 || i === 7 ? 'italic bold 68px Georgia, serif' : 'bold 67px Georgia, serif';
    g.fillStyle = '#2117129e';
    g.fillText(name, x + w / 2 - 2, y + 54, w - 22);
    g.fillStyle = i > 2 ? '#eed7a2' : '#523829';
    g.fillText(name, x + w / 2, y + 48, w - 22);
  }
}

// Reflect the registered Palazzo Poli plate in the fixed glazing, not in
// the wooden rails. Both sides of the square share the same local axes.
export function shopGlass(material: THREE.MeshStandardMaterial, palace: THREE.Texture) {
  material.onBeforeCompile = shader => {
    shader.uniforms.palazzoPoli = { value: palace };
    const varyings = 'varying vec3 vPane, vReturn;\n';
    shader.vertexShader = varyings + shader.vertexShader.replace('#include <begin_vertex>', /* glsl */`
      #include <begin_vertex>
      vec3 localEye = (cameraPosition - modelMatrix[3].xyz) * mat3(modelMatrix);
      vPane = position + vec3(.0, ${drop}, .0);
      vReturn = reflect(position - localEye, normal);
    `);
    shader.fragmentShader = varyings + 'uniform sampler2D palazzoPoli;\n' + shader.fragmentShader
      .replace('#include <roughnessmap_fragment>', /* glsl */`
        #include <roughnessmap_fragment>
        float glass = 1. - smoothstep(.53, .82, sampledDiffuseColor.a);
        roughnessFactor = mix(roughnessFactor, .154, glass);
      `).replace('#include <normal_fragment_maps>', /* glsl */`
        #include <normal_fragment_maps>
        normal = normalize(mix(normal, nonPerturbedNormal, .96 * glass));
      `).replace('#include <opaque_fragment>', /* glsl */`
        if (glass > .0) {
          vec3 reflected = normalize(vReturn);
          vec2 hit = vPane.xy + reflected.xy * vPane.z / max(.05, -reflected.z);
          vec2 px = vec2(622. + hit.x * (437. / 24.2), 540. - (hit.y - 5.42) / .042);
          vec3 image = textureLod(palazzoPoli, vec2(px.x, 777. - px.y) / vec2(1280., 777.), 2.).rgb;
          float span = smoothstep(.07, .27, -reflected.z) * (1. - smoothstep(20., 24., abs(hit.x)));
          float roof = mix(18.7, 21.9, 1. - smoothstep(9., 12., abs(hit.x)));
          span *= smoothstep(-.9, .54, hit.y) * (1. - smoothstep(roof, roof + .4, hit.y));
          vec3 sky = mix(vec3(.093, .081, .074), vec3(.48, .63, .86), smoothstep(.04, .67, reflected.y));
          vec3 opposite = mix(sky, image * vec3(.78, .91, 1.15), span);
          if (outbreak) opposite *= vec3(.055, .078, .131);
          if (dusk) opposite *= vec3(.313, .367, .573);
          float grazing = 1. - saturate(dot(geometryViewDir, normal));
          if (!outbreak && vMapUv.y < .35)
            outgoingLight += glass * diffuseColor.rgb * (dusk ? vec3(2.13, 1.17, .43) : vec3(.83, .59, .34));
          outgoingLight = mix(outgoingLight, opposite, glass * (.103 + .57 * pow4(grazing)));
        }
        #include <opaque_fragment>
      `);
  };
}

// Project the weathering in metres, in the same frame as each run of masonry.
// The accumulated shade under ledges is finer than the district shadow atlas.
export function housePaint(high: boolean, art: CommonSurfaces) {
  const canvas = document.createElement('canvas'), scale = high ? 1 : .75;
  canvas.width = atlas[0] * scale;
  canvas.height = atlas[1] * scale;
  const g = brush(canvas), random = seed(1762), rect = ink(g);
  g.scale(scale, scale);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  joinery(g);
  botteghe(g, art);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = high ? 8 : 4;
  const begin = ([x, y, w, h]: Rect, width: number, roof: number) => {
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.translate(x + 2, y + h - 2);
    g.scale((w - 4) / width, -(h - 4) / (roof + .16));
    g.translate(0, .16);
  };
  const plaster = (x: number, w: number, roof: number, color: string, base: number) => {
    rect(color, x - .12, -.3, w + .24, roof + .6);
    for (let j = 0; j < w * 29; j++) {
      const u = x + random() * w, v = random() * roof;
      oval(g, u, v, .14 + random() * 1.6, .04 + random() * .43, j % 2 ? '#ffd9a20b' : '#8545260b', random());
    }
    rect('#8f7866', x - .12, -.32, w + .24, base + .32);
    const rows = Math.ceil(base / .47), rise = base / rows;
    for (let j = 0; j < rows; j++) {
      const v = j * rise;
      rect('#eee3d0', x - .12, v + .013, w + .24, rise - .03);
      for (let u = x + .52 + j % 2 * .79; u < x + w; u += 1.58)
        rect('#63544054', u, v + .014, .023, rise - .029);
      rect('#6a584540', x, v + .03, w, .023);
    }
    wash(g, x, 0, w, .91, ['#281f1aec', '#653d2764', '#703d2000']);
    for (let j = 0; j < w * 10; j++) rect('#3e281821', x + random() * w, 0, .02 + random() * .12, random() * .51);
  };
  const shade = (x: number, y: number, w: number, h: number, fall: number) => {
    rect('#2c190f52', x - w / 2 - .067, y - .048, w + .095, h + .06);
    wash(g, x - w / 2 - .05, y, w + .086, -fall, ['#30190b84', '#67351d35', '#522b1700']);
    for (let j = 0; j < 6; j++)
      rect('#47241013', x + (j % 2 ? 1 : -1) * (w / 2 - random() * .21), y, .025 + random() * .056, -fall * random() * 3);
  };
  const end = (width: number, roof: number) => {
    g.globalCompositeOperation = 'overlay';
    g.globalAlpha = .5;
    g.drawImage(art.plaster.image, -.2, -.3, width + .4, roof + .6);
    g.globalAlpha = .19;
    g.drawImage(art.crystal.image, 0, 0, width, roof);
    g.restore();
  };
  return { map, begin, plaster, shade, end };
}
