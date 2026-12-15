import * as THREE from 'three';
import { plaque, point, sides, up, type Yard } from '../piazza-stone';
import { Chisel, skin } from './navona-carving';

// The four 1651 inscriptions, clockwise in local +Z, +X, -Z, -X order.
const texts = [
  ['NOXIA AEGYPTIORVM MONSTRA', 'INNOCENS PREMIT COLVMBA', 'QVAE PACIS OLEAM GESTANS',
    'ET VIRTVTVM LILIIS REDIMITA', 'OBELISCVM PRO TROPHEO SIBI STATVENS', 'ROMAE TRIVMPHAT'],
  ['OBELISCVM', 'AB IMP ANT CARACALLA ROMAM ADVECTVM', 'CVM INTER CIRCI CASTRENSIS RVDERA',
    'CONFRACTVS DIV IACVISSET', 'INNOCENTIVS DECIMVS PONT OPT MAX', 'AD FONTIS FORIQ ORNATVM',
    'TRANSTVLIT INSTAVRAVIT EREXIT', 'ANNO SAL MDCLI PONTIF VII'],
  ['INNOCENTIVS DECIMVS PONT MAX', 'NATALI DOMO PAMPHILIA', 'OPERE CVLTVQ AMPLIFICATA',
    'LIBERATAQ INOPPORTVNIS AEDIFICIIS', 'AGONALI AREA', 'FORVM VRBIS CELEBERRIMVM',
    'MVLTIPLICI MAIESTATIS INCREMENTO', 'NOBILITAVIT'],
  ['INNOCENTIVS DECIMVS PONT MAX', 'NILOTICIS AENIGMATIBVS EXARATVM LAPIDEM',
    'AMNIBVS SVBTER LABENTIBVS IMPOSVIT', 'VT SALVBREM', 'SPATIANTIBVS AMOENITATEM',
    'SITIENTIBVS POTVM', 'MEDITANTIBVS ESCAM', 'MAGNIFICE LARGIRETVR'],
];

// A narrow, incised column on each face of Domitian's monolith. These are
// drawn motifs, not an epigraphic transcription of the hieroglyphs.
function monolith() {
  const marks = [
    'M-36 -18 Q-19 -40 -8 -13 L21 -6 L42 17 L12 9 Q-9 15 -20 -12 Z M-2 11 L-11 29 H-24 M7 9 L1 29 H-5',
    'M-43 -18 H43 M0 29 V-17 M-24 -4 L0 14 L24 -4 M-25 29 H24',
    'M-43 0 Q-12 -38 40 -3 Q-7 32 -43 0 M-11 -8 Q0 -19 9 -6 V7 Q-4 17 -11 5 Z M-24 11 L-31 27',
    'M-41 -19 L-27 -9 L-13 -19 L1 -9 L15 -19 L29 -9 L43 -19 M-41 6 L-27 16 L-13 6 L1 16 L15 6 L29 16 L43 6',
    'M-26 29 Q-43 0 -16 -27 L-11 22 M0 29 Q-17 0 10 -27 L14 22 M23 29 Q8 0 36 -27 L39 22',
    'M-34 -5 H34 M0 32 V-5 C-42 -39 41 -39 0 -5',
    'M-37 13 Q-41 -19 -13 -17 H15 Q42 -15 37 13 Z M-29 27 H32 M-7 7 Q0 -21 12 9',
  ].map(d => new Path2D(d));
  const m = plaque('Obelisco Agonale / granito di Assuan', 1024, 2048, ctx => {
    ctx.fillStyle = '#b2806e';
    ctx.fillRect(0, 0, 1024, 2048);
    ctx.lineJoin = 'round';
    for (let k = 0; k < 4; k++) for (const pass of [1, 0]) {
      ctx.save();
      ctx.translate(128 + 256 * k + pass * 2, 3 * pass);
      ctx.strokeStyle = pass ? '#e8b89f' : '#613c34';
      ctx.lineWidth = 5;
      ctx.strokeRect(-64, 18, 128, 2014);
      for (let j = 0; j < 23; j++) {
        ctx.save();
        ctx.translate(0, 78 + 86 * j);
        ctx.stroke(marks[(j * (k + 2) + j % 3 + k) % marks.length]);
        ctx.restore();
      }
      ctx.restore();
    }
  });
  m.userData.finish = 'granite';
  m.userData.noShadow = false;
  return m;
}

function dove(c: Chisel, m: THREE.Material) {
  c.carve([[-.54, -.16, 0, .035], [-.396, -.081, 0, .108], [0, 0, 0, .229],
    [.219, .112, 0, .206], [.314, .311, 0, .124]], 8, m);
  c.oval(.347, .355, 0, .16, .149, .138, 8, m);
  c.carve([[.456, .354, 0, .061], [.638, .303, 0, .002]], 5, m);
  for (const s of sides) for (let i = 0; i < 4; i++) {
    c.carve([[-.077, .045, s * .087, .136], [-.212 + .089 * i, .325, s * .292, .109],
      [-.611 + .154 * i, .62 + i * .067, s * .506, .005]], 5, m);
  }
  c.carve([[.54, .242, 0, .029], [.612, .439, .046, .028], [.928, .615, .101, .004]], 5, m);
  for (let i = 0; i < 4; i++) c.oval(.647 + .07 * i, .486 + .045 * i, .063, .046, .1, .038, 5, m);
}

export function cartouche(c: Chisel) {
  const { pale, limestone, white } = c.w.m;
  c.carve([[0, -.983, 0, .036], [0, -.583, 0, .623, .197], [0, .244, 0, .86, .223],
    [0, .729, 0, .451, .162], [0, .843, 0, .155]], 10, limestone);
  for (const s of sides) {
    c.carve([[s * .252, -.642, .203, .063], [s * .686, -.393, .08, .145], [s * .743, .256, .12, .111],
      [s * .947, .569, .065, .166], [s * .593, .673, .18, .193], [s * .484, .473, .131, .047]], 7, pale);
    c.carve([[s * .995, -.507, .038, .077], [-s * .993, .959, .021, .081]], 6);
    c.oval(s * .813, .575, .135, .177, .156, .179);
  }
  c.carve([[0, .682, 0, .41], [0, 1.026, 0, .347], [0, 1.282, 0, .208], [0, 1.48, 0, .007]], 8, pale);
  for (let i = 0; i < 3; i++) c.oval(0, .754 + .219 * i, 0, .446 - .071 * i, .071, .439 - .073 * i);
  dove(c.local(-.069, -.171, .272, 0, .62), white);
}

export function obelisk(w: Yard) {
  const { b, s } = w;
  const granite = s.finish('granite', '#a57c69'), patina = s.finish('bronze', '#496257');
  for (const [r, lo, hi] of [[1.515, 7.37, 8.48], [1.691, 8.48, 8.707], [1.691, 8.707, 10.56],
    [1.493, 10.56, 11.453], [1.592, 11.453, 11.663], [1.823, 11.663, 11.822], [1.199, 11.822, 11.95]])
    b.box(granite, [0, (lo + hi) / 2, 0], [2 * r, hi - lo, 2 * r]);

  const epigraphy = plaque('Obelisco / Innocenzo X', 1024, 1024, c => {
    c.font = '22px Georgia, serif';
    c.textAlign = 'center';
    for (const [i, text] of texts.entries()) for (const [j, line] of text.entries()) {
      const x = 256 + i % 2 * 512, y = 265 + Math.floor(i / 2) * 512 + (j - (text.length - 1) / 2) * 53;
      c.fillStyle = '#efc2a6';
      c.fillText(line, x + 1, y + 2, 485);
      c.fillStyle = '#472d23';
      c.fillText(line, x, y, 485);
    }
  });
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 2 * i;
    const panel = new THREE.PlaneGeometry(3.01, 1.72).rotateY(a);
    const uv = panel.getAttribute('uv');
    for (let j = 0; j < uv.count; j++)
      uv.setXY(j, (i % 2 + uv.getX(j)) * .5, (1 - Math.floor(i / 2) + uv.getY(j)) * .5);
    b.add(epigraphy, panel, point([0, 9.595, 0], a)(0, 0, 1.699));
    if (i % 2) {
      const arms = new Chisel(w).local(Math.sin(a) * 3.094, 6.869, 0, a, 1.083);
      arms.oval(0, -.022, -.449, .748, .853, .591, 9, w.m.limestone);
      cartouche(arms);
    }
  }
  const taper = (y: number, h: number, r: number, t: number) => {
    const g = skin(2, 4, (row, u) => {
      const a = u * Math.PI * 2 - Math.PI / 4, w = Math.SQRT2 * (row ? t : r);
      return [w * Math.sin(a), y + row * h, w * Math.cos(a)];
    }, true).toNonIndexed();
    g.computeVertexNormals();
    return g;
  };
  b.add(monolith(), taper(11.95, 15.77, .996, .622));
  b.add(granite, taper(27.72, .77, .622, .084));
  s.solid('Navona / piedistallo', [0, 9.66, 0], [3.212, 4.58, 3.212]);
  s.solid('Navona / Obelisco Agonale', [0, 19.835, 0], [1.622, 15.77, 1.622]);
  b.turned(patina, [0, 28.418, 0], up, [[.108, 0], [.093, .175], [.263, .332], [.196, .543],
    [.084, .579], [.085, .905]], 10);
  dove(new Chisel(w, [0, 29.349, 0]), patina);
}
