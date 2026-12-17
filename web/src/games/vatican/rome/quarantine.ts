import * as THREE from 'three';
import { DressingBatch } from '../../../dressing-geometry';
import { position, type Studio } from '../art';
import { sheet } from '../basilica-masonry';
import { seed } from '../museums-paint';
import { shopRows } from '../piazza-shopfronts';
import { plaque, sides } from '../piazza-stone';
import { bayLength } from './curbs';

function notice() {
  const random = seed(518);
  const material = plaque('Borgo / zona rossa', 1024, 168, g => {
    g.fillStyle = '#c4b894';
    g.fillRect(0, 0, 1024, 168);
    g.fillStyle = '#822514';
    g.fillRect(0, 12, 1024, 130);
    g.fillStyle = '#f4e6bb';
    g.textAlign = 'center';
    g.font = 'bold 104px sans-serif';
    g.fillText('ZONA ROSSA', 512, 114, 687);
    for (const x of [-11, 892]) for (let i = 0; i < 3; i++) {
      const u = x + 41 * i;
      g.beginPath();
      g.moveTo(u, 130); g.lineTo(u + 33, 25); g.lineTo(u + 54, 25); g.lineTo(u + 21, 130); g.fill();
    }
    for (let i = 0; i < 1470; i++) {
      g.fillStyle = random() < .5 ? '#21171037' : '#dccdad4f';
      g.fillRect(random() * 1024, random() * 168, 1 + random() * 21, 1 + 2 * random());
    }
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = '#000';
    for (let i = 0; i < 79; i++) {
      const x = random() * 1024;
      g.beginPath();
      g.moveTo(x, 168); g.lineTo(x + 12, 164 - 87 * random() ** 8);
      g.lineTo(x + 5 + random() * 10, 168); g.closePath();
      g.fill();
    }
  });
  material.side = THREE.DoubleSide;
  material.emissiveMap = material.map;
  material.emissive.setHex(0x775e4f);
  return material;
}

export function quarantine(s: Studio) {
  const { root } = position(s, [0, 0, 0]);
  root.visible = false;
  root.userData.cameraIgnore = true;
  const b = new DressingBatch(), random = seed(462);
  const board = plaque('Borgo / assi', 512, 64, g => {
    g.fillStyle = '#907055';
    g.fillRect(0, 0, 512, 64);
    for (let i = 0; i < 232; i++) {
      g.fillStyle = random() < .5 ? '#2c211e70' : '#b499783f';
      g.fillRect(random() * 612 - 100, random() * 64, 6 + 181 * random(), .43 + random() * 1.31);
    }
    for (const x of [17, 495]) for (const y of [14, 47]) {
      g.fillStyle = '#302521'; g.fillRect(x, y, 4, 5);
    }
  });
  board.userData.finish = 'wood';
  for (const side of sides) for (const { p, yaw, width, units } of shopRows(side)) {
    const bay = width / units;
    for (let i = 0; i < units; i++) {
      if (random() < .38) continue;
      const x = bay * (i + .5) - width / 2;
      for (let j = 0; j < 5; j++) {
        if (random() < .19) continue;
        const plank = new THREE.BoxGeometry(bay - .27 - .13 * random(), .17 + .11 * random(), .066);
        const tilt = (random() - .5) * (j === 4 ? .93 : .174);
        b.add(board, plank.rotateZ(tilt).rotateY(yaw), p(x, j === 4 ? 1.42 : .64 + j * .49, j === 4 ? .14 : .069));
      }
    }
  }
  // The two existing obelisk lamps carry the cable. The cloth follows the
  // same bowed line at the seam and hangs free along the torn lower edge.
  const z = 302 + bayLength, cable = s.finish('bronze', '#252323');
  const height = (x: number) => 7.03 + 2.38 * (x / 14.22) ** 2;
  const path = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-14.22, 9.41, z),
    new THREE.Vector3(0, 4.65, z), new THREE.Vector3(14.22, 9.41, z));
  b.add(cable, new THREE.TubeGeometry(path, 32, .033, 5));
  const banner = notice();
  banner.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', /* glsl */`
      vec2 faceUV = vec2(gl_FrontFacing ? vMapUv.x : 1. - vMapUv.x, vMapUv.y);
      diffuseColor *= texture2D(map, faceUV);
    `).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= texture2D(emissiveMap, faceUV).rgb;');
  };
  b.add(banner, sheet(64, 5, (u, v) => {
    const x = 8.31 - 10.74 * u, fold = Math.sin(37 * u + .42 * v) + .47 * Math.sin(63 * u);
    return [x, height(x) - (1.72 + .063 * fold) * (1 - v), z - (.17 + .11 * fold) * (1 - v)];
  }));
  b.finish(root, 'Roma / quarantena');
  root.traverse(node => { if (node instanceof THREE.Mesh) node.raycast = () => {}; });
  return root;
}
