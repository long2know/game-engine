import * as THREE from 'three';
import type { Weather } from './daylight';

const edges = /* glsl */`
  float luma(vec3 c) {
    return dot(c, vec3(.2126, .7152, .0722));
  }
  // Smooth along a silhouette. A general blur here loses thread,
  // eyelash and lettering detail before the edge stops shimmering.
  vec3 resolveEdge(vec3 centre, float threshold) {
    vec2 d = px * .635;
    vec3 ne = textureLod(image, vUv + d, .0).rgb, sw = textureLod(image, vUv - d, .0).rgb;
    vec3 se = textureLod(image, vUv + vec2(d.x, -d.y), .0).rgb;
    vec3 nw = textureLod(image, vUv + vec2(-d.x, d.y), .0).rgb;
    float a = luma(ne), b = luma(sw), c = luma(se), e = luma(nw);
    vec2 slope = vec2(a - b + c - e, a - b + e - c);
    float span = max(abs(slope.x), abs(slope.y));
    float contrast = span / (.092 + a + b + c + e);
    // A sub-pixel glint or strand can sit between all four samples.
    // Bound just the isolated outlier rather than blurring the contour.
    float lo = min(min(a, b), min(c, e)), hi = max(max(a, b), max(c, e));
    float value = luma(centre);
    vec3 footprint = .25 * (ne + sw + nw + se);
    // A thin rail can alternate between bright and dark even when its
    // gradient cancels. Don't sharpen that residual back into a staircase.
    float mean = luma(footprint);
    float ripple = smoothstep(.053, .27, abs(value - mean) / (.074 + value + mean));
    float peak = max(lo - value, value - hi) / (.12 + hi);
    float isolated = smoothstep(.12, .51, peak);
    centre = mix(centre, footprint, .51 * isolated);
    // Recover fine, low-contrast detail inside the edge. Bound the
    // correction by the local luminance so it can't draw a dark halo.
    vec3 detail = centre - footprint;
    float limit = .21 * max(.0, value);
    float coarse = smoothstep(.00105, .00143, px.y);
    float textureGain = (.55 + .17 * coarse) * (1. - max(isolated, ripple));
    centre += textureGain * clamp(detail, -limit, limit) * (1. - smoothstep(.033, .135, contrast));
    // Opposing gradients cancel at the centre of a thin highlight.
    // Follow whichever axis continues that line, without sharpening
    // a single bright sample into a row of alternating dots.
    if (peak > .041 && contrast < .34) {
      vec2 x = vec2(px.x, .0), y = vec2(.0, px.y);
      vec3 h = .5 * (textureLod(image, vUv - x, .0).rgb + textureLod(image, vUv + x, .0).rgb);
      vec3 v = .5 * (textureLod(image, vUv - y, .0).rgb + textureLod(image, vUv + y, .0).rgb);
      float dx = abs(value - luma(h)), dy = abs(value - luma(v));
      vec3 aligned = mix(h, v, smoothstep(-.16, .16, (dx - dy) / (.027 + dx + dy)));
      float sharp = smoothstep(.041, .22, peak);
      centre = mix(centre, aligned, (.33 + .36 * sharp) * (1. - smoothstep(.19, .34, contrast)));
    }
    float coverage = (.18 + .13 * coarse) * ripple;
    if (contrast < threshold) return mix(centre, footprint, coverage);
    vec2 tangent = vec2(slope.y, -slope.x) / span;
    vec2 edge = tangent * px;
    vec3 along = .5 * (textureLod(image, vUv + edge * .64, .0).rgb + textureLod(image, vUv - edge * .64, .0).rgb);
    vec3 outer = .5 * (textureLod(image, vUv + edge * 1.53, .0).rgb + textureLod(image, vUv - edge * 1.53, .0).rgb);
    float gap = abs(luma(outer) - luma(along)) / max(.01, hi - lo);
    along = mix(along, outer, .39 * (1. - smoothstep(.15, .53, gap)));
    // Average farther along a diagonal only if both ends still agree.
    // Otherwise the longer filter would round off a corner or thin line.
    vec3 wide = along;
    if (contrast > .14) {
      vec3 pos = textureLod(image, vUv + edge * 2.67, .0).rgb;
      vec3 neg = textureLod(image, vUv - edge * 2.67, .0).rgb;
      float reach = 1. - smoothstep(.13, .52, abs(luma(pos) - luma(neg)) / max(.01, hi - lo));
      wide = mix(along, .5 * (pos + neg), .26 * reach);
    }
    // A thin glazing bead has a dark and a bright edge less than a
    // pixel apart. Sample both sides symmetrically; selecting just the
    // brighter neighbour flips sign at every step along a shallow slope.
    if (contrast > .092) {
      vec2 normal = vec2(-tangent.y, tangent.x) * px;
      vec3 h = textureLod(image, vUv + normal * .74, .0).rgb;
      vec3 l = textureLod(image, vUv - normal * .74, .0).rgb;
      float change = abs(luma(h) - luma(l)) / (.047 + hi - lo);
      float reach = smoothstep(.09, .28, contrast) * smoothstep(.34, .97, change);
      wide = mix(wide, .5 * (h + l), (.172 + .156 * coarse) * reach);
    }
    float gradient = smoothstep(threshold, 2.24 * threshold, contrast);
    float sparkle = smoothstep(.26, .66, contrast) * smoothstep(.46, 1.12, hi);
    return mix(mix(centre, wide, .86 * gradient), footprint, max(coverage, .21 * sparkle));
  }
`;

const lensRain = /* glsl */`
  uniform float lensRain;
  uniform float weatherTime;

  vec3 rainOnGlass(vec3 dry) {
    if (lensRain == .0) return dry;
    float edge = smoothstep(.27, .48, length(vUv - .5));
    if (edge == .0) return dry;

    // Square cells on the glass. Each bead gets a new seat only while dry.
    vec2 grid = 5. * vec2(px.y / px.x, 1.);
    vec2 cell = vUv * grid;
    float seed = dot(floor(cell), vec2(7.519, 17.293)) + 2.41;
    float cycle = weatherTime * (.17 + .106 * fract(seed)) + fract(.712 * seed * seed);
    float age = fract(cycle);
    float amount = lensRain * edge * smoothstep(.0, .04, age) * (1. - smoothstep(.49, .63, age));
    if (amount == .0) return dry;
    vec3 jitter = fract((seed + 11.73 * floor(cycle)) * vec3(.771, .352, .193));
    jitter = fract(jitter * (17.7 + jitter.yzx));

    // Cling, then slip down, leaving a narrow wake only on the travelled path.
    float radius = (.018 + .035 * jitter.z * jitter.z) * mix(.53, 1., lensRain);
    float slide = smoothstep(.22, .5, age);
    float speed = 4. * slide * (1. - slide);
    float travel = slide * (.04 + .22 * jitter.z);
    vec2 d = fract(cell) - vec2(.1 + .8 * jitter.x, .36 + .55 * jitter.y);
    d.x += d.y * (.16 * jitter.y - .08);
    d.y += travel;
    if (abs(d.x) > 1.1 * radius) return dry;
    vec2 p = d / radius;
    float trail = speed * smoothstep(.0, 1., p.y) * (1. - smoothstep(.0, travel + .001, d.y))
      * (1. - smoothstep(.0, .34, abs(p.x)));
    p.y *= .94 - .17 * speed;
    p.x *= 1. + .13 * clamp(p.y, -.5, 1.);
    float r2 = dot(p, p);
    float bead = 1. - smoothstep(.58, 1.13, r2);
    float cover = max(.78 * bead, .29 * trail);
    if (cover == .0) return dry;

    float rim = smoothstep(.34, .94, r2);
    vec2 bend = vec2(p.x, p.y * bead) * (2.1 + .91 * rim) * radius / grid;
    vec3 wet = textureLod(image, vUv - bend, .0).rgb * (1. - .31 * rim);
    vec2 glint = p - vec2(-.31, .5);
    float light = .35 * (1. - smoothstep(.0, .115, dot(glint, glint)))
      + .17 * rim * max(.0, -p.y) + .16 * trail;
    return mix(dry, wet + vec3(.83, .93, 1.) * light, amount * cover);
  }
`;

// No floating-point framebuffer: resolve the already tone-mapped colour
// without multisampling the city or copying depth.
export function lowLens(renderer: THREE.WebGLRenderer, scene: THREE.Scene, eye: THREE.Camera, weather: Weather) {
  const size = new THREE.Vector2(), px = new THREE.Vector2();
  const image = { value: null as THREE.FramebufferTexture | null };
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    name: 'Rome / edge resolve', depthWrite: false, depthTest: false, toneMapped: false,
    uniforms: { image, px: { value: px }, lensRain: weather.lensRain, weatherTime: weather.weatherTime },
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
      ${lensRain}
      void main() {
        vec3 color = resolveEdge(texture2D(image, vUv).rgb, .076);
        gl_FragColor = vec4(rainOnGlass(color), 1.);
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
  scale: THREE.Vector2, clip: THREE.Vector2, px: THREE.Vector2, weather: Weather, full: boolean, samples: number) {
  const closeFocus = { value: true };
  const material = new THREE.ShaderMaterial({
    name: 'Rome / photographic response', dithering: true, depthTest: false, depthWrite: false,
    // A multisampled edge has already been filtered once. Don't blur
    // fine seams and stone joints a second time on the smaller frame.
    defines: { LENS_TAPS: full ? 12 : 8, EDGE_THRESHOLD: samples >= 4 ? full ? .112 : .084 : samples ? .077 : .068 },
    uniforms: {
      image: { value: image }, depth: { value: depth }, closeFocus,
      scale: { value: scale }, clip: { value: clip }, px: { value: px },
      lensRain: weather.lensRain, weatherTime: weather.weatherTime,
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
      float plane(float y) {
        float left = inverseDepth(vec2(.392, y)), right = inverseDepth(vec2(.608, y));
        float a = inverseDepth(vec2(.428, y)), b = inverseDepth(vec2(.464, y));
        float c = inverseDepth(vec2(.5, y)), d = inverseDepth(vec2(.536, y)), e = inverseDepth(vec2(.572, y));
        // A face can be just to one side of the crosshair. Require a
        // pair of adjacent samples so a railing alone cannot take focus.
        return max(max(min(left, a), min(right, e)), max(min(b, max(a, c)), min(d, max(c, e))));
      }
      void main() {
        vUv = uv;
        float a = plane(.444), b = plane(.50), c = plane(.556);
        // Prefer the upper part of a nearby subject. A raised phone can
        // fill both lower rows while the face above it is much farther away.
        float d = min(clamp(b, min(a, c), max(a, c)), max(c, plane(.612)));
        focus = closeFocus ? min(1.44, d) * smoothstep(.84, 1.4, d) : .0;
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
      ${lensRain}
      // Average only the visibility term. Test depth on each side of
      // a contact so we never filter a face into a sleeve or the sky.
      vec3 groundLight(float centre) {
        float z = clip.y - textureLod(depth, vUv, .0).r;
        float sum = centre * 1.8, weight = 1.8;
        for (int i = 0; i < 4; i++) {
          vec2 uv = vUv + px * vec2(i < 2 ? -.86 : .86, i % 2 == 0 ? -.86 : .86);
          float delta = abs(clip.y - textureLod(depth, uv, .0).r - z);
          float w = 1. - smoothstep(.0018, .012, delta / max(z, .00002));
          sum += w * textureLod(image, uv, .0).a;
          weight += w;
        }
        float shade = sum / weight;
        return shade * mix(vec3(1.057, .997, .932), vec3(1.), shade);
      }
      vec3 develop(vec4 centre) {
        // Thin lens, 24 mm sensor height. Reject taps crossing the subject
        // and keep foreground objects and normal street views sharp.
        // Leave room behind a raised hand or phone for the face that owns it.
        float radius = min(5., .024 / (8. * 2.16 * scale.y * scale.y * px.y) * (separation(vUv) - .23));
        vec3 ambient = groundLight(centre.a);
        if (radius <= .56) return resolveEdge(centre.rgb, EDGE_THRESHOLD) * ambient;
        float lod = max(.0, log2(radius) - 1.34);
        vec2 dir = vec2(.91, .4146);
        vec3 sum = centre.rgb * ambient;
        float total = 1.;
        for (int i = 0; i < LENS_TAPS; ++i) {
          float ring = sqrt((float(i) + .5) / float(LENS_TAPS));
          vec2 uv = vUv + dir * px * radius * ring;
          float weight = smoothstep(.0, .26, separation(uv));
          vec4 tap = textureLod(image, uv, lod);
          sum += tap.rgb * tap.a * weight;
          total += weight;
          dir = mat2(-.73737, .67549, -.67549, -.73737) * dir;
        }
        return mix(centre.rgb * ambient, sum / total, smoothstep(.56, 1.43, radius));
      }
      void main() {
        vec4 sampleHere = textureLod(image, vUv, .0);
        vec3 color = rainOnGlass(develop(sampleHere));
        // Resolve lens scatter at progressively broader angular scales.
        // Sample linear light, before highlight compression.
        float stop = max(.0, log2(.005 / px.y));
        vec3 near = textureLod(image, vUv, stop).rgb;
        vec3 mid = textureLod(image, vUv, stop + 1.63).rgb;
        vec3 far = textureLod(image, vUv, stop + 3.14).rgb;
        vec3 lit = .047 * clamp(near - .81, .0, 4.) + .036 * clamp(mid - .69, .0, 3.)
          + .021 * clamp(far - .53, .0, 2.);
        vec2 edge = vUv - .5;
        float luminance = luma(color);
        float shoulder = smoothstep(.73, 3.73, luminance);
        color = mix(vec3(luminance), color, .907 - .24 * shoulder);
        color *= mix(vec3(.982, 1.012, 1.077), vec3(1.086, 1.034, .947), smoothstep(.03, .81, luminance));
        // Keep the toe open and give middle greys more local contrast.
        // Suppress the correction across a very bright window or open sky.
        float base = luma(mid), ratio = (luminance - base) / (.124 + base + luminance);
        float localContrast = clamp(.21 * ratio, -.063, .074) * (1. - smoothstep(.53, 1.5, base));
        color *= .971 + .181 * smoothstep(.07, .55, luminance) - .165 * shoulder + localContrast;
        color = (color + lit + vec3(.003, .0042, .0056)) * (1. - .57 * dot(edge, edge));
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <dithering_fragment>
      }
    `,
  });
  return { material, closeFocus };
}
