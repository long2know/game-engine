import * as THREE from 'three';
import { handPoint, phoneAngle } from './figures-clothing-hands';

// The holder's +X axis points out of the back. The long edge of the
// landscape display runs along +Y and its vertical axis along -Z.
const local = new THREE.Matrix4().makeRotationX(phoneAngle).setPosition(handPoint())
  .multiply(new THREE.Matrix4().makeBasis(
    new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0)));

export function cameraPhone(scene: THREE.Scene, high: boolean) {
  const camera = new THREE.PerspectiveCamera(49, 1.69, .066, high ? 128 : 79);
  camera.userData.rearView = true;
  const width = high ? 160 : 96;
  const target = new THREE.WebGLRenderTarget(width, Math.round(width / camera.aspect));
  const material = new THREE.ShaderMaterial({
    uniforms: { preview: { value: target.texture } },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: /* glsl */`
      varying vec2 vUv;
      uniform sampler2D preview;
      void main() {
        vec2 p = (vUv - .5) * vec2(2.08, 1.);
        float blur = max(.002, fwidth(p.x));
        vec3 c = texture2D(preview, vec2(.5) + p * vec2(.593, 1.)).rgb;
        c = mix(c * .86, vec3(.012, .016, .019), smoothstep(.81, .84, abs(p.x)));
        float shutter = 1. - smoothstep(.067, .081 + blur, length(p - vec2(.927, .0)));
        float dotLight = 1. - smoothstep(.021, .036 + blur, length(p - vec2(.918, .368)));
        vec2 grid = abs(abs(p) - vec2(.278, .1667));
        float thirds = 1. - smoothstep(.0, .007 + blur, min(grid.x, grid.y));
        c += vec3(.15 * thirds * step(abs(p.x), .821) + shutter) + vec3(.17, .91, .32) * dotLight;
        gl_FragColor = vec4(c + vec3(.021, .027, .033), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(.137, .066).translate(0, 0, .006), material);
  screen.name = 'Roma / mirino';
  screen.visible = false;
  screen.matrixAutoUpdate = false;
  screen.raycast = () => {};
  scene.add(screen);
  const frame = new THREE.Matrix4(), view = new THREE.Frustum();
  const toEye = new THREE.Vector3(), normal = new THREE.Vector3();
  let nearest = Infinity, subject = -1, previous = -1, last = -Infinity;

  function begin(eye: THREE.Camera) {
    eye.updateMatrixWorld();
    view.setFromProjectionMatrix(frame.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse));
    subject = -1;
    nearest = 3.1 ** 2;
  }

  function offer(id: number, hand: THREE.Matrix4, eye: THREE.Vector3) {
    frame.multiplyMatrices(hand, local);
    camera.position.setFromMatrixPosition(frame);
    toEye.subVectors(eye, camera.position);
    const d2 = toEye.lengthSq();
    if (d2 >= nearest || !view.containsPoint(camera.position) || normal.setFromMatrixColumn(frame, 2).dot(toEye) < .08) return;
    nearest = d2;
    subject = id;
    screen.matrix.copy(frame);
    screen.matrixWorldNeedsUpdate = true;
  }

  // Only one small, readable screen gets a live preview. Never sample
  // the target during its own draw, or recursively draw the water mirrors.
  function render(renderer: THREE.WebGLRenderer, tick: number, frozen: boolean) {
    screen.visible = subject !== -1;
    const redraw = subject !== previous || tick < last || tick - last >= (high ? 5 : 9) || frozen && tick !== last;
    previous = subject;
    if (!redraw || !screen.visible) return;
    last = tick;
    camera.position.setFromMatrixPosition(screen.matrix);
    camera.quaternion.setFromRotationMatrix(frame.extractRotation(screen.matrix));
    camera.translateX(-.063);
    camera.translateY(.023);
    camera.translateZ(-.012);
    const before = renderer.getRenderTarget(), shadows = renderer.shadowMap.needsUpdate;
    screen.visible = false;
    renderer.shadowMap.needsUpdate = false;
    try {
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
    } finally {
      renderer.setRenderTarget(before);
      renderer.shadowMap.needsUpdate = shadows;
      screen.visible = true;
    }
  }

  function dispose() {
    screen.removeFromParent();
    screen.geometry.dispose();
    material.dispose();
    target.dispose();
  }
  return { begin, offer, render, dispose };
}
