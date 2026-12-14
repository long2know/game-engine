import * as THREE from 'three';
import { baths, bathWindows, gallery, galleryWindows, gardenDoors, southWindows, type Opening } from './heritage-layout';

// One linear transmission pattern is used by the glazing, sun, reflected highlights and shafts.
export function makeFanlight() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('Could not draw the leaded fanlights.');
  g.fillStyle = '#fffdf1';
  g.fillRect(0, 0, 512, 1024);
  g.strokeStyle = '#242b2b';
  g.lineWidth = 4;
  g.lineJoin = 'round';
  const pane = (pigment: string) => {
    g.closePath();
    g.fillStyle = pigment;
    g.fill();
    g.stroke();
  };
  g.save();
  g.translate(256, 256);
  const arch = Math.PI / 12;
  for (let i = 0; i < 12; i++) {
    const a = Math.PI + i * arch;
    for (const [inner, outer, pigment] of [
      [196, 243, i % 2 ? '#3699b7' : '#40b6ac'],
      [243, 256, '#f7c55d'],
    ] as const) {
      g.beginPath();
      g.arc(0, 0, outer, a, a + arch);
      g.arc(0, 0, inner, a + arch, a, true);
      pane(pigment);
    }
    g.save();
    g.rotate(a + arch / 2);
    g.beginPath();
    g.moveTo(35, 0);
    g.bezierCurveTo(94, -21, 161, -26, 195, 0);
    g.bezierCurveTo(161, 26, 94, 21, 35, 0);
    pane(i % 3 === 0 ? '#cb6849' : i % 3 === 1 ? '#f5c251' : '#61bbb1');
    g.restore();
  }
  g.beginPath();
  g.arc(0, 0, 54, Math.PI, 2 * Math.PI);
  pane('#318493');
  g.beginPath();
  g.arc(0, 0, 34, Math.PI, 2 * Math.PI);
  pane('#ffcf5d');
  g.restore();
  for (const x of [0, 479]) {
    g.fillStyle = '#72adb4';
    g.fillRect(x, 256, 33, 768);
    g.strokeRect(x, 256, 33, 768);
    for (let y = 280; y < 1024; y += 91) {
      g.beginPath();
      g.moveTo(x + 16, y - 19);
      g.lineTo(x + 30, y);
      g.lineTo(x + 16, y + 19);
      g.lineTo(x + 2, y);
      pane('#f1ba54');
    }
  }
  for (let i = 0; i < 8; i++) {
    const x = 32 + 56 * i;
    g.beginPath();
    g.rect(x, 256, 56, 46);
    pane(i % 2 ? '#96c9b9' : '#56abad');
    g.beginPath();
    g.arc(x + 28, 279, 10, 0, 2 * Math.PI);
    pane('#f3c361');
  }
  const map = new THREE.CanvasTexture(canvas);
  map.name = 'Heritage / leaded sunburst and tide border';
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export const paneGLSL = /* glsl */`
  // Scale each arch independently of the rectangular part of the opening.
  vec2 paneUV(vec2 p, vec4 bay, float rise) {
    float spring = bay.w - rise;
    float v = p.y < spring ? .75 * (p.y - bay.z) / (spring - bay.z)
                          : .75 + .25 * (p.y - spring) / rise;
    return vec2(.5 + .5 * (p.x - bay.x) / bay.y, v);
  }
`;

export function addFanlights(parent: THREE.Group, pane: THREE.Texture) {
  const material = new THREE.ShaderMaterial({
    name: 'Heritage / rolled glass', side: THREE.DoubleSide, forceSinglePass: true, transparent: true, depthWrite: false,
    uniforms: { pattern: { value: pane } },
    vertexShader: /* glsl */`
      varying vec2 vUV;
      varying vec3 vNormal, vEye;
      void main() {
        vUV = uv;
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalMatrix * normal;
        vEye = -view.xyz;
        gl_Position = projectionMatrix * view;
      }
    `,
    fragmentShader: /* glsl */`
      uniform sampler2D pattern;
      varying vec2 vUV;
      varying vec3 vNormal, vEye;
      void main() {
        vec2 fan = vec2(vUV.x * 2.0 - 1.0, max(0.0, (vUV.y - .75) * 4.0));
        if (dot(fan, fan) > 1.0) discard;
        vec3 pigment = texture2D(pattern, vUV).rgb;
        float edge = 1.0 - abs(dot(normalize(vNormal), normalize(vEye)));
        float lead = 1.0 - smoothstep(.022, .085, max(pigment.r, max(pigment.g, pigment.b)));
        float stained = 1.0 - smoothstep(.50, .85, min(pigment.r, min(pigment.g, pigment.b)));
        float film = .014 + .12 * edge * edge;
        vec3 color = mix(pigment * 1.75, vec3(.013, .018, .016), lead);
        gl_FragColor = vec4(color, mix(film, .83 + .16 * lead, stained));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  function panes(openings: Opening[], wall: number, south = false) {
    for (const { center, width, bottom, top, rise } of openings) {
      const sill = bottom || gardenDoors[south ? 1 : 0].height;
      const geometry = new THREE.PlaneGeometry(width, top - sill, 1, 2);
      const position = geometry.getAttribute('position'), uv = geometry.getAttribute('uv');
      for (let i = 0; i < position.count; i++) {
        if (uv.getY(i) === 0 && sill > bottom) uv.setY(i, .75 * (sill - bottom) / (top - rise - bottom));
        if (uv.getY(i) !== .5) continue;
        position.setY(i, .5 * (top - sill) - rise);
        uv.setY(i, .75);
      }
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(south ? center : wall + .055, (sill + top) / 2, south ? wall + .055 : center);
      mesh.rotation.y = south ? Math.PI : -Math.PI / 2;
      mesh.renderOrder = 1;
      parent.add(mesh);
    }
  }
  panes(galleryWindows, gallery.right);
  panes(bathWindows, baths.right);
  panes(southWindows, baths.far, true);
}
