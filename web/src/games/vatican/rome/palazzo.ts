import { seed } from '../museums-paint';
import type { CommonSurfaces } from '../surfaces';

// Four ground-floor bays in the previously repeated half of the portoni atlas.
export const palazzo = { grille: 20, portal: 22, shutter: 23 };

export function paintPalazzo(g: CanvasRenderingContext2D, art: CommonSurfaces, doors: HTMLImageElement,
  shutters: HTMLCanvasElement) {
  const random = seed(1529);
  function rect(fill: string, x: number, y: number, w: number, h: number) {
    g.fillStyle = fill;
    g.fillRect(x, y, w, h);
  }
  for (let slot = palazzo.grille; slot <= palazzo.shutter; slot++) {
    g.save();
    g.translate((slot % 8) * 512, 2560);
    g.beginPath();
    g.rect(0, 0, 512, 512);
    g.clip();
    rect('#c9ad90', 0, 0, 512, 512);
    for (let y = 4; y < 355; y += 8) {
      for (let x = -random() * 42; x < 512; x += 43) {
        rect(random() < .5 ? '#522f2511' : '#ffe5c21a', x, y, 42, 7);
      }
    }
    // Long travertine blocks, with the cellar vent cut through the upper course.
    rect('#736051', 0, 355, 512, 157);
    for (let j = 0; j < 3; j++) {
      for (let x = -146 * (j % 2); x < 512; x += 256) {
        rect(['#ede4db', '#d7cdc3', '#e4d9ca'][Math.floor(random() * 3)], x + 1, 356 + j * 51, 255, 50);
        rect('#fff3d76e', x, 356 + j * 51, 256, 1);
      }
    }
    if (slot === palazzo.portal) {
      rect('#675443', 115, 27, 282, 485);
      rect('#d6c6ad', 122, 21, 268, 491);
      g.drawImage(doors, 62, 17, 390, 729, 128, 27, 256, 485);
      for (const x of [113, 376]) {
        rect('#c4b29c', x, 390, 23, 122);
        rect('#f3dfbe', x, 387, 23, 5);
      }
    } else {
      const x = slot === palazzo.grille + 1 ? 195 : 208;
      rect('#f4e9d9', x - 3, 365, 104, 60);
      rect('#513e32', x - 2, 366, 101, 57);
      rect('#171714', x, 368, 96, 52);
      for (let j = 0; j < 4; j++) {
        rect('#35302d', x, 375 + 12 * j, 96, 4);
        rect('#7d7261', x, 375 + 12 * j, 96, 1);
      }
      for (const u of [x + 17, x + 78]) rect('#4e463f', u, 367, 3, 54);
      if (slot === palazzo.shutter) {
        g.drawImage(shutters, 0, 0, 256, 384, 103, 14, 306, 346);
      } else {
        rect('#53332187', 151, 48, 213, 268);
        rect('#dfc9ae', 157, 44, 198, 258);
        rect('#a6907b', 166, 56, 180, 241);
        rect('#f1dcc0', 168, 58, 176, 237);
        rect('#504339', 172, 61, 168, 230);
        rect('#161819', 180, 67, 155, 217);
        g.save();
        g.beginPath();
        g.rect(178, 64, 158, 223);
        g.clip();
        for (const side of [-1, 1]) {
          g.beginPath();
          for (let u = 24; u < 502; u += 15) {
            g.moveTo(u, 64);
            g.lineTo(u + side * 120, 290);
          }
          g.lineWidth = 2.3;
          g.strokeStyle = side > 0 ? '#46413b' : '#635e53';
          g.stroke();
        }
        g.restore();
        rect('#eedcc2', 146, 300, 220, 10);
        for (const u of [159, 331]) rect('#aa947f', u, 310, 22, 14);
      }
    }
    for (let i = 0; i < 90; i++) {
      const x = random() * 512;
      rect('#51382719', x, 512, 1 + random() * 6, -random() * 119);
      rect('#402f1d0f', x, 0, 2 + random() * 9, random() * 87);
    }
    g.globalCompositeOperation = 'overlay';
    g.globalAlpha = .63;
    g.drawImage(art.plaster.image, random() * 256, random() * 256, 756, 756, 0, 0, 512, 512);
    g.globalAlpha = .54;
    g.drawImage(art.crystal.image, 0, 0, 512, 512);
    g.restore();
  }
}
