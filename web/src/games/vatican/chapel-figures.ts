import { band, type Brush, fill, inscription, line, moulding, oval, sheet, star, tempera, wash } from './chapel-surfaces';

const pigments = [
  ['#491f23', '#a23d32', '#e58958'], ['#172a42', '#365d81', '#80b5ba'],
  ['#63381c', '#c08536', '#f6ce72'], ['#243934', '#547765', '#adbb88'],
  ['#382939', '#78556b', '#d79e91'], ['#393c44', '#9a9786', '#e6dbbe'],
  ['#5a2523', '#b8533a', '#efac78'], ['#193641', '#337877', '#90b7ac'],
];
const gold = '#f1cd79', shadow = '#45271c';

function head(g: Brush, seed: number, veiled: boolean, mitre: boolean) {
  const dark = seed % 3 === 1 || veiled;
  const hair = dark ? ['#271d19', '#5a3522', '#b57f49'] : ['#42342b', '#91836e', '#e1cca1'];
  oval(g, 4, 23, 20, 24, hair[0], .28);
  fill(g, 'M-9 34L-10 53Q4 61 16 48L12 25Z', wash(g, -8, 38, 12, 46, shadow, '#da936c', '#733823'));
  fill(g, 'M-14 10Q-21 18 -16 25L-21 33L-16 34L-16 39Q-11 44 -11 47Q1 50 11 34Q18 35 17 21L12 23Q9 -1 -14 10',
    wash(g, -17, 26, 14, 30, '#e2a376', '#f3c697', '#b97148', '#7b3d2c'));
  fill(g, 'M-16 26L-20 32L-14 33L-9 28L-11 33L-7 32L0 25L-10 26Z', '#bb6945');
  fill(g, 'M-14 37L-11 36L-5 37L-12 39L-15 38M-3 30Q9 28 10 21Q12 36 -6 43L2 34Z', '#8a392995');
  line(g, 'M-14 38L-7 37M-19 32L-13 33M-17 21L-15 22M-10 21Q-5 17 1 21M-11 23Q-5 26 -2 23', shadow, 1.4);
  line(g, 'M-13 23L-17 30M-8 27L-2 27M-13 42L-10 42M11 26Q16 21 14 28', '#ffdaaa', 1.4);
  oval(g, -8, 24, 1.5, 1.45, hair[0]);
  fill(g, 'M-20 16C-17 -9 14 -8 20 9Q27 30 14 37L15 19L7 24L5 12Q0 15 -2 9L-14 14Z',
    wash(g, -10, 0, 10, 27, hair[2], hair[1], hair[0]));
  for (let i = 0; i < 11; ++i) {
    g.save();
    g.translate(i * 3.2 - 15, 9 + Math.sin(i * 2) * 3 + Math.max(i - 7, 0) * 4);
    line(g, 'M-3 3Q-6 -3 0 -5Q6 -4 2 0', i % 2 ? hair[2] : hair[0], 1.55);
    g.restore();
  }
  if (veiled) {
    fill(g, 'M-17 14Q-12 -6 12 -2Q29 1 27 30L37 65Q15 61 11 48Q24 19 7 10Q-1 5 -17 14',
      wash(g, 6, 2, 26, 40, '#f6e8b8', '#a89379', '#ead29e', '#756253'));
    line(g, 'M-14 12Q15 -6 22 28L20 40Q15 50 28 55', '#fff1c9', 1.7);
  } else {
    fill(g, 'M10 22Q12 41 -3 38L-8 34L-17 35L-8 38Q-12 44 -16 41Q-14 58 -5 60L-1 55L1 60Q13 52 15 35Z',
      wash(g, -14, 43, 10, 56, hair[2], hair[1], hair[0]));
    line(g, 'M-16 36L-10 35L-4 38M-14 44Q-9 45 -9 55M-5 44Q0 44 -3 53M11 35Q6 48 2 50', hair[2], 1.6);
  }
  if (!mitre && !veiled && seed % 2) {
    fill(g, 'M-21 14Q-21 -5 -7 -6C9 -14 27 2 22 15L18 24Q8 6 -21 14',
      wash(g, -9, -5, -6, 19, '#a18e7a', '#f8e1b0', '#967260', '#59402d'));
    line(g, 'M-19 11L7 4L18 10M-12 4Q12 -1 21 15', '#f5e5bf', 1.9);
  }
  if (mitre) {
    fill(g, 'M-18 11L-25 -9L-7 -32L17 -13L16 10Z',
      wash(g, -18, 0, 15, -4, '#8f5e32', '#f9dfa5', '#f3e3b9', '#936337'));
    line(g, 'M-20 4Q-7 -1 16 3M-8 -29L-5 2M-22 -9L-8 -30L16 -13', '#976022', 4);
    line(g, 'M-20 3Q-7 -2 16 2M-9 -29L-6 2', gold, 1.7);
    star(g, -5, -10, 6, '#94402a', 6);
  }
}

function book(g: Brush, x: number, y: number, angle: number) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  fill(g, 'M-33 -7L-12 18L21 12L33 -9L2 -4Z', '#552f22');
  fill(g, 'M-33 -12Q-6 -14 -2 -6Q7 -13 33 -13L19 9Q3 7 0 12Q-6 7 -20 10Z',
    wash(g, -30, 0, 25, -3, '#b68248', '#f7e2ac', '#a07750', '#f7e9bb'));
  for (let i = 0; i < 5; ++i) {
    line(g, 'M-23 -8L-6 -6M5 -6L25 -9', '#754934a6', .7);
    g.scale(.945, 1);
    g.translate(0, 3);
  }
  g.restore();
}

function hand(g: Brush, x: number, y: number, angle: number, raised = false) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  fill(g, 'M-7 12L-10 2L-5 -6L5 -8L6 -3L11 -5L6 6L5 12Z',
    wash(g, -8, 4, 7, 0, '#8f442d', '#f2ba83', '#be7148'));
  for (let i = 0; i < 4; ++i) {
    const u = -7 + 3.5 * i, v = raised && i >= 2 ? -19 : i - 8;
    line(g, `M${u} 1l2 ${v}`, '#93452f', 4);
    line(g, `M${u} 0l2 ${v}`, '#e7aa79', 2.8);
  }
  g.restore();
}

// Figures share a cartoon in the fresco sense: a full-size drawing transferred
// to wet plaster. Change the gesture, gaze, garment and underpaint at each seat.
export function scribe(g: Brush, x: number, y: number, height: number, seed: number,
  veiled = false, standing = false) {
  const robe = pigments[seed % pigments.length], cape = pigments[(seed + 3) % pigments.length];
  const gesture = seed % 3;
  g.save();
  g.translate(x, y);
  g.scale((seed % 2 ? -1 : 1) * height / 224, height / 224);
  oval(g, 0, 211, 66, 8, '#301d1bb3');
  fill(g, 'M-43 184L-12 184L-12 207Q-38 220 -64 210L-57 202L-42 200ZM22 185L48 186L54 211Q30 219 11 210L23 200Z', '#4b2b20');
  line(g, 'M-55 205L-35 201M19 208L36 203', '#b27b53', 3);
  fill(g, 'M-12 43Q-58 46 -61 85C-61 111 -45 107 -51 138L-68 198Q-58 206 -40 205L-12 195L-1 201L15 197Q60 208 66 197Q53 140 60 90C60 58 36 47 19 45Z',
    wash(g, -49, 82, 55, 70, ...robe, robe[1], robe[0]));
  fill(g, 'M-56 87L-25 56Q-32 87 -17 102Q-4 114 27 89Q21 115 -11 126L-14 194L-26 190L-18 125L-45 196L-38 144Q-52 153 -61 182L-46 122Z', robe[0]);
  fill(g, 'M-43 68Q-27 99 -3 99L-28 94L-14 107Q-31 102 -43 68M-10 109Q17 96 20 89Q15 103 -10 109M-5 128L3 189L-7 182Z', robe[2]);
  fill(g, 'M-19 45L-7 41L13 44L25 50L-4 69Z', '#dac5a7');
  fill(g, 'M10 40Q62 44 65 88Q59 125 76 164L71 186L54 182Q66 193 61 205L24 196L18 174L20 119Q46 92 10 40',
    wash(g, 25, 55, 79, 76, ...cape, cape[1], cape[0]));
  line(g, 'M16 45Q47 80 24 116L24 147L32 172L27 188L52 198', gold, 2.5);
  fill(g, 'M27 56Q58 66 52 96L41 126L49 121L51 148L61 155L50 108Q68 74 27 56', cape[0]);
  line(g, 'M32 49Q63 71 57 95M48 106Q40 133 52 156M48 142L45 167L54 178', cape[2], 3);
  if (standing) {
    fill(g, 'M-39 52Q-64 60 -63 97L-47 125Q-62 156 -52 193L-40 187L-22 128Q-40 80 -17 45Z',
      wash(g, -62, 58, -22, 67, ...cape, cape[0]));
    line(g, 'M-18 46Q-37 83 -18 124L-37 191M0 67L7 191M-14 63L21 60', gold, 3);
    for (let i = 0; i < 5; ++i) star(g, 3 + i, 83 + i * 21, 6, gold, 6);
  } else {
    fill(g, 'M-25 113C-57 98 -78 117 -69 151L-51 201L-42 193L-43 150L-11 161L13 194L54 202Q65 177 52 126Q25 97 12 116L-11 126Z',
      wash(g, -23, 114, -28, 171, cape[2], cape[1], cape[0], cape[1]));
    fill(g, 'M-67 134Q-62 117 -22 135Q-50 124 -59 133L-48 163ZM-43 144L-20 149L-1 138L25 124L36 119Q20 141 -6 149L31 138L14 154L42 189L32 152L53 143Q43 165 56 196L27 180L-3 154Z', cape[0]);
    line(g, 'M-65 127Q-63 112 -31 119M-27 123Q7 131 19 120Q-7 145 -32 139M22 144L49 129M31 144Q19 154 37 173M44 165L58 192', cape[2], 2.7);
    line(g, 'M-63 149L-52 180L-56 175L-50 197M13 153Q29 163 30 175L49 195', gold, 1.5);
  }
  const raise = gesture === 1 || standing && gesture !== 0;
  fill(g, raise ? 'M-41 61Q-62 72 -63 99L-48 111Q-31 95 -28 76L-32 67Z'
    : 'M-40 62Q-64 78 -67 108L-39 117L-31 105L-50 99L-28 80Z', wash(g, -62, 68, -35, 64, ...robe));
  line(g, 'M-57 94L-40 76L-49 95L-38 88', robe[0], 3.5);
  g.save();
  g.translate(gesture === 0 ? -14 : -6, standing ? 20 : 2);
  g.rotate(gesture === 0 ? -.24 : gesture === 1 ? .17 : -.04);
  if (standing) g.scale(.77, .77);
  head(g, seed, veiled, standing);
  g.restore();
  if (raise) hand(g, -37, 62, .38, true);
  if (gesture !== 2) book(g, raise ? 4 : -30, 102, raise ? -.15 : .23);
  else {
    fill(g, 'M-54 89L23 96Q12 119 22 128L-47 123Q-60 116 -54 89', wash(g, -13, 91, -15, 120, '#82593c', '#f9e3aa', '#d1af77'));
    line(g, 'M-40 98L6 102M-37 104L12 108M-38 110L5 114', '#895e47', 1.3);
  }
  if (!raise) hand(g, -52, 106, .6);
  const end = gesture === 0 ? -5 : 22;
  fill(g, `M45 71Q65 97 45 113L${end + 9} 117L${end} 99L34 97Z`, wash(g, 27, 91, 32, 118, robe[0], robe[2], robe[1], robe[0]));
  line(g, `M${end + 6} 99l6 16`, gold, 3);
  hand(g, end, 106, -1.14);
  g.restore();
}

const bishops = [
  'LINVS', 'CLETVS', 'CLEMENS', 'EVARISTVS', 'ALEXANDER', 'XYSTVS', 'TELESPHORVS',
  'HYGINVS', 'PIVS', 'ANICETVS', 'SOTER', 'ELEVTHERIVS', 'VICTOR', 'ZEPHYRINVS',
  'CALLISTVS', 'VRBANVS', 'PONTIANVS', 'ANTERVS', 'FABIANVS', 'CORNELIVS', 'LVCIVS',
  'STEPHANVS', 'XYSTVS II', 'DIONYSIVS', 'FELIX', 'EVTYCHIANVS', 'CAIVS', 'MARCELLINVS',
];

export function niches(high: boolean) {
  const g = sheet(1400, 1680, high);
  bishops.forEach((name, i) => {
    g.save();
    g.translate(200 * (i % 7), 420 * Math.floor(i / 7));
    band(g, 0, 0, 200, 420, '#a37953');
    fill(g, 'M14 361V97A86 86 0 1 1 186 97V361Z', wash(g, 14, 0, 182, 0, '#613e31', '#244158', '#526b70', '#919875'));
    line(g, 'M12 363V97A88 88 0 1 1 188 97V363', '#543a2d', 15);
    line(g, 'M12 363V97A88 88 0 1 1 188 97V363', '#dec292', 9);
    for (let j = 0; j <= 18; ++j) {
      const a = Math.PI * j / 18;
      line(g, `M100 98L${100 - 74 * Math.cos(a)} ${97 - 73 * Math.sin(a)}`, j % 2 ? '#bf9051' : '#58402e', 8);
    }
    fill(g, 'M16 362L51 321L149 321L184 362Z', wash(g, 0, 322, 0, 366, '#54382a', '#ceb386'));
    oval(g, 100, 108, 42, 43, '#bc8637');
    oval(g, 100, 108, 39, 40, '#e2b64d');
    oval(g, 100, 108, 36, 37, '#967036');
    scribe(g, 100, 72, 286, i, false, true);
    band(g, 0, 360, 200, 60, '#896047');
    band(g, 14, 370, 172, 38, '#463126');
    moulding(g, 14, 370, 172, 38, 8);
    inscription(g, name, 100, 391, 18, 159, '#f6d999');
    g.restore();
  });
  return tempera(g, 'Pontiffs in shell niches', .18);
}

export function returnWalls(high: boolean) {
  const g = sheet(896, 1120, high);
  for (let i = 0; i < 2; ++i) {
    g.save();
    g.translate(0, i * 560);
    g.beginPath();
    g.rect(0, 0, 896, 560);
    g.clip();
    if (i) { g.translate(896, 0); g.scale(-1, 1); }
    band(g, 0, 0, 896, 560, wash(g, 0, 0, 0, 318, '#285b71', '#73a0af', '#ebdba5'));
    for (let j = 1; j < 80; ++j)
      oval(g, (71 * j) % 913, 82 + 41 * Math.sin(j * 2) + 28 * Math.cos(j * .5), 26, 9, '#f9e6c04a');
    fill(g, 'M0 239L201 154L372 208L700 126L900 181V420H0Z', '#80907f');
    fill(g, 'M0 280L141 240L335 277L636 169L900 246V420H0Z', '#647564');
    band(g, 0, 298, 896, 131, '#788b82');
    for (let j = 0; j < 43; ++j) {
      const x = j * 23, y = 229 - (j * 23 % 51);
      band(g, x, y, 32, 80, '#947456');
      band(g, x, y, 24, 80, j % 2 ? '#cfaf7e' : '#d7b897');
      fill(g, `M${x - 3} ${y}l13 -11l25 11Z`, '#ae6241');
      band(g, x + 5, y + 5, 4, 15, shadow);
      band(g, x + 15, y + 5, 4, 15, shadow);
      if (j % 3 === i) oval(g, x, 218, 10, 78, '#3b4c36');
    }
    fill(g, 'M0 374L171 301L523 332L905 278V565H0Z', '#957147');
    band(g, 0, 381, 896, 184, '#c69b69');
    for (let j = -9; j <= 9; ++j) line(g, `M451 321L${451 + 113 * j} 560`, '#835231', 1.5);
    for (let j = 1; j <= 7; ++j) band(g, 0, 378 + j * j * 3.9, 896, 3, '#80573d');
    for (const [x, h] of [[15, 330], [123, 227], [202, 171], [261, 129], [305, 99]]) {
      if (i === 0) {
        band(g, x, 348 - h, h * .17, h, wash(g, x, 0, x + h * .17, 0, '#79583c', '#d1ab80', '#604125'));
        band(g, x - 7, 338 - h, h * .21, 20, '#cda178');
      } else {
        band(g, x, 350 - h, 11, h, '#4e3926');
        oval(g, x, 348 - h, h * .43, h * .28, '#394b35');
        oval(g, x + 19, 337 - h, h * .31, h * .23, '#667142');
      }
    }
    if (!i) fill(g, 'M0 0H105L338 239L294 249L0 51Z', '#966640');
    for (let j = 0; j < 11; ++j) scribe(g, j * 84 + 13, 311 + 9 * Math.cos(j), 102, j + i, j % 2 === 0);
    scribe(g, 752, 222, 308, i * 4, false, true);
    scribe(g, 553, 254, 237, 6 + i, true);
    scribe(g, 196, 194, 343, 5 + i, false, true);
    scribe(g, 358, 246, 280, 3 + 6 * i);
    g.restore();
  }
  return tempera(g, 'Studies of the city and garden', .17);
}
