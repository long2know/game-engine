import * as THREE from 'three';
import type { Vec2 } from '../../scene';
import { brush, type Studio } from './art';
import altars from './basilica/altars.webp';
import chapels from './basilica/chapels.webp';
import coffers from './basilica/coffers.webp';
import cupola from './basilica/cupola.webp';
import evangelists from './basilica/evangelists.webp';
import glory from './basilica/glory.webp';
import revetment from './basilica/revetment.webp';
import sculptures from './basilica/sculptures.webp';

type Brush = CanvasRenderingContext2D;
const turn = Math.PI * 2;
const white = '#ebe6d9', black = '#342f2d', grey = '#97948e', yellow = '#cc995c';
const red = '#884333', green = '#364541';

function disk(c: Brush, radius: number, fill: string) {
  c.fillStyle = fill;
  c.beginPath();
  c.arc(0, 0, radius, 0, turn);
  c.fill();
}

function frame(c: Brush, halfWidth: number, halfHeight: number, colors: string[], trim = 5) {
  colors.forEach((color, i) => {
    c.fillStyle = color;
    const x = halfWidth - i * trim, y = halfHeight - i * trim;
    c.fillRect(-x, -y, 2 * x, 2 * y);
  });
}

function rota(c: Brush, radius: number, fill: string) {
  disk(c, radius, black);
  disk(c, radius * .975, white);
  disk(c, radius * .88, green);
  disk(c, radius * .826, white);
  disk(c, radius * .79, fill);
}

function pavement(c: Brush) {
  c.translate(384, 384);
  frame(c, 385, 385, [grey, white, black, yellow, white], 12);
  for (let i = 0; i < 4; i++) {
    c.rotate(Math.PI / 2);
    c.save();
    c.translate(241, 241);
    frame(c, 95, 95, [black, white, grey], 5);
    rota(c, 82, red);
    c.restore();
    c.save();
    c.translate(0, 260);
    frame(c, 128, 76, [black, white, green, white, yellow], 6);
    c.restore();
    c.fillStyle = grey;
    c.beginPath();
    c.moveTo(0, 60);
    c.lineTo(214, 144);
    c.lineTo(144, 144);
    c.lineTo(144, 214);
    c.fill();
  }
  rota(c, 198, grey);
  for (let i = 0; i < 12; i++) {
    c.rotate(turn / 12);
    c.save();
    c.translate(0, 113);
    frame(c, 22, 39, [black, white, yellow], 3);
    c.restore();
  }
  rota(c, 70, green);
}

// Church lengths are brass inlays, not wayfinding labels. The porphyry disc
// from the first basilica is at the entrance, not repeated down the nave.
function nave(c: Brush) {
  c.translate(256, 4096);
  for (let i = 0; i < 8; i++) {
    c.translate(0, -256);
    frame(c, 256, 256, [grey, white, green, white], 9);
    for (let j = 0; j < 4; j++) {
      c.rotate(turn / 4);
      c.save();
      c.translate(164, 164);
      rota(c, 52, i % 2 ? yellow : green);
      c.restore();
      c.save();
      c.translate(0, 197);
      frame(c, 96, 22, [black, white, i % 2 ? red : grey], 4);
      c.restore();
    }
    if (!i) rota(c, 166, '#663039');
    else if (i % 2) {
      frame(c, 154, 154, [red, white, grey, white], 8);
      for (let j = 0; j < 4; j++) {
        c.rotate(turn / 4);
        c.save();
        c.translate(0, 103);
        rota(c, 55, red);
        c.restore();
      }
      rota(c, 103, yellow);
    } else {
      rota(c, 173, yellow);
      rota(c, 124, grey);
    }
    c.translate(0, -256);
  }
  c.font = 'bold 12px Georgia, serif';
  c.textAlign = 'center';
  for (const [length, name] of [
    [186.36, 'TEMPLVM VATICANVM'], [158.1, 'LONDINENSIS S. PAVLI FANVM'],
    [149.28, 'FLORENTINA METROPOLITANA'], [140.94, 'ECCLESIA SS. CORDIS JESV BRVXELLIS'],
    [139.14, 'SANCTVARIVM IMMACOLATAE CONCEPT. WASHINGTON'], [138.69, 'ECCLESIA CATHEDRALIS RHEMENSIS'],
    [134.94, 'PRIMARIVM TEMPLVM MEDIOLANENSE'], [132.54, 'BASILICA S. PETRONII BONONIAE'],
    [130, 'BASILICA METROP. B. M. V. PARISIEN'], [127.36, 'BASILICA S. PAVLI VIA OSTIENSI'],
    [124, 'ECCLESIA CATHEDRALIS S. VITI PRAGAE'], [122, 'PRIMATIALIS ECCLESIA TOLETANA'],
  ] as const) {
    const y = 3991 - (186.36 - length) * 4096 / 98;
    const line = `${name}  ✶  M. ${length.toFixed(2)}`;
    c.fillStyle = '#352514';
    c.fillText(line, 0, y + 1);
    c.fillStyle = '#d3aa60';
    c.fillText(line, 0, y);
  }
}

function windowPanes(c: Brush) {
  const sky = c.createLinearGradient(0, 0, 50, 512);
  sky.addColorStop(0, '#9dbbdb');
  sky.addColorStop(.54, '#f3f6f7');
  sky.addColorStop(1, '#f9ecd4');
  c.fillStyle = sky;
  c.fillRect(0, 0, 256, 512);
  c.fillStyle = '#2a2c30';
  for (let y = 0; y <= 512; y += 64) c.fillRect(0, y - 1.5, 256, 3);
  for (let x = 0; x <= 256; x += 64) c.fillRect(x - 1.5, 0, 3, 512);
}

const texts = {
  south: 'EGO ROGAVI PRO TE O PETRE VT NON DEFICIAT FIDES TVA · ET TV ALIQVANDO CONVERSVS CONFIRMA FRATRES TVOS',
  north: 'QVODCVMQVE LIGAVERIS SVPER TERRAM ERIT LIGATVM ET IN COELIS · ET QVODCVMQVE SOLVERIS SVPER TERRAM ERIT SOLVTVM ET IN COELIS',
  drum: 'TV ES PETRVS ET SVPER HANC PETRAM AEDIFICABO ECCLESIAM MEAM · ET TIBI DABO CLAVES REGNI CAELORVM ·',
  chair: 'O PASTOR ECCLESIAE TV OMNES CHRISTI PASCIS AGNOS ET OVES · ΣΥ ΒΟΣΚΕΙΣ ΤΑ ΑΡΝΙΑ ΚΑΙ ΤΑ ΠΡΟΒΑΤΑ ΤΟΥ ΧΡΙΣΤΟΥ',
  left: 'DICIT TER TIBI PETRE IESVS · DILIGIS ME',
  right: 'O PETRE DIXISTI · TV ES CHRISTVS FILIVS DEI VIVI',
  lantern: 'S · PETRI GLORIAE · SIXTVS · PP · V · A · MDXC · PONTIF · V ·',
  epitaph: 'GREGORIVS · XIIII · PONT · MAX ·',
};

export function inscription(geometry: THREE.BufferGeometry, name: keyof typeof texts) {
  const row = Object.keys(texts).indexOf(name), uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (row + .98 - uv.getY(i) * .96) / 8);
  return geometry;
}

function lettering(c: Brush) {
  for (const [name, line] of Object.entries(texts)) {
    const foil = c.createLinearGradient(0, 0, 0, 80);
    foil.addColorStop(0, '#a07236');
    foil.addColorStop(.24, '#e5bf7a');
    foil.addColorStop(1, '#dbac5f');
    const epitaph = name === 'epitaph';
    c.fillStyle = epitaph ? '#e3dbc9' : foil;
    c.fillRect(0, 0, 4096, 80);
    c.fillStyle = epitaph ? '#784c2c' : '#151b25';
    c.font = epitaph ? 'bold 57px Georgia, serif' : '74px Georgia, serif';
    c.textAlign = 'center';
    c.save();
    c.translate(2048, 0);
    c.scale((epitaph ? 3680 : 4040) / c.measureText(line).width, 1);
    c.fillText(line, 0, epitaph ? 60 : 65);
    c.restore();
    c.translate(0, 80);
  }
}

const paintings = [
  'Baptism of Christ / after Carlo Maratta', 'Presentation of the Virgin / after Giovanni Francesco Romanelli',
  'Immaculate Conception / after Pietro Bianchi', 'Transfiguration / Raphael', 'Crucifixion of Saint Peter / Guido Reni',
  'Pietà / Michelangelo', 'Martyrdom of Saint Sebastian / after Domenichino', 'Last Communion of Saint Jerome / Domenichino',
  'Martyrdom of Saint Erasmus / Nicolas Poussin', 'Burial of Saint Petronilla / Guercino',
];

const statuary = [
  'Saint Longinus / Gian Lorenzo Bernini', 'Saint Helena / Andrea Bolgi',
  'Saint Veronica / Francesco Mochi', 'Saint Andrew / François Duquesnoy',
  'Saint Peter of Alcántara', 'Saint Camillus de Lellis', 'Saint Ignatius of Loyola', 'Saint Francis of Paola',
  'Saint Teresa of Ávila', 'Saint Vincent de Paul', 'Saint Philip Neri', 'Saint Peter / attributed to Arnolfo di Cambio',
  'Saint Benedict / Antonio Montauti', 'Elijah / Agostino Cornacchini', 'Angel of the baldacchino', 'Pendentive angel',
  'Saint Ambrose and Saint Athanasius', 'Saint Augustine', 'Cathedra Petri / Bernini', 'Glory of the Holy Spirit / Bernini',
];

const ciborium = 'Tabernacle of the Blessed Sacrament / Gian Lorenzo Bernini, 1674';
const christina = 'Monument to Christina of Sweden / Carlo Fontana, 1702';

// The lens and the relief meshes use the same top-left atlas rectangles.
export const chapelSize: Vec2 = [2048, 1728];
export const chapelDetails = {
  pieta: [0, 0, 768, 768, 'Pietà / Michelangelo, 1499'],
  jasper: [0, 768, 384, 192, ''],
  alabaster: [0, 960, 384, 320, ''],
  trinity: [384, 768, 384, 512, 'Trinity / detail after Pietro da Cortona’s 1666 study'],
  angelLeft: [768, 0, 384, 448, 'Kneeling angel / Bernini’s workshop'],
  angelRight: [1152, 0, 384, 448, 'Kneeling angel / Gian Lorenzo Bernini'],
  peter: [768, 448, 384, 832, 'Saint Peter / attributed to Arnolfo di Cambio'],
  door: [1152, 448, 192, 512, ciborium],
  star: [1344, 448, 192, 256, ciborium],
  keys: [1344, 704, 192, 256, ciborium],
  christina: [1152, 960, 384, 320, christina],
  succour: [1536, 0, 512, 768, 'Our Lady of Succour / Gregorian Chapel'],
  brocade: [1536, 768, 256, 320, ''],
  pius: [1536, 1088, 192, 192, 'Pius IX / mosaic above the bronze Saint Peter'],
  risen: [1792, 768, 256, 256, 'Risen Christ / Bernini’s tabernacle'],
  scroll: [1792, 1024, 256, 128, christina],
  sun: [1792, 1152, 128, 128, ciborium],
  flowers: [1920, 1152, 128, 128, ''],
  leo: [0, 1280, 256, 448, 'Leo XII / Giuseppe de Fabris, 1836'],
  matilda: [256, 1280, 288, 448, 'Matilda of Canossa / Bernini and workshop'],
  innocent: [544, 1280, 288, 448, 'Innocent XII / Filippo della Valle, 1746'],
  gregory: [832, 1280, 384, 448, 'Gregory XIII / Camillo Rusconi, 1723'],
  amici: [1216, 1280, 352, 448, 'Gregory XVI / Luigi Amici, 1848–57'],
  tomb: [1568, 1280, 480, 192, 'Tomb of Saint John Paul II / Chapel of Saint Sebastian'],
  plinth: [1568, 1472, 320, 256, ''],
  shaft: [1888, 1472, 80, 256, ciborium],
  capital: [1968, 1472, 80, 128, ciborium],
  porphyry: [1968, 1600, 80, 128, ''],
} as const;

function artwork(high: boolean) {
  const manager = new THREE.LoadingManager();
  const ready = new Promise<void>((resolve, reject) => {
    manager.onLoad = resolve;
    manager.onError = url => reject(new Error(`Could not load basilica artwork: ${url}`));
  });
  const loader = new THREE.ImageLoader(manager);
  function plate(name: string, url: string, glow: number, relief = 0) {
    const map = new THREE.Texture<HTMLImageElement | HTMLCanvasElement>();
    loader.load(url, image => {
      if (high || image.width <= 512) map.image = image;
      else {
        const half = document.createElement('canvas');
        half.width = image.width / 2;
        half.height = image.height / 2;
        brush(half).drawImage(image, 0, 0, half.width, half.height);
        map.image = half;
      }
      map.needsUpdate = true;
    });
    map.name = name;
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = high ? 8 : 2;
    map.userData.caption = name;
    const material = new THREE.MeshStandardMaterial({ name, map, emissive: 0xfff1d8,
      emissiveMap: map, emissiveIntensity: glow, roughness: .61 });
    if (relief && high) {
      material.bumpMap = map;
      material.bumpScale = relief;
    }
    return material;
  }
  const vault = plate('Nave coffers / gilded stucco', coffers, .055, .035);
  vault.map!.wrapS = vault.map!.wrapT = THREE.RepeatWrapping;
  const heaven = plate('Cupola / mosaics after Cavalier d’Arpino', cupola, .24);
  heaven.map!.wrapS = THREE.RepeatWrapping;
  const tondi = plate('Four Evangelists / crossing mosaics', evangelists, .13);
  tondi.map!.userData.caption = ({ x, y }: THREE.Vector2) =>
    ['Mark', 'John', 'Matthew', 'Luke'][Math.floor(2 * x) + 2 * Math.floor(2 * (1 - y))] + ' / crossing mosaic';
  const altarpieces = plate('Side altars', altars, .22);
  altarpieces.map!.userData.caption = ({ x, y }: THREE.Vector2) => paintings[Math.floor(5 * x) + 5 * Math.floor(2 * (1 - y))];
  const shrines = plate('Right aisle chapels and monuments', chapels, .25);
  shrines.alphaTest = .42;
  shrines.side = THREE.DoubleSide;
  const details = Object.values(chapelDetails);
  shrines.map!.userData.caption = (uv: THREE.Vector2) => {
    const x = uv.x * chapelSize[0], y = (1 - uv.y) * chapelSize[1];
    return details.find(([u, v, w, h]) => x >= u && x < u + w && y >= v && y < v + h)?.[4] ?? '';
  };
  const panels = plate('Polychrome marble and reliefs', revetment, .085, .029);
  panels.map!.userData.caption = ({ x }: THREE.Vector2) => x < 768 / 1408 ? 'Papal medallions and putti / Bernini’s workshop' : '';
  const figures = plate('Nave and crossing sculpture', sculptures, .106);
  figures.alphaTest = .42;
  figures.side = THREE.DoubleSide;
  figures.map!.userData.caption = ({ x, y }: THREE.Vector2) => statuary[Math.floor(4 * x) + 4 * Math.floor(5 * (1 - y))];
  return { ready, vault, heaven, tondi, altarpieces, shrines, panels, figures, glory: plate('Cathedra Petri / Bernini', glory, 1.17) };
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
  function enamel(name: string, w: number, h: number, paint: (c: Brush) => void, glow: number, floor = false) {
    const tile = document.createElement('canvas');
    tile.width = s.high ? w : w / 2;
    tile.height = s.high ? h : h / 2;
    const c = brush(tile);
    c.scale(tile.width / w, tile.height / h);
    c.save();
    paint(c);
    c.restore();
    if (floor) {
      for (let i = 0; i < h * .36; i++) {
        c.strokeStyle = i % 3 ? '#47231619' : '#fff9d241';
        c.lineWidth = random() * 3;
        const x = random() * w, y = random() * h;
        c.beginPath();
        c.moveTo(x, y);
        for (let j = 1; j < 13; j++) c.lineTo(x + j * 8, y + j * 6 + random() * 13 + 9 * Math.sin(j));
        c.stroke();
      }
      c.globalAlpha = .38;
    }
    c.fillStyle = c.createPattern(grain, 'repeat')!;
    c.fillRect(0, 0, w, h);
    const map = new THREE.CanvasTexture(tile);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = s.high ? 8 : 2;
    const material = new THREE.MeshStandardMaterial({ name, map, emissive: 0xffefcb, emissiveMap: map,
      emissiveIntensity: glow, roughness: floor ? .31 : .68 });
    if (floor) material.userData.finish = 'marble';
    return material;
  }
  const glass = enamel('Clerestory glass', 256, 512, windowPanes, 2.22);
  glass.userData.noShadow = true;
  glass.side = THREE.DoubleSide;
  const text = enamel('Apostolic inscriptions', 4096, 640, lettering, .12);
  text.map!.userData.caption = ({ y }: THREE.Vector2) => y < .125 ? 'Monument to Gregory XIV / Prospero Bresciano' : '';
  return {
    ...artwork(s.high), glass,
    sectile: enamel('Siena, porphyry and verde antico', 768, 768, pavement, .015, true),
    nave: enamel('Rota Porphyretica and inlaid church lengths', 512, 4096, nave, .015, true),
    text,
    stone: s.finish('stone', '#c5beb2'), cream: s.finish('plaster', '#e9e3d6'), marble: s.finish('marble', '#ede9e2'),
    jasper: s.finish('granite', '#8b5749'), verde: s.finish('marble', '#41433d'),
    ochre: s.finish('marble', '#bf945b'), shade: s.finish('marble', '#69635d'), gold: s.finish('gold', '#d8ac57'),
    bronze: s.finish('bronze', '#44372d'),
    lead: s.finish('roof', '#647778'), seam: s.finish('roof', '#a9afa1'), roof: s.finish('roof'),
    ebony: s.finish('wood', '#3d3024'),
  };
}
