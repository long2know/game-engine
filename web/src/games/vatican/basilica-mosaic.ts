import * as THREE from 'three';
import { brush, type Studio } from './art';

type Brush = CanvasRenderingContext2D;
const turn = Math.PI * 2;
const gold = '#e5b95a', light = '#ffedb7', ink = '#392522', lapis = '#203653';

function disk(c: Brush, x: number, y: number, radius: number, fill: string) {
  c.fillStyle = fill;
  c.beginPath();
  c.arc(x, y, radius, 0, turn);
  c.fill();
}

function motif(c: Brush, fill: string, path: string) {
  c.fillStyle = fill;
  c.fill(new Path2D(path));
}

function border(c: Brush, size: number, widths: number[], colors: string[]) {
  widths.forEach((gap, i) => {
    c.fillStyle = colors[i];
    c.fillRect(gap, gap, size - 2 * gap, size - 2 * gap);
  });
}

function revolve(c: Brush, count: number, stroke: (i: number) => void) {
  c.save();
  for (let i = 0; i < count; ++i) {
    stroke(i);
    c.rotate(turn / count);
  }
  c.restore();
}

function flower(c: Brush, x: number, y: number, radius: number) {
  c.save();
  c.translate(x, y);
  c.scale(radius / 100, radius / 100);
  disk(c, 0, 0, 73, '#79451d');
  revolve(c, 12, () => {
    motif(c, '#9f631e', 'M0 -16 Q-36 -81 0 -100 Q36 -81 0 -16');
    motif(c, gold, 'M0 -20 Q-30 -81 -1 -97 Q27 -84 0 -20');
    motif(c, light, 'M-1 -33 Q-22 -79 -2 -92 L1 -77Z');
  });
  disk(c, 0, 0, 32, ink);
  disk(c, 0, 0, 28, gold);
  disk(c, -5, -6, 16, light);
  c.restore();
}

function coffer(c: Brush) {
  border(c, 512, [0, 4, 10, 14, 22, 46, 52, 58, 65, 73],
    ['#5e3515', light, gold, '#97611d', '#b48136', light, gold, '#472d17', '#784621', '#c59959']);
  for (let i = 0; i < 4; i++) {
    for (let x = 18; x < 492; x += 22) {
      disk(c, x, 34, 10, '#82441f');
      disk(c, x, 32, 8, gold);
      disk(c, x - 1, 29, 4, light);
    }
    motif(c, '#e3b977', 'M73 73H439L379 133H133Z');
    motif(c, '#80521f', 'M75 75H437L427 85H85Z');
    motif(c, '#f5dc98', 'M110 110H402L396 116H116Z');
    c.translate(512, 0);
    c.rotate(Math.PI / 2);
  }
  border(c, 512, [122, 128, 136], ['#694320', '#f2cb76', '#92632e']);
  disk(c, 256, 256, 114, '#523414');
  disk(c, 256, 256, 108, light);
  disk(c, 256, 256, 103, '#85521c');
  flower(c, 256, 256, 98);
  for (const x of [161, 351]) for (const y of [161, 351]) flower(c, x, y, 23);
}

function pavement(c: Brush, medallion: boolean) {
  const verde = '#394e45', red = '#955044', cream = '#e2cda9', alabaster = '#eedaba';
  const a = medallion ? 1024 : 512;
  border(c, a, [0, 2, 19, 22, 25, 44, 52, 55, 64],
    ['#4b372c', cream, verde, alabaster, red, cream, ink, '#bc925b', alabaster]);
  c.translate(a / 2, a / 2);
  if (medallion) {
    revolve(c, 4, () => {
      motif(c, verde, 'M-435 -435H-131Q-336 -370 -435 -131Z');
      disk(c, -368, -368, 60, cream);
      disk(c, -368, -368, 52, red);
      disk(c, -368, -368, 43, '#bd8b58');
      disk(c, -368, -368, 39, red);
    });
    [423, 418, 406, 361, 355, 338, 331, 290].forEach((r, i) =>
      disk(c, 0, 0, r, [ink, '#c9a16b', verde, alabaster, red, alabaster, verde, red][i]));
    revolve(c, 64, i => {
      motif(c, i % 2 ? cream : '#b78d64', 'M0 -404L18 -384 0 -364 -18 -384Z');
      motif(c, '#ebcf97', 'M-16 -298 L0 -327 15 -298Z');
    });
    revolve(c, 16, () => {
      motif(c, alabaster, 'M-23 -106L0 -297 24 -106Z');
      motif(c, '#bb8c60', 'M0 -297L24 -106 0 -110Z');
      motif(c, verde, 'M24 -106L45 -232 60 -100Z');
    });
    disk(c, 0, 0, 127, cream);
    disk(c, 0, 0, 118, verde);
    disk(c, 0, 0, 105, '#ca9867');
    disk(c, 0, 0, 99, red);
  } else {
    revolve(c, 4, () => {
      motif(c, verde, 'M-191 -191H-25L-191 -25Z');
      motif(c, '#dba97d', 'M-185 -185H-47L-185 -47Z');
      motif(c, alabaster, 'M-174 -174H-73L-174 -73Z');
      motif(c, red, 'M0 0L-176 0 0 -176Z');
      motif(c, '#d2ac84', 'M0 0L-158 0 0 -158Z');
    });
    disk(c, 0, 0, 89, alabaster);
    disk(c, 0, 0, 78, verde);
  }
}

// A four-colour cycle of figures. The same small cartoons fit a tondo, a retable
// and the increasingly narrow wedges of the dome without baking scene lighting.
function icon(c: Brush, i: number, wings: boolean) {
  c.save();
  const cloth = ['#8f3c28', '#254a69', '#486256', '#7f4038'][i];
  const hem = ['#dc9260', '#91b9b7', '#96ab7c', '#dda876'][i];
  c.fillStyle = i % 2 ? '#98612b' : '#38516a';
  c.fillRect(0, 0, 256, 512);
  c.translate(128, 0);
  if (i % 2) c.scale(-1, 1);
  for (let k = 0; k < 50; k++) {
    disk(c, 124 * Math.sin(k * 51.2), k * 9.5, k % 4 ? 1 : 3, '#ebd199');
  }
  for (const s of [-1, 1]) {
    c.save();
    c.scale(s, 1);
    if (wings) {
      motif(c, '#643e28', 'M31 199Q68 76 122 43Q118 199 77 233Z');
      for (let k = 0; k < 10; k++) {
        motif(c, k % 2 ? light : '#d1ad7c', `M42 185Q76 ${85 + k * 14} ${119 - k} ${52 + k * 16}L82 211Z`);
      }
    }
    for (let k = 0; k < 5; k++) disk(c, k * 25, 493 + 26 * Math.cos(i + k), 49, '#a5957f');
    c.restore();
  }
  disk(c, -9, 102, 64, '#483521');
  disk(c, -9, 102, 61, gold);
  disk(c, -9, 102, 55, light);
  disk(c, -9, 102, 51, '#c68838');
  motif(c, '#47291f', 'M-77 463L-53 281Q-96 195 -57 162Q-6 123 52 168L72 300L99 443L58 467L8 456L-8 477Z');
  motif(c, cloth, 'M-71 458L-46 280Q-89 182 -48 159L40 155L64 286L93 438L34 454L-5 444L-14 469Z');
  for (let k = 0; k < 6; k++) {
    motif(c, k % 2 ? hem : '#53352e', `M${-43 + k * 14} 268Q${-19 + k * 12} 317 ${-67 + k * 27} 454L${-40 + k * 24} 435Z`);
  }
  motif(c, '#c09b6c', 'M-52 156Q-27 197 55 251L30 292L-42 225L-72 311L-95 288Z');
  motif(c, light, 'M-56 167L-67 240L-79 264L-75 198ZM-46 178L37 242L24 251Z');
  motif(c, hem, 'M57 165Q12 254 -41 258L-40 282Q26 274 67 208Z');
  motif(c, ink, 'M-42 112Q-57 66 -21 65Q33 54 28 101L19 139L-18 159L-38 145Z');
  motif(c, '#b36b45', 'M-38 91Q-17 68 10 93L4 134L-15 144L-35 126Z');
  motif(c, '#efb579', 'M-36 96Q-15 78 1 94L-6 111L-12 128L-24 131L-33 121Z');
  motif(c, ink, 'M-36 105L-27 101L-22 105ZM-18 105L-12 101L-4 104ZM-21 106L-25 118L-19 117Z');
  motif(c, i % 2 ? '#dbc698' : '#603f32', 'M-37 122L-24 128L-15 125L9 109L2 148L-21 165Z');
  motif(c, '#cf8c54', 'M-82 278L-99 246L-88 214L-83 229L-78 214L-75 262Z');
  motif(c, ink, 'M12 199L67 183L79 254L27 272Z');
  motif(c, '#ae7437', 'M17 202L64 191L74 249L30 264Z');
  motif(c, light, 'M39 205L46 204L54 247L48 249ZM28 220L62 214L63 219L29 225Z');
  motif(c, '#d49961', 'M75 260L44 245L52 237L83 243L87 259Z');
  c.restore();
}

function heaven(c: Brush) {
  for (let i = 0; i < 4; i++) {
    c.save();
    c.translate(i * 256, 0);
    c.fillStyle = lapis;
    c.fillRect(0, 0, 256, 1536);
    for (let k = 0; k < 12; k++) {
      c.save();
      c.translate(128 + 61 * Math.sin(k * 2.7), 18 + k * 21);
      c.scale(1.95 - k * .065, .7);
      flower(c, 0, 0, 8);
      c.restore();
    }
    for (const [y, h] of [[280, 388], [695, 435], [1157, 378]]) {
      c.save();
      c.translate(0, y);
      c.scale(1, h / 512);
      c.beginPath();
      c.roundRect(8, 10, 240, 500, [110, 110, 20, 20]);
      c.lineWidth = 14;
      c.strokeStyle = gold;
      c.stroke();
      c.clip();
      icon(c, (i + Math.round(y / 360)) % 4, y < 900);
      c.restore();
    }
    c.restore();
  }
}

function dove(c: Brush) {
  c.translate(256, 256);
  disk(c, 0, 0, 365, '#ab530e');
  disk(c, 0, 0, 247, gold);
  disk(c, 0, 0, 227, '#c7780e');
  revolve(c, 72, i => motif(c, i % 3 ? '#ffc43e' : '#ffe78c', 'M0 0L-6 -222L10 -222Z'));
  disk(c, 0, 0, 111, '#ffe282');
  for (const s of [-1, 1]) {
    c.save();
    c.scale(s, 1);
    for (let i = 0; i < 7; i++) {
      motif(c, i % 2 ? '#eee6cb' : '#ffffee', `M0 -23 Q67 ${-56 + i * 13} ${161 - i * 9} ${-125 + i * 24}Q104 ${-22 + i * 9} 20 40Z`);
    }
    c.restore();
  }
  motif(c, '#ffffee', 'M-27 -42Q-13 -74 12 -46Q41 -23 22 39L53 115Q0 139 -54 115L-19 42Z');
  disk(c, -10, -35, 4, ink);
  motif(c, '#a65d13', 'M-2 -28L14 -21L1 -16Z');
}

function keys(c: Brush) {
  c.fillStyle = '#682f26';
  c.fillRect(0, 0, 256, 384);
  c.translate(128, 213);
  for (const sign of [-1, 1]) {
    c.save();
    c.scale(sign, 1);
    motif(c, gold, 'M46 137Q146 85 103 -37Q132 89 33 146Z');
    for (let i = 0; i < 8; i++) {
      c.save();
      c.rotate(.155 * i);
      motif(c, gold, 'M98 -10Q87 -40 102 -51L107 -19Z');
      c.restore();
    }
    c.rotate(.678);
    c.fillStyle = sign > 0 ? gold : light;
    c.fillRect(-6, -102, 12, 209);
    c.fillRect(-36, -97, 35, 12);
    c.fillRect(-36, -78, 32, 10);
    c.fillRect(-36, -95, 10, 25);
    disk(c, 0, 108, 23, sign > 0 ? gold : light);
    disk(c, 0, 108, 13, ink);
    c.restore();
  }
  motif(c, light, 'M-52 -68Q-57 -129 0 -161Q57 -129 52 -68Q0 -53 -52 -68');
  for (let i = 0; i < 3; i++) {
    const y = -107 + i * 21, x = 44 + 5 * i;
    motif(c, '#b07219', `M${-x} ${y}Q0 ${y + 17} ${x} ${y}v10Q0 ${y + 27} ${-x} ${y + 10}Z`);
    for (let j = -2; j <= 2; j++) disk(c, j * 17, y + 13 - j * j, 4, light);
  }
  c.fillStyle = gold;
  c.fillRect(-4, -191, 8, 41);
  c.fillRect(-14, -181, 28, 7);
  flower(c, 0, 1, 21);
}

function windowPanes(c: Brush) {
  const sky = c.createLinearGradient(0, 0, 85, 512);
  sky.addColorStop(0, '#c1dce5');
  sky.addColorStop(.45, '#fffce5');
  sky.addColorStop(1, '#ffd799');
  c.fillStyle = sky;
  c.fillRect(0, 0, 256, 512);
  c.strokeStyle = '#7c735e';
  c.lineWidth = 2;
  for (let x = -512; x < 768; x += 32) {
    c.beginPath();
    c.moveTo(x - 320, 512);
    c.lineTo(x, 0);
    c.lineTo(x + 320, 512);
    c.stroke();
  }
  c.fillStyle = '#473f34';
  for (let y = 0; y < 512; y += 68) c.fillRect(0, y, 256, 4);
  for (let x = 0; x < 256; x += 64) c.fillRect(x - 2, 0, 4, 512);
}

function band(verse: string) {
  return (c: Brush) => {
    const foil = c.createLinearGradient(0, 0, 0, 128);
    foil.addColorStop(0, '#a66726');
    foil.addColorStop(.33, '#f3cf77');
    foil.addColorStop(1, '#c28a30');
    c.fillStyle = foil;
    c.fillRect(0, 0, 4096, 128);
    c.fillStyle = lapis;
    c.font = 'bold 99px Georgia, serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.scale(4040 / c.measureText(verse).width, 1);
    c.fillText(verse, c.measureText(verse).width / 2 + 14, 70);
  };
}

export function tesserae(s: Studio) {
  const grain = document.createElement('canvas');
  grain.width = grain.height = 192;
  const g = brush(grain);
  let seed = 27;
  function random() {
    seed = Math.imul(48271, seed) >>> 0;
    return seed / 4294967296;
  }
  for (let i = 0; i < 2500; i++) {
    g.fillStyle = random() < .5 ? '#180c032b' : '#fff7d237';
    g.fillRect(random() * 192, random() * 192, 1 + random() * 7, random() * 4);
  }
  function enamel(name: string, w: number, h: number, paint: (c: Brush) => void, glow = .08, floor = false) {
    const tile = document.createElement('canvas');
    tile.width = s.high ? w : w / 2;
    tile.height = s.high ? h : h / 2;
    const c = brush(tile);
    c.scale(tile.width / w, tile.height / h);
    c.save();
    paint(c);
    c.restore();
    if (floor) {
      for (let i = 0; i < w * .4; i++) {
        c.strokeStyle = i % 3 ? '#47231618' : '#fff9d241';
        c.lineWidth = random() * 3;
        const x = random() * w, y = random() * h;
        c.beginPath();
        c.moveTo(x, y);
        for (let j = 1; j < 13; j++) c.lineTo(x + j * 8, y + j * 6 + random() * 13 + 9 * Math.sin(j));
        c.stroke();
      }
    }
    if (floor) c.globalAlpha = .38;
    c.fillStyle = c.createPattern(grain, 'repeat')!;
    c.fillRect(0, 0, w, h);
    const map = new THREE.CanvasTexture(tile);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = s.high ? 8 : 2;
    const material = new THREE.MeshStandardMaterial({ name, map, emissive: 0xffefcb, emissiveMap: map,
      emissiveIntensity: glow, roughness: floor ? .35 : .68 });
    if (floor) material.userData.finish = 'marble';
    return material;
  }
  const glass = enamel('Leaded amber glass', 256, 512, windowPanes, 2.15);
  glass.userData.noShadow = true;
  glass.side = THREE.DoubleSide;
  return {
    glass, glory: enamel('Glory window', 512, 512, dove, 1.1),
    insignia: enamel('Keys and tiara', 256, 384, keys),
    portraits: enamel('Four evangelists', 1024, 512, c => {
      for (let i = 0; i < 4; i++) {
        icon(c, i, false);
        c.translate(256, 0);
      }
    }),
    vault: enamel('Gilded rosettes', 512, 512, coffer),
    heaven: enamel('Celestial mosaic', 1024, 1536, heaven, .17),
    sectile: enamel('Siena, porphyry and verde antico', 512, 512, c => pavement(c, false), .015, true),
    compass: enamel('Rotae', 1024, 1024, c => pavement(c, true), .015, true),
    frieze: enamel('Apostolic charge', 4096, 128,
      band('EGO ROGAVI PRO TE • VT NON DEFICIAT FIDES TVA • ET TV ALIQVANDO CONVERSVS CONFIRMA FRATRES TVOS •')),
    petrus: enamel('In the drum', 4096, 128,
      band('TV ES PETRVS ET SVPER HANC PETRAM AEDIFICABO ECCLESIAM MEAM ET TIBI DABO CLAVES REGNI CAELORVM •')),
    museums: enamel('Museum portal', 1024, 128, c => {
      c.fillStyle = lapis;
      c.fillRect(0, 0, 1024, 128);
      c.fillStyle = light;
      c.textAlign = 'center';
      c.font = 'bold 93px Georgia, serif';
      c.fillText('MVSEI  VATICANI', 512, 95, 990);
    }),
    stone: s.finish('stone'), cream: s.finish('plaster', '#f2dfbf'), marble: s.finish('marble', '#ecdfc9'),
    jasper: s.finish('granite', '#ac6854'), verde: s.finish('marble', '#45524b'),
    ochre: s.finish('marble', '#dbad74'), shade: s.finish('stone', '#77523d'), gold: s.finish('gold'),
    bronze: s.finish('bronze', '#4c3624'),
    lead: s.finish('roof', '#647778'), seam: s.finish('roof', '#a9afa1'), roof: s.finish('roof'),
    velvet: s.finish('cloth'), ebony: s.finish('wood'),
  };
}
