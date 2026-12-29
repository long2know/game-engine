import type { AthleteMode, PlayerPose, UniformStyle } from './players';
import { randomStream } from './stadium-art';

// Harbor, Mesa, surface roughness. Personal and positional overrides only
// change the dyes, not the material or the draw order.
export const dyes = {
  shirt: [0x083854, 0xfffefa, .84], yoke: [0x064e64, 0xf5f5ef, .8], shade: [0x041c37, 0x841d26, .81],
  stripe: [0x0de2cc, 0xec3520, .68], edge: [0xffbf41, 0x981624, .64], trim: [0xf8ffff, 0xe62f19, .7],
  pants: [0xdae6ea, 0xd82a1b, .74], piping: [0x073454, 0xfffaf3, .7], sock: [0x062a47, 0xfffcf6, .89],
  boot: [0x102337, 0xc42419, .48], glove: [0x12cbbb, 0xf5f5ef, .55], palm: [0xe9feff, 0xe33322, .67],
  shell: [0x03536a, 0xe72f17, .24], crest: [0x0ee1d2, 0xfffaf0, .29], cage: [0xe3f8fa, 0x4c151e, .34],
  visor: [0x103b55, 0x232836, .14], white: [0xf3f6f5, 0xf3f6f5, .6], chrome: [0xc1ccd2, 0xc1ccd2, .28],
  dark: [0x101623, 0x101623, .62], plate: [0x061932, 0xfffaf2, .45],
  tape: [0xf8f8ef, 0xfcfcf7, .79], cuff: [0x05233c, 0x9a2026, .78],
  hair: [0, 0, .71], skin: [0, 0, .62], left: [0, 0, .66], right: [0, 0, .66],
};
export type Dye = keyof typeof dyes;
export const inks = Object.keys(dyes) as Dye[];
type Palette = Partial<Record<Dye, number>>;

const pitch: Palette[] = [
  { shirt: 0x036277, yoke: 0x063c58, pants: 0x052940, piping: 0x15decc, sock: 0x07526b },
  { shirt: 0xfffefa, yoke: 0xc4211f, pants: 0xd82a1b, piping: 0xfff9f2, sock: 0xfffcf6 },
];
const goal: Palette[] = [
  { shirt: 0xffb723, yoke: 0xed7516, shade: 0x17233a, pants: 0xde6114, piping: 0x122741, sock: 0xffae21,
    stripe: 0x08223c, edge: 0xffedac, glove: 0xf8fbff, palm: 0x192c43, tape: 0x142435, cuff: 0x10dbd6 },
  { shirt: 0x6733a5, yoke: 0x462270, shade: 0x251636, pants: 0x311955, piping: 0xd2f61b, sock: 0x6031a0,
    stripe: 0xd4fb3a, edge: 0xf3f8fa, glove: 0xe0fe42, palm: 0xf6fff9, tape: 0x351558, cuff: 0xe7f92c },
];
const court: Palette[] = [
  { shirt: 0x063c55, shade: 0x051f37, pants: 0x062d46, piping: 0x0ca9aa, stripe: 0x20e5cf, edge: 0xffc346 },
  { shirt: 0xfffefa, shade: 0x9f1929, pants: 0xfffefa, piping: 0xe32822, stripe: 0xe32822, edge: 0x82152a },
];
const skins = [0x593325, 0x73412e, 0x895039, 0x9e5941, 0xb77750, 0xbd815e,
  0xce8a63, 0xd8966d, 0xe1a77c, 0xe8b18a, 0xf0bb97, 0xf1c4a5];
const hair = [0x171516, 0x221b1a, 0x281e19, 0x35241c, 0x493022, 0x69412c, 0x864f32, 0xb18a53];
const boots = [0x121722, 0xf9f8eb, 0x162433, 0xf6f8fc, 0xff6f1f, 0xd9f344, 0x1ac8ca, 0x238fe8];

export function outfit(id: number, { number, role, home }: PlayerPose, mode: AthleteMode, sport: UniformStyle = mode) {
  const soccer = mode === 'soccer', basketball = mode === 'basketball', unpadded = mode !== 'football';
  const team = home ? 0 : 1, keeper = soccer && role === 'GK';
  const key = Math.imul(id + 1, 0x9e3779b1) ^ Math.imul(number + 1, 0xc2b2ae3d) ^ team;
  const rand = randomStream(key), variation = () => 2 * rand() - 1;
  const seed = variation(), frame = variation(), build = variation(), lead = rand() < .5 ? -1 : 1;
  const line = role === 'OL' || role === 'DL';
  const strong = sport === 'rugby' ? (number <= 3 ? .86 : .44) : sport === 'hockey' ? .75 :
    basketball ? (role === 'C' ? 1 : role === 'PF' ? .75 : role === 'SF' ? .5 : role === 'SG' ? .25 : 0) :
    soccer ? (keeper ? .54 : role === 'DF' ? .37 : .1) :
    line ? 1 : role === 'LB' || role === 'TE' ? .66 : role === 'RB' ? .47 : role === 'QB' ? .26 : .1;
  // Bind units are yards. The unpadded figure stands a little over two
  // bind units tall; the soccer pitch and basketball court use metres.
  const height = basketball ? .916 + .132 * strong + .017 * seed
    : soccer ? .892 + .034 * seed + (keeper ? .046 : role === 'DF' ? .018 : role === 'MF' ? -.012 : 0)
    : 1 + .039 * seed + .03 * strong + (role === 'RB' ? -.044 : role === 'WR' ? .013 : 0);
  const width = (unpadded ? .824 + .09 * strong : .903 + .256 * strong) + .052 * frame;
  const depth = (unpadded ? .772 + .093 * strong : .898 + .29 * strong) + .058 * frame + .024 * build;
  const muscle = (unpadded ? .762 + .095 * strong : .893 + .257 * strong) + .048 * build + .022 * frame;
  const headScale = 1 - .024 * seed + (basketball ? -.028 - .071 * strong : .019 * strong);
  const faceWidth = headScale * (1 + .052 * variation() + .026 * frame);
  const cadence = 1 + .049 * variation(), swing = 1 + .11 * variation();
  const skin = skins[Math.floor(rand() * skins.length)];
  const hairColor = hair[Math.floor(rand() ** 1.55 * hair.length)];
  const cut = basketball ? (id * 3 + team) % 5 : Math.floor(rand() * 5);
  const tinted = !unpadded && rand() < (line ? .16 : .28);
  const colors: Palette = { skin, hair: hairColor, left: skin, right: skin };
  if (basketball) {
    Object.assign(colors, court[team]);
    colors.glove = colors.palm = skin;
    colors.tape = rand() < .4 ? dyes.white[team] : skin;
    colors.cuff = rand() < .44 ? colors.stripe : skin;
    if (rand() < .43) colors[lead < 0 ? 'left' : 'right'] = home ? dyes.shade[team] : dyes.white[team];
    colors.sock = rand() < .72 ? dyes.white[team] : dyes.dark[team];
    colors.boot = rand() < .35 ? colors.stripe : boots[Math.floor(rand() * 4)];
  } else if (soccer) {
    Object.assign(colors, (keeper ? goal : pitch)[team]);
    if (!keeper) {
      colors.glove = colors.palm = skin;
      colors.cuff = colors.tape = rand() < .31 ? dyes.white[team] : skin;
    }
  } else {
    const sleeve = rand() < .5 ? dyes.white[team] : dyes.shade[team];
    if (rand() < .32) colors.left = sleeve;
    if (rand() < .32) colors.right = sleeve;
    if (rand() < .33) colors.glove = dyes.shade[team];
    if (rand() < .25) colors.tape = dyes.stripe[team];
    if (rand() < .34) colors.cage = home ? 0x172537 : 0xf1e7da;
  }
  if (!basketball && (soccer || rand() < .55)) colors.boot = boots[Math.floor(rand() * (soccer ? boots.length : 4))];
  if (sport === 'baseball') {
    colors.pants = home ? 0xf3f0df : 0xbcc7d1;
    colors.piping = colors.left = colors.right = home ? 0x063853 : 0xa51f28;
    colors.sock = colors.piping;
    colors.boot = home ? 0x142035 : 0x98282c;
  } else if (sport === 'hockey') {
    colors.left = colors.right = colors.shirt ?? dyes.shirt[team];
    colors.glove = colors.palm = colors.boot = 0x132031;
    colors.pants = home ? 0x0f2a39 : 0xaa2026;
  } else if (sport === 'volleyball') {
    colors.left = colors.right = skin;
    colors.shirt = home ? 0x00767f : 0xfff6dc;
    colors.pants = home ? 0x042d43 : 0xd23040;
    colors.stripe = home ? 0xffce54 : 0xf04c32;
  } else if (sport === 'rugby') {
    colors.pants = home ? 0xe3e7e2 : 0xa81d2e;
    colors.stripe = home ? 0x23dec9 : 0xb90f28;
  } else if (sport === 'lacrosse') {
    colors.glove = home ? 0x22bdb1 : 0xd6232a;
    colors.palm = 0xe0e5ed;
  }
  return { id, number, role, home, team, keeper, key, colors, seed, lead, line, strong, height, width, depth,
    muscle, headScale, faceWidth, cadence, swing, cut, tinted };
}

export type Outfit = ReturnType<typeof outfit>;
