import * as THREE from 'three';
import { canvas, print, randomStream } from '../football/stadium-art';
import { ink } from '../sideline/field';

export function rugbyBall(scene: THREE.Scene, low: boolean) {
  const ctx = canvas(512, 512), rand = randomStream(173);
  ctx.fillStyle = '#fffdf6';
  ctx.fillRect(0, 0, 512, 512);
  ctx.font = 'italic 900 40px sans-serif';
  for (let i = 0; i < 4; i++) {
    ctx.setTransform(1, 0, 0, 1, 128 * i, 0);
    ctx.fillStyle = '#15374a';
    ctx.fillRect(0, 0, 3, 512);
    ctx.fillText('7s', 36, 267, 62);
    for (const side of [-1, 1]) {
      ctx.save();
      if (side < 0) ctx.transform(-1, 0, 0, -1, 128, 512);
      ctx.fillStyle = '#064a62';
      ctx.fill(new Path2D('M4 0H127V65Q31 105 8 232Q-2 128 4 0'));
      ctx.fillStyle = i % 2 ? '#00c1b3' : '#ff721c';
      ctx.fill(new Path2D('M5 24H127V56Q32 103 9 158Q14 75 5 24'));
      ctx.fillStyle = '#f9c41a';
      ctx.fill(new Path2D('M4 0H127V17H4Z'));
      ctx.restore();
    }
    ctx.fillStyle = '#1e24323a';
    for (let j = 0; j < 2800; j++) ctx.fillRect(rand() * 128, rand() * 512, 1.5, 1.5);
  }
  const profile: THREE.Vector2[] = [];
  for (let i = -14; i <= 14; i++) {
    const t = i / 14;
    profile.push(new THREE.Vector2(.113 * (1 - t * t) ** .594, .178 * t));
  }
  const leather = print(ctx, 2);
  leather.wrapS = THREE.RepeatWrapping;
  const mesh = new THREE.Mesh(new THREE.LatheGeometry(profile, low ? 16 : 28).rotateZ(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: leather, roughness: .42, bumpMap: low ? null : leather, bumpScale: .0015 }));
  mesh.castShadow = mesh.receiveShadow = !low;
  const brush = canvas(64, 64), falloff = brush.createRadialGradient(32, 32, 0, 32, 32, 32);
  falloff.addColorStop(0, '#ffffff');
  falloff.addColorStop(.54, '#ffffffb0');
  falloff.addColorStop(1, '#ffffff00');
  brush.fillStyle = falloff;
  brush.fillRect(0, 0, 64, 64);
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(.61, .44).rotateX(-Math.PI / 2), ink(0x0e201d, .68));
  contact.material.map = print(brush);
  scene.add(mesh, contact);
  return {
    mesh,
    shadow() {
      const { x, y, z } = mesh.position;
      contact.position.set(x, .021, z);
      contact.rotation.y = mesh.rotation.y;
      contact.material.opacity = .79 / (1 + y);
      contact.scale.setScalar(1 + y * .28);
    },
  };
}

export function scrumCaps(scene: THREE.Scene, low: boolean) {
  const ctx = canvas(256, 128);
  ctx.fillStyle = '#404048';
  ctx.fillRect(0, 0, 256, 128);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 8; x++) {
    ctx.beginPath();
    ctx.roundRect(32 * x + 1, 32 * y + 1, 30, 30, 7);
    ctx.fillStyle = '#eaeaea';
    ctx.fill();
    ctx.strokeStyle = '#aaadb3';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  const domes = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 8, 0, 2 * Math.PI, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: print(ctx), roughness: .89 }), 4);
  const pads = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 6), new THREE.MeshLambertMaterial(), 8);
  const basis = new THREE.Matrix4(), matrix = new THREE.Matrix4(), tint = new THREE.Color();
  const crown = new THREE.Vector3(.132, .153, .117), ear = new THREE.Vector3(.066, .078, .024);
  for (const part of [domes, pads]) {
    part.castShadow = !low;
    part.frustumCulled = false;
    part.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(part);
  }
  let index = 0;
  return {
    wear(head: THREE.Vector3, yaw: number, home: boolean) {
      basis.makeRotationY(-yaw).setPosition(head);
      tint.setHex(home ? 0x17283c : 0xb42024);
      domes.setMatrixAt(index, matrix.makeTranslation(-.006, .018, 0).scale(crown).premultiply(basis));
      domes.setColorAt(index, tint);
      for (let i = 0; i < 2; i++) {
        pads.setMatrixAt(index * 2 + i, matrix.makeTranslation(-.024, -.017, i ? .094 : -.094).scale(ear).premultiply(basis));
        pads.setColorAt(index * 2 + i, tint);
      }
      index++;
    },
    finish() {
      domes.count = index;
      pads.count = 2 * index;
      domes.instanceMatrix.needsUpdate = pads.instanceMatrix.needsUpdate = true;
      index = 0;
    },
  };
}
