import * as THREE from 'three';
import { lightDirection } from './daylight';

export function addSky(scene: THREE.Scene) {
  const time = { value: 0 };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(320, 48, 24), new THREE.ShaderMaterial({
    name: 'Rome / afternoon', side: THREE.BackSide, depthWrite: false,
    uniforms: { lightDirection: { value: lightDirection }, time },
    vertexShader: /* glsl */`
      varying vec3 bearing;
      void main() {
        bearing = position;
        gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        gl_Position.z = gl_Position.w;
      }
    `,
    fragmentShader: /* glsl */`
      uniform float time;
      uniform vec3 lightDirection;
      varying vec3 bearing;
      float hash(vec2 cell) {
        vec3 p = fract(cell.xyx * vec3(.1031, .0973, .1099));
        p += dot(p, p.zyx + 34.8);
        return fract(p.x * (p.y + p.z));
      }
      float noise(vec2 point) {
        vec2 p = floor(point), q = smoothstep(.0, 1.0, fract(point));
        return mix(mix(hash(p), hash(p + vec2(1.0, 0.0)), q.x),
          mix(hash(p + vec2(.0, 1.0)), hash(p + 1.0), q.x), q.y);
      }
      float cloud(vec2 p) {
        mat2 turn = mat2(.83, .56, -.56, .83);
        return .48 * noise(p) + .25 * noise(turn * p * 2.19) + .151 * noise(p * 4.07)
          + .083 * noise(turn * p * 8.75) + .036 * noise(p * 19.11);
      }
      void main() {
        vec3 ray = normalize(bearing);
        float mu = max(0.0, dot(ray, lightDirection));
        float h = max(.0, ray.y);
        vec3 horizon = mix(vec3(.79, 1.01, 1.32), vec3(1.74, 1.42, 1.11), pow(mu, 3.0));
        vec3 sky = mix(vec3(.038, .17, .47), horizon, exp(-5.3 * h));
        vec2 p = ray.xz / (.086 + h) * vec2(2.14, 4.82) + vec2(23.7 + .011 * time, 2.81);
        p += .71 * vec2(noise(.63 * p), noise(.61 * p + 14.93));
        float billows = cloud(p) + .055 * noise(p * 21.3);
        float crest = clamp(.55 + 3.6 * (billows - cloud(p + .23 * lightDirection.xz)), .0, 1.0);
        float cover = smoothstep(.523, .79, billows) * smoothstep(.017, .235, h);
        vec3 clouds = mix(vec3(.53, .66, .8), vec3(1.66, 1.54, 1.41), crest);
        float cirrus = smoothstep(.52, .87, cloud(p * vec2(1.5, 5.1) + 16.6));
        sky = mix(sky, clouds, .69 * cover + .17 * cirrus);
        sky += vec3(1.0, .82, .56) * (.54 * pow(mu, 9.0) + 1.32 * pow(mu, 57.0)
          + 4.5 * pow(mu, 941.0) + 9.0 * smoothstep(.999936, .99997, mu));
        gl_FragColor = vec4(sky, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }));
  sky.name = 'Sky over the colonnade';
  sky.frustumCulled = false;
  sky.renderOrder = 12;
  scene.add(sky);
  return (seconds: number) => { time.value = seconds; };
}

const finish = /* glsl */`
  uniform sampler2D image, depth;
  uniform highp sampler2DShadow sunDepth;
  uniform mat4 toWorld, toShadow;
  uniform vec2 scale, clip, px;
  uniform vec3 sunlight;
  varying vec2 vUv;

  float distanceAt(vec2 uv) {
    float d = texture2D(depth, uv).x;
    return clip.x / max(.00001, clip.y - d);
  }
  vec3 samplePoint(vec2 uv) {
    return vec3((uv * 2.0 - 1.0) * scale, -1.0) * distanceAt(uv);
  }
  float contact(vec3 p, vec3 n) {
    float radius = clamp(-p.z * .063, .13, .69);
    vec2 dir = vec2(.941, .337);
    float sum = .0;
    for (int i = 0; i < 12; i++) {
      float t = (float(i) + .5) / 12.0;
      vec2 uv = vUv + dir * (.075 + t * t) * radius / (-2.0 * scale * p.z);
      vec3 delta = samplePoint(clamp(uv, .0, 1.0)) - p;
      float d = max(.0001, length(delta));
      sum += max(.0, (dot(delta, n) - .002) / d - .071) * (1.0 - smoothstep(.0, radius * 1.6, d));
      dir = mat2(-.73737, .67549, -.67549, -.73737) * dir;
    }
    return 1.0 - min(.52, sum * .164) * (1.0 - smoothstep(34.0, 75.0, -p.z));
  }
  vec3 airborne(vec3 world, vec3 eye, vec3 light) {
    vec3 delta = world - eye;
    float range = length(delta);
    vec3 ray = delta / range;
    float indoor = 1.0 - smoothstep(-1.3, 1.2, eye.z);
    if (indoor > .0) {
      // Integrate only the lit parts of the eye ray through the actual apertures.
      float reach = min(65.0, range);
      if (ray.z > .001) reach = min(reach, max(.0, -eye.z / ray.z));
      if (eye.x > 42.0 && abs(ray.x) > .001)
        reach = min(reach, max(.0, ((ray.x > .0 ? 56.0 : 42.0) - eye.x) / ray.x));
      vec3 stepPos = (toShadow * vec4(ray, .0)).xyz * reach / 36.0;
      float jitter = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
      vec3 samplePos = (toShadow * vec4(eye, 1.0)).xyz + stepPos * jitter;
      float lit = .0;
      for (int i = 0; i < 36; i++) {
        lit += texture(sunDepth, samplePos);
        samplePos += stepPos;
      }
      float glow = .00036 * reach * lit * indoor;
      light += vec3(1.0, .806, .489) * glow * (.54 + .86 * pow(max(.0, dot(ray, sunlight)), 3.0));
    }
    float air = 1.0 - exp(-max(range - 9.0, .0) * mix(.00079, .00154, indoor));
    vec3 haze = mix(vec3(.41, .524, .69), vec3(.221, .173, .139), indoor);
    return mix(light, haze, air);
  }
  void main() {
    vec3 p = samplePoint(vUv);
    vec3 normal = cross(dFdx(p), dFdy(p));
    normal *= inversesqrt(max(dot(normal, normal), 1e-18));
    vec3 color = texture2D(image, vUv).rgb;
    if (-p.z < 295.0) {
      vec3 world = (toWorld * vec4(p, 1.0)).xyz;
      color *= contact(p, normal);
      color = airborne(world, toWorld[3].xyz, color);
    }
    vec2 blur = px * 2.35;
    vec3 lit = texture2D(image, vUv + blur).rgb + texture2D(image, vUv - blur).rgb
      + texture2D(image, vUv + vec2(-blur.x, blur.y)).rgb + texture2D(image, vUv + vec2(blur.x, -blur.y)).rgb;
    vec2 edge = vUv - .5;
    color = (color + min(vec3(.105), .026 * max(.25 * lit - .93, .0))) * (1.0 - .23 * dot(edge, edge));
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <dithering_fragment>
  }
`;

export function presentation(renderer: THREE.WebGLRenderer, scene: THREE.Scene, eye: THREE.PerspectiveCamera,
  sun: THREE.DirectionalLight, hdr: boolean) {
  if (!hdr) return () => renderer.render(scene, eye);
  const depth = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
  const surface = new THREE.WebGLRenderTarget(1, 1, { depthTexture: depth, type: THREE.HalfFloatType, samples: 2 });
  const quad = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const px = new THREE.Vector2(), scale = new THREE.Vector2(), size = new THREE.Vector2();
  const sunDepth = { value: null as THREE.DepthTexture | null };
  const pass = new THREE.ShaderMaterial({
    name: 'Travertine / contact shading and shafts',
    depthTest: false, depthWrite: false, dithering: true,
    uniforms: {
      image: { value: surface.texture }, depth: { value: depth }, sunDepth,
      toWorld: { value: eye.matrixWorld }, toShadow: { value: sun.shadow.matrix },
      sunlight: { value: lightDirection }, px: { value: px }, scale: { value: scale },
      clip: { value: new THREE.Vector2(eye.far * eye.near, eye.far).divideScalar(eye.far - eye.near) },
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, .0, 1.0);
      }
    `,
    fragmentShader: `#include <common>\n#include <dithering_pars_fragment>\n${finish}`,
  });
  quad.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), pass));
  return () => {
    renderer.getDrawingBufferSize(size);
    surface.setSize(size.x, size.y);
    px.set(1 / size.x, 1 / size.y);
    scale.set(1 / eye.projectionMatrix.elements[0], 1 / eye.projectionMatrix.elements[5]);
    renderer.setRenderTarget(surface);
    renderer.render(scene, eye);
    renderer.setRenderTarget(null);
    sunDepth.value = sun.shadow.map?.depthTexture ?? null;
    renderer.render(quad, camera);
  };
}
