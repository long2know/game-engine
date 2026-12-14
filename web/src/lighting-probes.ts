import { Color, Data3DTexture, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import type { RenderContext, SceneFile } from './scene';

type ProbeGrid = SceneFile['sky']['probes'];
const probeVertex = /* glsl */ `
  vec4 w1ProbePoint = vec4(transformed, 1.0);
  #ifdef USE_BATCHING
    w1ProbePoint = batchingMatrix * w1ProbePoint;
  #endif
  #ifdef USE_INSTANCING
    w1ProbePoint = instanceMatrix * w1ProbePoint;
  #endif
  w1ProbePosition = (modelMatrix * w1ProbePoint).xyz;
`;
const probeFragment = /* glsl */ `
  uniform highp sampler3D w1Probes;
  uniform vec3 w1SkyTint, w1ProbeMin, w1ProbeInverseSpan, w1ProbeSize;
  uniform float w1Bounce;
  varying vec3 w1ProbePosition;

  vec4 w1AxisProbe(vec3 cell, float axis) {
    return texture(w1Probes, vec3(cell.xy, (axis + cell.z) / 6.0));
  }

  vec3 w1ProbeIrradiance(vec3 direction) {
    vec3 n = normalize(direction);
    vec3 p = (w1ProbePosition - w1ProbeMin) * w1ProbeInverseSpan;
    vec3 outside = max(-p, p - 1.0);
    float fade = 1.0 - smoothstep(0.0, .13, max(outside.x, max(outside.y, outside.z)));
    vec3 cell = (clamp(p, 0.0, 1.0) * (w1ProbeSize - 1.0) + .5) / w1ProbeSize;
    vec4 sampleLight = n.x * n.x * w1AxisProbe(cell, n.x < 0.0 ? 1.0 : 0.0)
                     + n.y * n.y * w1AxisProbe(cell, n.y < 0.0 ? 3.0 : 2.0)
                     + n.z * n.z * w1AxisProbe(cell, n.z < 0.0 ? 5.0 : 4.0);
    return fade * (w1Bounce * sampleLight.rgb + w1SkyTint * sampleLight.a);
  }
`;

export function bindRoomLighting(
  ctx: RenderContext, grid: ProbeGrid, tint: Color, blue: Data3DTexture, red: Data3DTexture,
) {
  const sampler = { value: blue };
  const bounce = { value: 1 };
  const skyTint = { value: tint };
  const min = { value: new Vector3(...grid.min) };
  const inverseSpan = { value: new Vector3(...grid.max).sub(min.value) };
  inverseSpan.value.set(1 / inverseSpan.value.x, 1 / inverseSpan.value.y, 1 / inverseSpan.value.z);
  const size = { value: new Vector3(...grid.size) };
  const installed = new Set<MeshStandardMaterial>();

  function install(material: MeshStandardMaterial) {
    if (installed.has(material)) return;
    installed.add(material);
    const baked = material.lightMap !== null;
    const glossy = material.roughness < .7;
    const previous = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => `${key}/w1-${baked ? 'atlas' : 'probes'}-${glossy ? 'glossy' : 'matte'}`;
    material.onBeforeCompile = function (shader, renderer) {
      previous.call(this, shader, renderer);
      shader.uniforms.w1SkyTint = skyTint;
      if (!baked || glossy) {
        shader.uniforms.w1Probes = sampler;
        shader.uniforms.w1Bounce = bounce;
        shader.uniforms.w1ProbeMin = min;
        shader.uniforms.w1ProbeInverseSpan = inverseSpan;
        shader.uniforms.w1ProbeSize = size;
        shader.vertexShader = `varying vec3 w1ProbePosition;\n${shader.vertexShader}`
          .replace('#include <project_vertex>', `#include <project_vertex>\n${probeVertex}`);
      }
      const diffuse = baked ? 'w1SkyTint * lightMapTexel.a' :
        'w1ProbeIrradiance(inverseTransformDirection(normal, viewMatrix))';
      // The ambient cube has low angular resolution: use it only for broad specular response.
      const specular = glossy ? `
        vec3 w1Mirror = normalize(mix(reflect(-geometryViewDir, normal), normal, pow2(material.roughness)));
        radiance += RECIPROCAL_PI * w1ProbeIrradiance(inverseTransformDirection(w1Mirror, viewMatrix));
      ` : '';
      shader.fragmentShader = `${!baked || glossy ? probeFragment : 'uniform vec3 w1SkyTint;\n'}${shader.fragmentShader}`
        .replace('#include <lights_fragment_maps>', `
          #include <lights_fragment_maps>
          irradiance += ${diffuse};
          ${specular}
        `);
    };
    material.needsUpdate = true;
  }

  return {
    install() {
      ctx.world.traverse(node => {
        if (!(node instanceof Mesh)) return;
        const materials = Array.isArray(node.material) ? node.material : [node.material];
        for (const material of materials)
          if (material instanceof MeshStandardMaterial) install(material);
      });
    },
    update(variant: 'blue' | 'red', gi: boolean) {
      sampler.value = variant === 'blue' ? blue : red;
      bounce.value = Number(gi);
    },
  };
}
