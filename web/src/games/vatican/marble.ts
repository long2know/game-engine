import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

// The three interiors share a datum. A single oblique render catches the real
// windows, bronze canopy and painted walls, without mirroring the piazza.
export function polishedFloor(scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
  const sheen = new Reflector(new THREE.PlaneGeometry(78, 137), {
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
          bool nave = p.x < 22.0 && p.y > -91.6;
          bool gallery = p.x > 42.0 && p.y < -12.0 && p.y > -136.8;
          bool passage = p.x >= 22.0 && p.x <= 42.0 && abs(p.y + 24.0) < 4.0;
          if (!nave && !gallery && !passage) discard;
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
          float polish = (p.y < -96.0 ? .63 : 1.0) * (.88 + .12 * scuff);
          float opacity = (.04 + .323 * fresnel) * weight * polish * edge;
          gl_FragColor = vec4(gloss, opacity * (1.0 - smoothstep(47.0, 70.0, distanceToEye)));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    },
  });
  sheen.name = 'Floor / reflected architecture';
  sheen.position.set(17, .016, -68.5);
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
    const falloff = 1 - THREE.MathUtils.smoothstep(camera.position.z, 0, 9);
    const tilt = 1 - THREE.MathUtils.smoothstep(camera.rotation.x, .36, .59);
    material.uniforms.weight.value = tilt * falloff;
    sheen.visible = tilt * falloff > .001;
  };
}
