import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { chapel, level, portico, wing } from './route';

// Keep a single planar pass, aligned only with the floor occupied by the eye.
export function polishedFloor(scene: THREE.Group, camera: THREE.PerspectiveCamera) {
  const sheen = new Reflector(new THREE.PlaneGeometry(308, 216), {
    textureWidth: 640, textureHeight: 360, clipBias: .0003, multisample: 0,
    shader: {
      name: 'Polished marble / grazing reflections',
      uniforms: {
        tDiffuse: { value: null }, color: { value: null }, textureMatrix: { value: null }, weight: { value: 1 },
      },
      vertexShader: /* glsl */`
        uniform mat4 textureMatrix;
        varying vec4 imagePoint;
        varying vec3 floorPoint;
        void main() {
          imagePoint = textureMatrix * vec4(position, 1.0);
          vec4 p = modelMatrix * vec4(position, 1.0);
          floorPoint = p.xyz;
          gl_Position = projectionMatrix * viewMatrix * p;
        }
      `,
      fragmentShader: /* glsl */`
        varying vec4 imagePoint;
        varying vec3 floorPoint;
        uniform sampler2D tDiffuse;
        uniform float weight;
        void main() {
          vec2 p = floorPoint.xz;
          bool nave = abs(p.x) < 44.0 && p.y > -183.2 && p.y < .0;
          bool atrium = abs(p.x) < 35.5 && p.y >= .0 && p.y < ${portico}.0;
          bool chapel = p.y < ${chapel.door}.0 && p.y > -51.2 && abs(p.x - ${chapel.axis}.0) < 6.44;
          bool gallery = abs(p.y - ${wing.axis}.0) < 3.0 && p.x >= ${wing.south}.0 && p.x < ${wing.candelabra}.0;
          if (floorPoint.y < 1.0 ? !(nave || atrium) : !gallery && !(chapel && floorPoint.y < 8.0)) discard;
          vec3 view = cameraPosition - floorPoint;
          float distanceToEye = length(view);
          vec2 uv = imagePoint.xy / max(.001, imagePoint.w);
          float fresnel = pow(1.0 - clamp(view.y / distanceToEye, .0, 1.0), 4.9);
          vec2 inset = min(uv, 1.0 - uv);
          float edge = smoothstep(.0, .036, min(inset.x, inset.y));
          float scuff = .5 + .5 * sin(p.x * 3.47 + sin(p.y * 6.14) + 2.3 * cos(.89 * p.y - p.x));
          vec2 stretch = vec2(.0009, .0081) * (.73 + scuff);
          float blur = 1.72 + .62 * scuff;
          vec3 gloss = textureLod(tDiffuse, uv, blur).rgb * .4;
          gloss += textureLod(tDiffuse, uv + stretch, blur).rgb * .3;
          gloss += textureLod(tDiffuse, uv - stretch, blur).rgb * .3;
          float polish = (chapel ? .63 : 1.0) * (.88 + .12 * scuff);
          float opacity = (.04 + .323 * fresnel) * weight * polish * edge;
          gl_FragColor = vec4(gloss, opacity * (1.0 - smoothstep(47.0, 70.0, distanceToEye)));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    },
  });
  sheen.name = 'Floor / reflected architecture';
  sheen.rotation.x = -Math.PI / 2;
  const material = sheen.material as THREE.ShaderMaterial;
  material.transparent = true;
  material.depthWrite = false;
  sheen.renderOrder = -2;
  const image = sheen.getRenderTarget().texture;
  image.generateMipmaps = true;
  image.minFilter = THREE.LinearMipmapLinearFilter;
  scene.add(sheen);
  return () => {
    const { x, y, z } = camera.position;
    const church = x < 60;
    const inChapel = Math.abs(x - chapel.axis) < 6.6 && z < chapel.door;
    const inGallery = x >= wing.south && x <= wing.candelabra && Math.abs(z - wing.axis) < 3.5;
    const base = church ? 0 : inGallery && y > level.second ? level.second : level.first;
    sheen.position.set(church ? 0 : inChapel ? chapel.axis : (wing.south + wing.candelabra) / 2,
      base + .016, church ? portico - 108 : wing.axis);
    const falloff = church ? 1 - THREE.MathUtils.smoothstep(z, portico, portico + 7)
      : inChapel || inGallery ? 1 : 0;
    const tilt = 1 - THREE.MathUtils.smoothstep(camera.rotation.x, .36, .59);
    material.uniforms.weight.value = tilt * falloff;
    sheen.visible = tilt * falloff > .001;
  };
}
