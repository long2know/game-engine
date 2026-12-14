import * as THREE from 'three';

export function makePoolRoundel() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('Could not draw the Cypress Baths roundel.');
  const jade = '#347b73', deep = '#224756', sand = '#e6d3a0', brass = '#d9a553', shell = '#d2d9bf';
  const turn = 2 * Math.PI;
  g.translate(512, 512);
  const disc = (r: number, pigment: string) => {
    g.fillStyle = pigment;
    g.beginPath();
    g.arc(0, 0, r, 0, turn);
    g.fill();
  };
  disc(512, deep);
  disc(493, brass);
  disc(483, jade);
  disc(424, sand);
  disc(412, deep);
  disc(397, '#75a59a');
  for (let i = 0; i < 36; i++) {
    g.rotate(turn / 36);
    g.fillStyle = i % 4 ? sand : '#c57446';
    g.beginPath();
    g.moveTo(430, 0);
    g.quadraticCurveTo(456, 22, 457, 38);
    g.quadraticCurveTo(477, 18, 477, 0);
    g.quadraticCurveTo(456, -23, 451, -38);
    g.quadraticCurveTo(430, -23, 430, 0);
    g.fill();
  }
  g.strokeStyle = deep;
  g.lineWidth = 8;
  for (let i = 0; i < 3; i++) {
    g.rotate(turn / 3);
    g.fillStyle = i ? shell : '#db8352';
    g.beginPath();
    g.moveTo(155, -213);
    g.bezierCurveTo(219, -206, 249, -145, 290, -50);
    g.quadraticCurveTo(350, -6, 354, 57);
    g.quadraticCurveTo(318, 32, 309, 34);
    g.bezierCurveTo(313, 120, 277, 169, 236, 206);
    g.quadraticCurveTo(238, 267, 164, 311);
    g.lineTo(178, 238);
    g.lineTo(117, 232);
    g.quadraticCurveTo(169, 181, 214, 182);
    g.bezierCurveTo(239, 129, 228, 55, 212, 11);
    g.quadraticCurveTo(177, 32, 154, 40);
    g.quadraticCurveTo(160, -10, 188, -63);
    g.bezierCurveTo(151, -105, 127, -167, 155, -213);
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(169, -108);
    g.quadraticCurveTo(217, -114, 233, -146);
    g.moveTo(241, -55);
    g.bezierCurveTo(282, 26, 292, 102, 228, 197);
    g.stroke();
    g.save();
    g.translate(187, -164);
    disc(15, deep);
    disc(6, brass);
    g.restore();
  }
  disc(151, sand);
  disc(130, deep);
  for (let i = 0; i < 9; i++) {
    g.rotate(turn / 9);
    g.beginPath();
    g.moveTo(28, 0);
    g.quadraticCurveTo(96, -43, 119, 0);
    g.quadraticCurveTo(96, 43, 28, 0);
    g.fillStyle = i % 3 ? jade : sand;
    g.fill();
  }
  disc(42, brass);
  disc(20, deep);
  const texture = new THREE.CanvasTexture(canvas);
  texture.name = 'Cypress Baths / three river fish';
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
