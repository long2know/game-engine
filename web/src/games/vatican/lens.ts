import * as THREE from 'three';

const edges = /* glsl */`
  float luma(vec3 c) {
    return dot(c, vec3(.2126, .7152, .0722));
  }
  // Smooth along a silhouette. A general blur here loses thread,
  // eyelash and lettering detail before the edge stops shimmering.
  vec3 resolveEdge(vec3 centre, float threshold) {
    vec2 d = px * .635;
    float a = luma(texture2D(image, vUv + d).rgb);
    float b = luma(texture2D(image, vUv - d).rgb);
    float c = luma(texture2D(image, vUv + vec2(d.x, -d.y)).rgb);
    float e = luma(texture2D(image, vUv + vec2(-d.x, d.y)).rgb);
    vec2 slope = vec2(a - b + c - e, a - b + e - c);
    float span = max(abs(slope.x), abs(slope.y));
    float contrast = span / (.092 + a + b + c + e);
    if (contrast < threshold) return centre;
    vec2 edge = vec2(slope.y, -slope.x) * px * (.81 / span);
    vec3 along = .5 * (texture2D(image, vUv + edge).rgb + texture2D(image, vUv - edge).rgb);
    return mix(centre, along, .8 * smoothstep(threshold, 3.1 * threshold, contrast));
  }
`;

// Low has neither MSAA nor the HDR passes. Resolve its already tone-mapped
// colour on the GPU, without multisampling the city or copying depth.
export function lowLens(renderer: THREE.WebGLRenderer, scene: THREE.Scene, eye: THREE.Camera) {
  const size = new THREE.Vector2(), px = new THREE.Vector2();
  const image = { value: null as THREE.FramebufferTexture | null };
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    name: 'Rome / edge resolve', depthWrite: false, depthTest: false, toneMapped: false,
    uniforms: { image, px: { value: px } },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, .0, 1.);
      }
    `,
    fragmentShader: /* glsl */`
      uniform sampler2D image;
      uniform vec2 px;
      varying vec2 vUv;
      ${edges}
      void main() {
        gl_FragColor = vec4(resolveEdge(texture2D(image, vUv).rgb, .076), 1.);
      }
    `,
  }));
  return () => {
    renderer.render(scene, eye);
    renderer.getDrawingBufferSize(size);
    if (size.x === 0 || size.y === 0) return;
    if (!image.value || size.x !== image.value.image.width || size.y !== image.value.image.height) {
      image.value?.dispose();
      image.value = new THREE.FramebufferTexture(size.x, size.y);
      // The opaque canvas has no alpha channel to copy into RGBA8.
      image.value.format = THREE.RGBFormat;
      image.value.internalFormat = 'RGB8';
      image.value.minFilter = image.value.magFilter = THREE.LinearFilter;
      px.set(1 / size.x, 1 / size.y);
    }
    renderer.copyFramebufferToTexture(image.value);
    renderer.render(quad, camera);
  };
}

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
      ${edges}
      vec3 develop(vec3 centre) {
        // Thin lens, 24 mm sensor height. Reject taps crossing the subject
        // and keep foreground objects and normal street views sharp.
        float radius = min(5., .024 / (8. * 2.35 * scale.y * scale.y * px.y) * separation(vUv));
        if (radius <= .56) return resolveEdge(centre, .134);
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
          lit += clamp(.25 * halo - .94, .0, 3.2) * (.023 - .006 * float(i));
        }
        vec2 edge = vUv - .5;
        float luminance = luma(color);
        float shoulder = smoothstep(.73, 3.73, luminance);
        color = mix(vec3(luminance), color, .917 - .21 * shoulder);
        color *= mix(vec3(.986, 1.017, 1.064), vec3(1.066, 1.026, .969), smoothstep(.04, .91, luminance));
        color *= 1. + .12 * (1. - smoothstep(.0, .32, luminance)) - .071 * shoulder;
        color = (color + lit + vec3(.0026, .0032, .004)) * (1. - .41 * dot(edge, edge));
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }
    `,
  });
  return { material, closeFocus };
}
