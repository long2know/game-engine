import * as THREE from 'three';
import type { Vec2 } from '../../../../scene';
import { brush } from '../../art';
import { line, oval, seed, wash, type Brush, type Rect } from '../../museums-paint';
import { grain, paint } from './station-paint';

export const size: Vec2 = [1024, 1024];
export const tile = {
  paving: [0, 0, 512, 512], concrete: [512, 0, 512, 256], roof: [512, 256, 512, 256],
  road: [0, 512, 256, 512], seat: [256, 512, 96, 256], slats: [352, 512, 32, 256], paint: [384, 512, 128, 128],
  glass: [384, 640, 128, 128], rome: [512, 512, 512, 128], airport: [512, 640, 512, 128],
  hazard: [256, 768, 256, 128], freight: [512, 768, 512, 128],
  grille: [256, 896, 128, 128], exit: [384, 896, 320, 128], reader: [704, 896, 64, 128],
  fascia: [768, 896, 256, 48], post: [768, 944, 128, 80], station: [896, 944, 128, 80],
} satisfies Record<string, Rect>;

function paving(c: Brush) {
  const random = seed(743);
  c.fillStyle = '#6b6560';
  c.fillRect(...tile.paving);
  for (let y = 0; y < 512; y += 64) for (let x = 0; x < 512; x += 64) {
    c.fillStyle = x ? '#c9c4b9' : '#eee9da';
    c.fillRect(x + 1, y + 1, 63, 63);
    c.fillStyle = `rgba(65,48,37,${random() * .13})`;
    c.fillRect(x + 1, y + 1, 63, 63);
    c.fillStyle = '#fffdea7a';
    c.fillRect(x + 1, y + 1, 63, 1.1);
  }
  for (let y = 0; y < 512; y += 32) {
    c.fillStyle = random() > .75 ? '#e6af35' : '#f1bf3a';
    c.fillRect(61, y + 1, 36, 31);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const x = 65 + i * 9, v = y + 4 + j * 8;
      oval(c, x, v + 1, 2.6, 2.5, '#996024');
      oval(c, x, v, 2.4, 2.3, '#ffda62');
    }
  }
  c.fillStyle = '#fffcde';
  c.fillRect(9, 0, 10, 512);
  for (let i = 0; i < 94; i++) {
    const x = 109 + random() * 380, y = 14 + random() * 484;
    oval(c, x, y, 1 + 9 * random() ** 2, 1 + 4 * random(), i % 3 ? '#64493624' : '#fbf6de45', random() * 3);
  }
  for (let i = 0; i < 2; i++) {
    const x = 149 + i * 205, y = 128 + i * 192;
    line(c, [[x, y], [x + 13, y - 15], [x + 10, y - 31], [x + 17, y - 37], [x + 19, y - 64]], '#4a403b77', 1.6);
  }
  const shade = c.createLinearGradient(395, 0, 512, 0);
  shade.addColorStop(0, '#28221f00');
  shade.addColorStop(1, '#28221f80');
  c.fillStyle = shade;
  c.fillRect(395, 0, 117, 512);
  grain(c, 512, 512, 47);
}

function enamel(c: Brush) {
  const random = seed(5722);
  wash(c, ...tile.fascia, ['#746d5f', '#fffef5', '#e9e7d9', '#d4d0c4', '#918575']);
  // Water tracks down from fasteners and lifts the paint along the return.
  for (const x of [775, 856, 936, 1017]) {
    c.fillStyle = '#51423483';
    c.fillRect(x, 896, 1.6, 48);
    for (const side of [-1, 1]) {
      const u = x + 4 * side;
      c.fillStyle = '#9e53264f';
      c.fillRect(u - 1, 903, 2, 8 + random() * 27);
      oval(c, u, 904, 1.6, 2.8, '#684b34');
    }
  }
  for (let i = 0; i < 85; i++) {
    const x = 775 + random() * 242, y = 940 - 23 * random() ** 4;
    oval(c, x, y, .6 + 4 * random(), 1 + 2 * random(), i % 3 ? '#83533182' : '#fffff08a');
    c.fillStyle = '#8656322e';
    c.fillRect(x, 897, 1 + 2 * random(), random() ** 2 * 43);
  }
  wash(c, ...tile.post, ['#84796a', '#f5f4eb', '#fffefb', '#e4e2d9', '#827568']);
  for (let i = 0; i < 64; i++) {
    c.fillStyle = i % 3 ? '#60554330' : '#fffdec61';
    c.fillRect(770 + 119 * random(), 1024, 1 + random() * 6, -3 - 74 * random() ** 4);
  }
  for (let i = 0; i < 38; i++) {
    const x = 781 + 102 * random(), y = 954 + 64 * random();
    oval(c, x, y, 2 + 9 * random(), .4 + 1.2 * random(), i % 4 ? '#51402e67' : '#fffbe3ac');
  }
}

function seating(c: Brush) {
  const random = seed(937);
  wash(c, ...tile.seat, ['#7f858a', '#ffffff', '#ecebe7', '#9a9994', '#ffffff', '#b3b8bc']);
  for (let y = 526; y < 754; y += 8) for (let x = 264; x < 348; x += 8) {
    oval(c, x, y + 1, 2, 2, '#eff7ff');
    oval(c, x, y, 2, 2, '#242d32');
  }
  for (let i = 0; i < 47; i++) {
    const x = 264 + random() * 80, y = random() < .5 ? 516 : 763;
    oval(c, x, y + 5 * random() - 2, 1 + 5 * random(), 1.6, '#644b3a8a');
  }
  for (let y = 512; y < 768; y += 32) {
    wash(c, 352, y, 32, 32, ['#fffbeb', '#e6decf', '#cbc0b0', '#574636']);
    for (let i = 0; i < 9; i++) {
      c.fillStyle = i % 3 ? '#55301444' : '#fff0d36a';
      c.fillRect(352 + 13 * random(), y + random() * 30, 3 + 15 * random(), 1.3);
    }
    for (const x of [357, 379]) oval(c, x, y + 14, .9, 2.3, '#453a32');
  }
}

function panels(c: Brush) {
  const random = seed(845);
  wash(c, ...tile.concrete, ['#796f66', '#bbb8ad', '#d1cec5', '#bcb6aa', '#948c7e']);
  for (let x = 512; x < 1024; x += 128) {
    c.fillStyle = '#39332a75';
    c.fillRect(x, 0, 1.8, 256);
    c.fillStyle = '#fff8e791';
    c.fillRect(x + 2, 0, 1.2, 256);
    for (const y of [32, 124, 218]) for (const u of [x + 16, x + 112]) {
      oval(c, u, y + 1.2, 2.8, 2.8, '#e5dcd1');
      oval(c, u, y, 2.6, 2.6, '#656057');
    }
  }
  for (let i = 0; i < 286; i++) {
    c.fillStyle = i % 4 ? '#3a312912' : '#9b54221c';
    c.fillRect(512 + 503 * random(), 0, 1 + 8 * random() ** 2, 233 * random() ** 2);
  }
  wash(c, ...tile.roof, ['#77858b', '#d9dedb', '#e6e5db', '#b4bebb', '#768284']);
  for (let x = 512; x < 1024; x += 16) {
    c.fillStyle = '#34444979';
    c.fillRect(x, 256, 3, 256);
    c.fillStyle = '#f6fffe92';
    c.fillRect(x + 3, 256, 2, 256);
    for (const y of [270, 384, 498]) oval(c, x + 9, y, 1.5, 1.5, '#4e5658');
  }
  seating(c);
  wash(c, ...tile.glass, ['#2e4453', '#94b0be', '#cbdbe0', '#4d6671', '#192738']);
  wash(c, ...tile.grille, ['#3d464e', '#101821', '#222a30']);
  for (let i = 0; i < 9; i++) {
    c.fillStyle = i === 1 ? '#c2c6c6' : '#5e686e';
    c.fillRect(257, 902 + i * 14, 126, 4);
    c.fillStyle = '#091116';
    c.fillRect(257, 906 + i * 14, 126, 5);
  }
  c.fillStyle = '#103864';
  c.fillRect(...tile.exit);
  c.fillStyle = '#ffffff';
  c.font = 'bold 61px Arial';
  c.fillText('Uscita', 557, 964);
  line(c, [[421, 990], [421, 934]], '#fffefa', 8);
  line(c, [[399, 956], [421, 934], [443, 956]], '#fffefa', 8);
  wash(c, ...tile.reader, ['#ffb24f', '#ff7818', '#ea5d13', '#af4418']);
  c.fillStyle = '#262a2b';
  c.fillRect(710, 911, 52, 47);
  c.fillRect(713, 982, 46, 13);
  c.fillStyle = '#9bd2b3';
  c.fillRect(715, 916, 42, 23);
  oval(c, 751, 948, 4, 4, '#69e692');
  line(c, [[726, 966], [736, 975], [746, 966]], '#fff8db', 4);
  enamel(c);
  wash(c, ...tile.station, ['#bcbeb9', '#f8f5e9', '#a7b4b9', '#888983']);
  for (let j = 0; j < 16; j++) {
    c.fillStyle = j % 2 ? '#616971' : '#c6c7be';
    c.fillRect(896, 944 + j * 5, 128, 2);
  }
}

function motorway(c: Brush) {
  c.fillStyle = '#4a4a4b';
  c.fillRect(...tile.road);
  for (const side of [-1, 1]) {
    for (const y of [40, 83, 150, 193]) {
      c.fillStyle = '#1b1e2127';
      c.fillRect(0, 760 + y * side, 256, 16);
    }
    c.fillStyle = '#f2eee0';
    for (const y of [21, 219]) c.fillRect(0, 765 + y * side, 256, 5);
    c.fillRect(67, 765 + 117 * side, 122, 5);
  }
  for (const [y, name] of [[512, 'ROMA'], [640, 'FIUMICINO']] as const) {
    c.fillStyle = '#05784e';
    c.fillRect(512, y, 512, 128);
    c.strokeStyle = c.fillStyle = '#fbfff3';
    c.lineWidth = 4;
    c.strokeRect(520, y + 8, 496, 112);
    if (name === 'ROMA') {
      c.strokeRect(539, y + 34, 98, 60);
      c.font = 'bold 42px Arial, sans-serif';
      c.fillText('GRA', 588, y + 66, 86);
    } else {
      line(c, [[588, y + 21], [593, y + 29], [593, y + 51], [628, y + 73], [628, y + 79],
        [593, y + 67], [593, y + 91], [604, y + 101], [588, y + 98], [572, y + 101], [583, y + 91],
        [583, y + 67], [548, y + 79], [548, y + 73], [583, y + 51], [583, y + 29]], '#fbfff3', 2, '#fbfff3');
    }
    c.font = 'bold 57px Arial, sans-serif';
    c.fillText(name, 795, y + 66, 280);
    line(c, [[975, y + 99], [975, y + 33]], '#fbfff3', 10);
    line(c, [[952, y + 57], [975, y + 33], [998, y + 57]], '#fbfff3', 10);
  }
  c.fillStyle = '#f0c337';
  c.fillRect(...tile.hazard);
  for (let x = 256; x < 512; x += 64)
    line(c, [[x + 42, 768], [x + 5, 832], [x + 42, 896]], '#24272b', 18);
  wash(c, ...tile.freight, ['#7b8081', '#e5e6e3', '#ffffff', '#babeaf']);
  for (let x = 512; x < 1024; x += 12) {
    c.fillStyle = '#32415635';
    c.fillRect(x, 768, 3, 128);
  }
  line(c, [[512, 866], [816, 866], [891, 801], [1024, 801]], '#167578', 23);
  line(c, [[512, 847], [806, 847], [880, 782], [1024, 782]], '#dca12a', 6);
}

export function surfaces(high: boolean) {
  return paint('Ferrovia / scali e cavalcavia', high, ...size, c => {
    c.fillStyle = '#fffefa';
    c.fillRect(0, 0, ...size);
    paving(c);
    panels(c);
    motorway(c);
    grain(c, ...size, 26);
  });
}

export function boundary(high: boolean) {
  const rand = seed(855);
  const map = paint('Ferrovia / muratura', high, 1536, 512, c => {
    wash(c, 0, 0, 1536, 512, ['#67564a', '#b9a28a', '#a28d73', '#8b7f67', '#5a5343']);
    for (let row = 0; row < 39; row++) {
      for (let x = row % 2 ? -18 : 0; x < 1536; x += 36) {
        c.fillStyle = `rgba(117,60,34,${.31 + .49 * rand()})`;
        c.fillRect(x, row * 13, 35, 12);
      }
    }
    // Pale fragments of render, rain streaks and a darker, damp foot.
    for (let i = 0; i < 2900; i++) {
      const x = rand() * 1536, y = rand() * 512;
      oval(c, x, y, 3 + 47 * rand(), 2 + 29 * rand(), i % 4 ? '#deceb73a' : '#7343283b');
    }
    for (let i = 0; i < 460; i++) {
      c.fillStyle = i % 2 ? '#49331f14' : '#f5e7b810';
      c.fillRect(rand() * 1536, 0, .6 + 5 * rand(), 9 + 283 * rand() ** 2);
    }
    for (let i = 0; i < 17; i++) {
      const x = 16 + 1500 * rand(), y = 76 + 46 * rand();
      c.fillStyle = '#33291e7e';
      c.fillRect(x - 1, y + 1, 30, 43);
      c.fillStyle = i % 3 ? '#ede9d2' : '#c5d5c2';
      c.fillRect(x, y, 28, 41);
      c.fillStyle = i % 2 ? '#8a3120' : '#29485c';
      c.fillRect(x + 2, y + 2, 24, 11 + rand() * 13);
      for (let j = 0; j < 4; j++) c.fillRect(x + 3, y + 26 + 3 * j, 12 + 10 * rand(), 1);
    }
    wash(c, 0, 0, 1536, 512, ['#2115069a', '#25160900', '#26180014', '#25301593', '#271b14a9']);
    grain(c, 1536, 512, 58);
  });
  const wall = new THREE.MeshStandardMaterial({ map, roughness: .96 });
  wall.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', /* glsl */`
      #include <uv_vertex>
      float section = floor((modelMatrix[3].z + instanceMatrix[3].z) / 4.);
      vMapUv.x = (mod(section, 4.) + vMapUv.x) * .25;
      // Reserve the fly-posted top courses for the thin urban boundary.
      if (length(instanceMatrix[0].xyz) > .4) vMapUv.y = .63 * vMapUv.y;
    `);
  };
  return wall;
}

export function sleepers(high: boolean) {
  const map = paint('Ferrovia / traversine', high, 256, 512, c => {
    c.fillStyle = '#61584f';
    c.fillRect(0, 0, 256, 512);
    grain(c, 256, 512, 120, 2, 2);
    for (let i = 0; i < 10; i++) {
      const y = i * 51.2;
      c.fillStyle = '#2a2926';
      c.fillRect(30, y + 14, 198, 28);
      c.fillStyle = i % 3 ? '#938879' : '#86796b';
      c.fillRect(31, y + 14, 194, 21);
      c.fillStyle = '#433228';
      for (const x of [74, 182]) c.fillRect(x - 12, y + 11, 24, 27);
    }
    grain(c, 256, 512, 44);
  });
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.y = 16;
  return new THREE.MeshStandardMaterial({ map, roughness: .93 });
}

export const displaySize: Vec2 = [1024, 192];
export const display = {
  name: [0, 0, 768, 128], lamp: [0, 128, 384, 64], warning: [384, 128, 384, 64],
  poster: [768, 0, 128, 192], board: [896, 0, 128, 192],
} satisfies Record<string, Rect>;

function noticeboard(c: Brush, name: string, stops: readonly string[]) {
  const index = stops.indexOf(name), map = index % 2 === 1;
  c.save();
  c.translate(display.board[0], 0);
  c.fillStyle = map ? '#eeeadd' : '#ebd699';
  c.fillRect(0, 0, 128, 192);
  c.fillStyle = '#1c3f62';
  c.fillRect(2, 2, 124, 22);
  c.font = 'bold 14px Arial';
  c.fillStyle = '#fffdf4';
  c.fillText(map ? 'FL1' : 'PARTENZE', 64, 14);
  if (map) {
    line(c, [[17, 31], [17, 176]], '#297651', 4);
    c.textAlign = 'left';
    for (const [i, stop] of [...stops, 'Fiumicino Aeroporto'].entries()) {
      const y = 32 + 16 * i;
      c.fillStyle = i === index ? '#bb4023' : '#26323b';
      c.font = i === index ? 'bold 12px Arial' : '10px Arial';
      c.fillText(stop, 29, y, 94);
      oval(c, 17, y, 5, 5, i === index ? '#ba4424' : '#297651');
      oval(c, 17, y, 2.6, 2.6, '#faf4e5');
    }
  } else {
    const random = seed(142 + index);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 21; j++) {
      const x = 6 + i * 61, y = 30 + j * 7.4;
      c.fillStyle = j % 5 ? '#584834' : '#b33520';
      c.fillRect(x, y, 11, 3);
      c.fillRect(x + 15, y, 16 + 21 * random(), 3);
    }
  }
  c.restore();
}

function poster(c: Brush, name: string) {
  const fair = name === 'Fiera di Roma', park = name === 'Parco Leonardo';
  const city = name.startsWith('Roma '), river = name === 'Magliana' || name === 'Villa Bonelli';
  c.save();
  c.translate(display.poster[0], 0);
  c.beginPath();
  c.rect(0, 0, 128, 192);
  c.clip();
  wash(c, 0, 0, 128, 192, city ? ['#bb5242', '#ffc678', '#d48943'] : ['#1d7e93', '#ffdfa1', '#dc9753']);
  oval(c, 87, 44, 22, 22, '#fff0ac');
  if (fair || park) {
    for (let i = 0; i < 4; i++) {
      const x = i * 39 - 11, y = (fair ? 48 : 68) + 11 * (i % 2);
      line(c, [[x, 154], [x, y + 21], [x + 38, y], [x + 38, 154]], '#fff2c6', 4, fair ? '#b43e2c' : '#418479');
      for (let dy = 36; y + dy < 147; dy += 18) {
        c.fillStyle = '#12394d';
        c.fillRect(x + 6, y + dy, 26, 10);
      }
    }
  } else {
    oval(c, 77, 145, 145, 55, '#69834d', -.16);
    if (name === 'Roma Ostiense') {
      for (const y of [41, 68, 95]) {
        line(c, [[35, y], [113, y]], '#253d44', 5);
        for (let x = 35; x < 113; x += 26)
          line(c, [[x, y + 27], [x, y], [x + 26, y + 27], [x + 26, y]], '#253d44', 3);
      }
    } else if (name === 'Roma Tuscolana') {
      for (let x = 2; x < 128; x += 31)
        line(c, [[x, 136], [x, 80], [x + 7, 72], [x + 24, 72], [x + 31, 80], [x + 31, 136]], '#8e422e', 8);
      line(c, [[0, 65], [128, 65]], '#a75837', 12);
    } else if (city || name === 'Ponte Galeria') {
      c.fillStyle = '#dfa553';
      c.fillRect(37, 72, 75, 68);
      line(c, [[31, 72], [74, 51], [118, 72]], '#883426', 4, '#aa422c');
      c.fillStyle = '#623c32';
      for (const x of [45, 68, 91]) for (const y of [82, 108]) c.fillRect(x, y, 12, 19);
    }
    for (const x of [11, 28]) {
      c.fillStyle = '#284331';
      c.fillRect(x - 2, 57 + x, 5, 90);
      oval(c, x, 57 + x, river ? 27 : 8, river ? 12 : 46, '#194833');
    }
    oval(c, 55, 157, 122, 34, '#294c39', .12);
    if (river) line(c, [[98, 97], [52, 113], [99, 128], [23, 151]], '#8ac5bc', 12);
  }
  c.fillStyle = '#153a47';
  c.fillRect(0, 145, 128, 47);
  c.fillStyle = '#fff3d4';
  const label = name.replace(/^Roma /, '').toUpperCase(), split = label.lastIndexOf(' ');
  if (split > 0) {
    c.font = 'bold 20px Arial';
    c.fillText(label.slice(0, split), 64, 157, 116);
    c.fillText(label.slice(split + 1), 64, 178, 116);
  } else {
    c.font = 'bold 25px Arial';
    c.fillText(label, 64, 169, 116);
  }
  c.restore();
}

// One reusable light box per visible station, regardless of the length of the line.
export function indicators(high: boolean, stops: readonly string[]) {
  const map = paint('Banchina / indicazioni', high, ...displaySize, c => {
    wash(c, ...display.lamp, ['#687171', '#fff6cf', '#fffef4', '#fff6db', '#8b9291']);
    for (let x = 0; x < 384; x += 8) {
      c.fillStyle = '#5a514a40';
      c.fillRect(x, 128, 1.5, 64);
    }
    c.fillStyle = '#141b20';
    c.fillRect(...display.warning);
    c.font = 'bold 32px monospace';
    c.fillStyle = '#ffc352';
    c.fillText('TRENO IN TRANSITO', 576, 162, 356);
  });
  const c = brush(map.image);
  let last: string | undefined;
  return {
    material: new THREE.MeshBasicMaterial({ map, toneMapped: false }),
    setName(name: string) {
      if (last === name) return;
      last = name;
      wash(c, ...display.name, ['#1a60a8', '#064b97', '#063b7c']);
      c.font = 'bold 78px Arial, sans-serif';
      c.fillStyle = '#fcfdfa';
      c.fillText(name, 384, 67, 713);
      poster(c, name);
      noticeboard(c, name, stops);
      map.needsUpdate = true;
    },
  };
}
