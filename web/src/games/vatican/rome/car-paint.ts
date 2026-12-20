import { line, oval, seed, wash, type Brush } from '../museums-paint';
import { photographs } from './block-relief';

// A continuous strip for the reflected ray. Keep the abrupt change from bright
// sky to shaded shopfronts: even a very small highlight picks out that horizon.
export function streetPanorama(g: Brush, fronts?: CanvasImageSource) {
  const random = seed(37);
  g.save();
  g.beginPath(); g.rect(0, 0, 1024, 256); g.clip();
  wash(g, 0, 0, 1024, 256, ['#6084b1', '#9fbcdf', '#e0ecfa', '#fff3d9', '#7d746d']);
  for (let i = 0; i < 16; i++) {
    const x = 1024 * random(), y = 29 + 85 * random();
    for (let j = 0; j < 24; j++)
      oval(g, x + 71 * random() - 35, y + 27 * random(), 4 + 20 * random(), 2 + 11 * random(), '#fffefa23');
  }
  for (let x = -18; x < 1024;) {
    const across = Math.abs(Math.sin(x * Math.PI / 512)), bays = 3 + Math.floor(4 * random());
    const pitch = 10 + 8 * across + 3 * random(), width = bays * pitch;
    const roof = 132 - 79 * across + random() * 27, floors = Math.round((175 - roof) / 26);
    const storey = (175 - roof) / floors, sun = x < 512;
    const wall = ['#daab7a', '#f5d7a5', '#c88b67', '#efd4b7', '#bfa68b'][Math.floor(random() * 5)];
    wash(g, x, roof, width, 204 - roof, [wall, wall, '#615045']);
    g.fillStyle = '#503b32'; g.fillRect(x, roof - 3, width, 5);
    g.fillRect(x + pitch, roof - 8, 5, 6);
    g.fillStyle = '#f8e3c2'; g.fillRect(x, roof - 2, width, 2);
    g.fillRect(x, roof + 4, width, 1);
    for (let i = 0; i < floors; i++) {
      const y = roof + i * storey;
      g.fillStyle = '#fff3d484'; g.fillRect(x, y + storey - 1, width, 1.5);
      for (let j = 0; j < bays; j++) {
        const u = x + pitch * (j + .32), h = .55 * storey, w = .36 * pitch;
        g.fillStyle = '#fff0d6'; g.fillRect(u - 1, y + 6, w + 2, h + 2);
        g.fillStyle = random() < .24 ? '#82919e' : '#2e2d31'; g.fillRect(u, y + 7, w, h);
        g.fillStyle = '#f8ddb5'; g.fillRect(u - 2, y + 7 + h, w + 4, 1.3);
        g.fillStyle = '#303a35';
        if (random() > .48) {
          g.fillRect(u - 3, y + 7, 2, h); g.fillRect(u + w + 1, y + 7, 2, h);
        }
      }
    }
    if (fronts) {
      // Reuse the photographed upper storeys already loaded for the Via.
      const crop = photographs[bays % 3];
      g.globalAlpha = .84;
      g.drawImage(fronts, crop.x, crop.y, crop.w, crop.h, x, roof + 4, width, 172 - roof);
      g.globalAlpha = 1;
    }
    g.fillStyle = '#221e21'; g.fillRect(x, 176, width, 27);
    for (let j = 0; j < bays; j++) {
      const u = x + j * pitch;
      g.fillStyle = '#a38c73'; g.fillRect(u, 176, 2.5, 27);
      g.fillStyle = random() < .5 ? '#903c2a' : '#405550'; g.fillRect(u + 2, 179, pitch - 2, 5);
      g.fillStyle = '#ffe4a0'; g.fillRect(u + 5, 187, 2, 4);
    }
    g.fillStyle = sun ? '#352e302d' : '#121c338f';
    g.fillRect(x, roof - 3, width, 207 - roof);
    x += width;
  }
  for (const x of [62, 113, 215, 380, 423, 592, 705, 756, 878, 937]) {
    const y = 76 + 67 * random();
    line(g, [[x, 206], [x + 2, y + 42], [x - 14, y + 16]], '#372d27', 5);
    line(g, [[x + 2, y + 42], [x + 16, y + 22]], '#372d27', 3);
    for (let i = 0; i < 52; i++) {
      const dx = 62 * random() - 31, dy = 24 * random() + .01 * dx * dx;
      oval(g, x + dx, y + dy, 6 + 7 * random(), 5 + 7 * random(), dy < 9 ? '#636b3aaf' : '#182526db');
    }
  }
  wash(g, 0, 203, 1024, 53, ['#393235', '#8d847a', '#b2a697', '#796f66', '#6c635d']);
  for (let i = 0; i < 60; i++)
    oval(g, 1024 * random(), 205 + 43 * random(), 12 + 90 * random(), 1 + 7 * random(), '#1423312f', random() * .16 - .08);
  g.restore();
}

function residue(g: Brush) {
  const random = seed(381);
  wash(g, 0, 768, 512, 256, ['white', 'white', '#fbfbfb', '#eaeaea', '#999999']);
  for (let i = 0; i < 160; i++) {
    g.fillStyle = '#806c560c';
    g.fillRect(random() * 507, 798 + random() * 162, 1 + random() * 4, 32 + random() * 64);
  }
  // Gravel thrown out behind each wheel, with lighter fan-shaped spray above it.
  for (let i = 0; i < 3100; i++) {
    const fan = i < 1600, height = (fan ? 159 : 173) * random() ** (fan ? 1.35 : 3);
    const x = fan ? (i % 2 ? 156 : 350) + 95 * random() + .32 * height : 509 * random();
    oval(g, x, 1007 - height, .35 + random(), .5 + 1.6 * random(), fan ? '#5d463440' : '#54250b69', .65);
  }
  for (const x of [86, 336, 450]) for (let i = 0; i < 8; i++) {
    const y = 940 + random() * 12;
    line(g, [[x + random() * 11, y], [x + random() * 19 + 11, y - 2]], '#41312b81', .86);
  }
}

function optics(g: Brush) {
  // A recessed circular reflector and a linear prism bank occupy separate
  // tiles. Only the state of the lamp supplies emission, not the atlas.
  const x = 576, y = 832;
  wash(g, 512, 768, 128, 128, ['#212935', '#7d898f', '#f6fcff', '#313640', '#fbebc4', '#55575a']);
  for (let j = 0; j < 36; j++) {
    const a = j * Math.PI / 18, c = Math.cos(a), s = Math.sin(a);
    line(g, [[x + c * 23, y + s * 23], [x + c * 56, y + s * 56]], '#25293488', 2.3);
    line(g, [[x + c * 29 - s, y + s * 29 + c], [x + c * 56 - 2 * s, y + s * 56 + 2 * c]], '#fffbeba3', 1.4);
  }
  for (const r of [59, 52, 26, 21]) {
    g.beginPath();
    g.arc(x, y, r, 0, 2 * Math.PI);
    g.strokeStyle = r === 59 || r === 26 ? '#171c25' : '#e7eff7';
    g.lineWidth = r === 26 ? 6 : 3;
    g.stroke();
  }
  const bulb = g.createRadialGradient(x - 4, y - 5, 2, x, y, 22);
  bulb.addColorStop(0, '#fff9dc'); bulb.addColorStop(.3, '#a0b9cc');
  bulb.addColorStop(.68, '#394653'); bulb.addColorStop(1, '#122034');
  g.fillStyle = bulb;
  g.beginPath(); g.arc(x, y, 19.5, 0, 2 * Math.PI); g.fill();
  wash(g, 640, 768, 128, 128, ['#303944', '#89969d', '#dbe5e9', '#676663', '#fdf7df', '#fff', '#504f55']);
  for (let u = 642; u < 766; u += 5) {
    g.fillStyle = '#30313259'; g.fillRect(u, 768, 1.4, 128);
    g.fillStyle = '#ffffffa7'; g.fillRect(u + 1.4, 768, 1, 128);
    for (let v = 772; v < 892; v += 12) g.fillRect(u + 2, v + (u % 2 ? 5 : 0), 2, 2);
  }
  g.fillStyle = '#101316'; g.fillRect(512, 896, 256, 128);
  for (let y = 898; y < 1020; y += 9) for (let x = 514; x < 760; x += 12) {
    g.fillStyle = '#4b5054'; g.fillRect(x + y % 2 * 5, y, 8, 1);
    g.fillStyle = '#25282c'; g.fillRect(x + y % 2 * 5, y + 1, 8, 3);
  }
}

// The tyre tile is unwrapped once around the axle, not projected in world space.
function rubber(g: Brush) {
  wash(g, 768, 768, 256, 96, ['#72716a', '#d1cbc0', '#bebbb5', '#d1cdc5', '#787675']);
  for (const y of [789, 808, 824, 843]) {
    g.fillStyle = '#545455'; g.fillRect(768, y, 256, 4);
    g.fillStyle = '#eceae4'; g.fillRect(768, y + 4, 256, 1);
  }
  for (let x = 770; x < 1022; x += 6) {
    line(g, [[x, 769], [x + 2, 789], [x, 807]], '#555451', 1.6);
    line(g, [[x, 825], [x + 2, 845], [x, 863]], '#555451', 1.6);
  }
  wash(g, 768, 864, 256, 64, ['#818181', '#ccc9c4', '#bebbb6', '#d1cdc9', '#767470']);
  for (const y of [874, 881, 916]) {
    g.fillStyle = '#7e7c79'; g.fillRect(768, y, 256, 1.8);
    g.fillStyle = '#eeeae7'; g.fillRect(768, y + 2, 256, 1.3);
  }
  g.save();
  g.translate(768, 899); g.scale(1, 4);
  g.font = 'bold 5px sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'center';
  for (let i = 0; i < 4; i++) {
    const word = i % 2 ? 'TUBELESS' : 'RADIAL';
    g.fillStyle = '#696868'; g.fillText(word, 32 + i * 64, .5);
    g.fillStyle = '#e5e2de'; g.fillText(word, 32 + i * 64, 0);
  }
  g.restore();
}

export function coachTextures(g: Brush) {
  residue(g);
  optics(g);
  rubber(g);
  wash(g, 768, 928, 224, 96, ['#a7a09b', '#fbf8f1', '#e9e6e2', '#b9b5b2']);
  for (let y = 931; y < 1023; y += 4) for (let x = 771; x < 988; x += 5) {
    g.fillStyle = '#4d42377c'; g.fillRect(x + y % 3, y, 1.5, 1.5);
    g.fillStyle = '#ffffffba'; g.fillRect(x + y % 3, y + 1.5, 1.5, .85);
  }
}
