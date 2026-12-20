import * as THREE from 'three';
import type { Vec2 } from '../../../../scene';
import { brush } from '../../art';
import { line, oval, seed, wash, type Brush, type Rect } from '../../museums-paint';
import { grain, paint } from './station-paint';

export const size: Vec2 = [1024, 1024];
export const tile = {
  paving: [0, 0, 512, 512], concrete: [512, 0, 512, 256], roof: [512, 256, 512, 256],
  road: [0, 512, 256, 512], seat: [256, 512, 128, 256], paint: [384, 512, 128, 128],
  glass: [384, 640, 128, 128], rome: [512, 512, 512, 128], airport: [512, 640, 512, 128],
  hazard: [256, 768, 256, 128], freight: [512, 768, 512, 128],
  timetable: [256, 896, 128, 128], exit: [384, 896, 320, 128], reader: [704, 896, 64, 128],
  magazine: [768, 896, 128, 128], station: [896, 896, 128, 128],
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
  const shade = c.createLinearGradient(395, 0, 512, 0);
  shade.addColorStop(0, '#28221f00');
  shade.addColorStop(1, '#28221f80');
  c.fillStyle = shade;
  c.fillRect(395, 0, 117, 512);
  grain(c, 512, 512, 47);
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
  wash(c, ...tile.seat, ['#7f858a', '#ffffff', '#ecebe7', '#9a9994', '#ffffff', '#b3b8bc']);
  for (let y = 524; y < 756; y += 8) for (let x = 271; x < 375; x += 8) {
    oval(c, x, y + 1, 2, 2, '#eff7ff');
    oval(c, x, y, 2, 2, '#242d32');
  }
  wash(c, ...tile.glass, ['#2e4453', '#94b0be', '#cbdbe0', '#4d6671', '#192738']);
  c.fillStyle = '#eee6cb';
  c.fillRect(...tile.timetable);
  c.fillStyle = '#1c3f62';
  c.fillRect(258, 898, 124, 15);
  c.font = 'bold 11px Arial';
  c.fillStyle = '#ffffff';
  c.fillText('ORARIO', 320, 906);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 19; j++) {
    c.fillStyle = j % 5 ? '#41392c' : '#bd4233';
    c.fillRect(262 + i * 41, 918 + j * 5, 19 + random() * 18, 2);
  }
  c.fillStyle = '#103864';
  c.fillRect(...tile.exit);
  c.fillStyle = '#ffffff';
  c.font = 'bold 61px Arial';
  c.fillText('Uscita', 557, 964);
  line(c, [[421, 990], [421, 934]], '#fffefa', 8);
  line(c, [[399, 956], [421, 934], [443, 956]], '#fffefa', 8);
  c.fillStyle = '#e8b537';
  c.fillRect(...tile.reader);
  c.fillStyle = '#262a2b';
  c.fillRect(711, 923, 50, 39);
  c.fillRect(719, 989, 33, 9);
  c.fillStyle = '#9bd2b3';
  c.fillRect(716, 927, 40, 23);
  wash(c, ...tile.magazine, ['#da8a4e', '#d5b073', '#3c9292', '#145778']);
  oval(c, 856, 933, 19, 19, '#ffe892');
  for (let i = 0; i < 6; i++) oval(c, 794 + 33 * random(), 971 + i * 4, 57, 22, '#264940');
  c.fillStyle = '#eef4da';
  c.font = 'bold 25px Arial';
  c.fillText('LAZIO', 831, 1000);
  wash(c, ...tile.station, ['#bcbeb9', '#f8f5e9', '#a7b4b9', '#888983']);
  for (let j = 0; j < 18; j++) {
    c.fillStyle = j % 2 ? '#616971' : '#c6c7be';
    c.fillRect(896, 896 + j * 7, 128, 2);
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

export const displaySize: Vec2 = [768, 192];
export const display = {
  name: [0, 0, 768, 128], lamp: [0, 128, 384, 64], warning: [384, 128, 384, 64],
} satisfies Record<string, Rect>;

// One reusable light box per visible station, regardless of the length of the line.
export function indicators(high: boolean) {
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
      map.needsUpdate = true;
    },
  };
}
