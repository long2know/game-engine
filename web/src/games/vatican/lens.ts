import * as THREE from 'three';

// Resolve the lens after shading, so that the shadows of an out-of-focus
// object cannot leave a sharp outline on the pavement.
export function lens(image: THREE.Texture, depth: THREE.DepthTexture,
  scale: THREE.Vector2, clip: THREE.Vector2, px: THREE.Vector2) {
  const closeFocus = { value: true };
  const material = new THREE.ShaderMaterial({
    name: 'Rome / photographic response', dithering: true, depthTest: false, depthWrite: false,
    uniforms: {
      image: { value: image }, depth: { value: depth }, closeFocus,
      scale: { value: scale }, clip: { value: clip }, px: { value: px },
    },
    vertexShader: /* glsl */`
      uniform highp sampler2D depth;
      uniform vec2 clip;
      uniform bool closeFocus;
      varying vec2 vUv;
      varying float focus;
      float inverseDepth(vec2 uv) {
        return (clip.y - textureLod(depth, uv, .0).x) / clip.x;
      }
      void main() {
        vUv = uv;
        // Sample the median in dioptres once per corner, not once per pixel.
        float a = inverseDepth(vec2(.47, .5));
        float b = inverseDepth(vec2(.53, .5));
        float d = clamp(inverseDepth(vec2(.5)), min(a, b), max(a, b));
        focus = closeFocus ? min(1.65, d) * smoothstep(.41, .92, d) : .0;
        gl_Position = vec4(position.xy, .0, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      #include <common>
      #include <dithering_pars_fragment>
      uniform sampler2D image, depth;
      uniform vec2 scale, clip, px;
      varying vec2 vUv;
      varying float focus;

      float separation(vec2 uv) {
        return focus - (clip.y - texture2D(depth, uv).x) / clip.x;
      }
      vec3 develop(vec3 centre) {
        // Thin lens, 24 mm sensor height. Reject taps crossing the subject
        // and keep foreground objects and normal street views sharp.
        float radius = min(5., .024 / (8. * 2.35 * scale.y * scale.y * px.y) * separation(vUv));
        if (radius <= .56) return centre;
        vec2 dir = vec2(.91, .4146);
        vec3 sum = centre;
        float total = 1.;
        for (int i = 0; i < 16; ++i) {
          float ring = sqrt((float(i) + .5) / 16.);
          vec2 uv = vUv + dir * px * radius * ring;
          float weight = smoothstep(.0, .26, separation(uv));
          sum += texture2D(image, uv).rgb * weight;
          total += weight;
          dir = mat2(-.73737, .67549, -.67549, -.73737) * dir;
        }
        return mix(centre, sum / total, smoothstep(.56, 1.43, radius));
      }
      void main() {
        vec3 color = develop(texture2D(image, vUv).rgb);
        vec3 lit = vec3(.0);
        for (int i = 0; i < 3; i++) {
          vec2 blur = px * (1.65 + float(i * i) * 2.13);
          vec3 halo = texture2D(image, vUv + blur).rgb + texture2D(image, vUv - blur).rgb
            + texture2D(image, vUv + vec2(-blur.x, blur.y)).rgb + texture2D(image, vUv + vec2(blur.x, -blur.y)).rgb;
          lit += clamp(.25 * halo - .84, .0, 3.2) * (.021 - .005 * float(i));
        }
        vec2 edge = vUv - .5;
        float luminance = dot(color, vec3(.2126, .7152, .0722));
        color = mix(vec3(luminance), color, .94);
        color *= mix(vec3(.97, 1.015, 1.077), vec3(1.039, 1.013, .971), smoothstep(.04, .84, luminance));
        color = (color + lit + vec3(.0034, .004, .0048)) * (1. - .34 * dot(edge, edge));
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }
    `,
  });
  return { material, closeFocus };
}
