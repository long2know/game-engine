import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export function createSurveyInstrument() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(48, 1, .035, 3);
  const mount = new THREE.Group();
  const shell = new THREE.MeshStandardMaterial({ color: '#b57b31', roughness: .48, metalness: .28 });
  const insulation = new THREE.MeshStandardMaterial({ color: '#293534', roughness: .83 });
  const lining = new THREE.MeshStandardMaterial({ color: '#777d72', roughness: .54, metalness: .55 });
  const screen = new THREE.MeshStandardMaterial({ color: '#17484a', emissive: '#4bd8c0', emissiveIntensity: .38, roughness: .29 });
  const charge = new THREE.MeshBasicMaterial({ color: '#8bf1d6' });
  const meter = new THREE.Group();

  function box(material: THREE.Material, size: [number, number, number], at: [number, number, number], bevel = .008) {
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(...size, 1, bevel), material);
    mesh.position.set(...at);
    mount.add(mesh);
    return mesh;
  }

  box(insulation, [.116, .14, .106], [.012, -.10, .018], .018).rotation.z = -.16;
  box(shell, [.19, .092, .19], [0, -.024, -.021], .018);
  box(insulation, [.196, .029, .167], [0, .027, -.015], .010);
  box(lining, [.14, .045, .035], [0, -.024, .077]);
  box(screen, [.076, .032, .007], [0, -.024, .096], .004);
  for (const x of [-.077, .077]) {
    box(lining, [.024, .053, .104], [x, -.014, -.145]);
    box(insulation, [.025, .049, .040], [x, -.006, -.194]);
    box(screen, [.012, .012, .050], [x, .019, -.175], .004);
  }
  for (let i = 0; i < 3; i++) {
    meter.add(box(charge, [.009, .014, .004], [.013 * (i - 1), -.024, .101], .001));
  }
  mount.add(meter);
  const hemisphere = new THREE.HemisphereLight('#a9c5c6', '#493e31', 1.05);
  const key = new THREE.DirectionalLight('#fff0d4', 2.15);
  key.position.set(1, 2, -.8);
  scene.add(mount, key, hemisphere);

  let aspect = 0;
  return {
    draw(renderer: THREE.WebGLRenderer, fieldOfView: THREE.PerspectiveCamera, seconds: number,
      sinceCast: number, crouched: boolean, reduced: boolean) {
      if (aspect !== fieldOfView.aspect) {
        aspect = fieldOfView.aspect;
        camera.aspect = aspect;
        camera.updateProjectionMatrix();
      }
      const kick = sinceCast < .33 && !reduced ? Math.sin(Math.PI * sinceCast / .33) ** 2 : 0;
      const drift = reduced ? 0 : .004 * Math.sin(seconds * 2.9);
      mount.position.set(Math.min(.35, .206 * aspect), -.215 + drift + .012 * Number(crouched), -.59 + .044 * kick);
      mount.rotation.set(-.37 + .16 * kick, .19, -.1 + drift);
      const ready = Math.min(1, sinceCast / .20);
      screen.emissiveIntensity = .30 + .55 * ready + Math.max(0, .09 - sinceCast) * 6;
      meter.children.forEach((lamp, i) => { lamp.visible = ready >= (i + 1) / 3; });

      const clear = renderer.autoClear;
      renderer.autoClear = false;
      try {
        renderer.clearDepth();
        renderer.render(scene, camera);
      } finally {
        renderer.autoClear = clear;
      }
    },
  };
}
