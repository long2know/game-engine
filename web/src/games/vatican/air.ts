import * as THREE from 'three';
import { lightDirection, streetShadowLayer } from './daylight';
import { lens, lowLens } from './lens';
import { underground } from './rome/transit/layout';
import { chapel, portico, wing } from './route';

export function addSky(scene: THREE.Scene, clouds: THREE.Texture) {
  const time = { value: 0 };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(320, 48, 24), new THREE.ShaderMaterial({
    name: 'Rome / morning light', side: THREE.BackSide, depthWrite: false,
    uniforms: { lightDirection: { value: lightDirection }, time, clouds: { value: clouds } },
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
      uniform sampler2D clouds;
      varying vec3 bearing;
      void main() {
        vec3 ray = normalize(bearing);
        float mu = max(0.0, dot(ray, lightDirection));
        // Register the sun in the equirectangular source to the direct light.
        float turn = atan(ray.x, -ray.z) - atan(lightDirection.x, -lightDirection.z);
        float u = .593 + .15915494 * turn + .009 * sin(time * .029) * (1.0 - pow(mu, 8.0));
        float v = .63661977 * asin(clamp(ray.y, .0, 1.0));
        // A raw derivative across the longitude seam selects the coarsest mip.
        vec2 du = vec2(dFdx(u), dFdy(u));
        du -= round(du);
        vec3 scan = textureGrad(clouds, vec2(u, v), vec2(du.x, dFdx(v)), vec2(du.y, dFdy(v))).rgb;
        vec3 sky = scan * (1.21 + 1.32 * scan) + vec3(.046, .042, .033) * (1.0 - v);
        sky += vec3(1.0, .88, .69) * (.21 * pow(mu, 11.0) + 1.19 * pow(mu, 214.0)
          + 4.0 * pow(mu, 945.0) + 11.0 * smoothstep(.999936, .99997, mu));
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
  uniform highp sampler2DShadow movingDepth;
  uniform mat4 toMoving;
  uniform mat4 toWorld, toShadow;
  uniform vec2 scale, clip;
  uniform bool metro;
  uniform vec3 sunlight;
  varying vec2 vUv;

  // Movable silhouettes only occlude the direct sun, not covered arcades
  // or the building shadows already in the district atlas.
  float streetShade(vec3 world, vec3 normal) {
    vec3 q = (toMoving * vec4(world, 1.)).xyz * .5 + .5;
    float border = max(abs(q.x - .5), abs(q.y - .5));
    if (metro || border >= .5 || q.z < .0 || q.z > 1.) return .0;
    vec3 n = mat3(toWorld) * normal;
    float facing = smoothstep(.06, .64, dot(n, sunlight));
    if (facing <= .0) return .0;
    vec3 sun = (toShadow * vec4(world + .115 * n, 1.)).xyz;
    q.z -= .00016 + .00046 * (1. - facing);
    vec2 tap = .73 / vec2(textureSize(movingDepth, 0));
    float light = texture(movingDepth, q + vec3(tap, 0.)) + texture(movingDepth, q - vec3(tap, 0.))
      + texture(movingDepth, q + vec3(-tap.x, tap.y, .0)) + texture(movingDepth, q + vec3(tap.x, -tap.y, .0));
    return (1. - light * .25) * texture(sunDepth, sun) * facing * (1. - smoothstep(.39, .5, border));
  }

  float distanceAt(vec2 uv) {
    float d = texture2D(depth, uv).x;
    return clip.x / max(.00001, clip.y - d);
  }
  vec3 samplePoint(vec2 uv) {
    return vec3((uv * 2.0 - 1.0) * scale, -1.0) * distanceAt(uv);
  }
  float contact(vec3 p, vec3 n) {
    float radius = clamp(-p.z * .078, .062, .82);
    // Cover both the fold at a contact and the softer, wider penumbra.
    // Interleave directions spatially, never with the frame clock.
    float phase = 2.39996 * fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
    vec2 dir = vec2(cos(phase), sin(phase));
    float sum = .0;
    for (int i = 0; i < 16; i++) {
      float t = (float(i) + .5) / 16.0;
      vec2 uv = vUv + dir * (.047 + t * t) * radius / (-2.0 * scale * p.z);
      vec3 delta = samplePoint(clamp(uv, .0, 1.0)) - p;
      float d = max(.0001, length(delta));
      float visible = max(.0, (dot(delta, n) - .009 * radius) / d - .06);
      sum += visible * (1.0 - smoothstep(.0, radius * 1.6, d));
      dir = mat2(-.73737, .67549, -.67549, -.73737) * dir;
    }
    return exp(-.177 * sum * (1. - smoothstep(32.0, 72.0, -p.z)));
  }
  vec3 airborne(vec3 world, vec3 eye, vec3 light) {
    vec3 delta = world - eye;
    float range = length(delta);
    vec3 ray = delta / range;
    float indoor = 1.0 - smoothstep(${(portico - 1.3).toFixed(2)}, ${(portico + 1.2).toFixed(2)}, eye.z);
    if (eye.x >= 60.0) indoor *= 1.0 - smoothstep(${wing.gate - 2}.0, ${wing.gate}.0, eye.x);
    if (indoor > .0) {
      // Integrate only the lit parts of the eye ray through the actual apertures.
      float reach = min(65.0, range);
      if (ray.z > .001) reach = min(reach, max(.0, (${portico}.0 - eye.z) / ray.z));
      if (eye.x > 60.0) {
        reach = min(reach, 19.0);
        if (eye.x >= ${wing.south}.0 && eye.x <= ${wing.libraryEnd}.0 && abs(ray.z) > .001)
          reach = min(reach, max(.0, (${wing.axis}.0 + sign(ray.z) * 3.2 - eye.z) / ray.z));
        if (eye.x < 81.0 && eye.z < ${chapel.door}.0 && abs(ray.x) > .001)
          reach = min(reach, max(.0, (${chapel.axis}.0 + sign(ray.x) * 6.44 - eye.x) / ray.x));
      }
      vec3 stepPos = (toShadow * vec4(ray, .0)).xyz * reach / 36.0;
      float jitter = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
      vec3 samplePos = (toShadow * vec4(eye, 1.0)).xyz + stepPos * jitter;
      float lit = .0;
      for (int i = 0; i < 36; i++) {
        lit += texture(sunDepth, samplePos);
        samplePos += stepPos;
      }
      float glow = .000235 * reach * lit * indoor;
      light += vec3(1.0, .806, .489) * glow * (.54 + .86 * pow(max(.0, dot(ray, sunlight)), 3.0));
    }
    if (metro) {
      return mix(light, vec3(.042, .047, .053), 1. - exp(-max(.0, range - 9.) * .005));
    }
    float scatter = pow(max(.0, dot(ray, sunlight)), 5.);
    float horizon = 1. - smoothstep(.0, .6, abs(ray.y));
    float air = 1.0 - exp(-max(range - 6.0, .0) * mix(.00041 + .00043 * horizon + .00061 * scatter, .00065, indoor));
    vec3 daylight = mix(vec3(.391, .503, .718), vec3(.97, .824, .635), .19 * horizon + .81 * scatter);
    vec3 haze = mix(daylight, vec3(.144, .132, .172), indoor);
    return mix(light, haze, air);
  }

  void main() {
    vec3 p = samplePoint(vUv);
    vec3 dx = dFdx(p), dy = dFdy(p);
    vec3 normal = cross(dx, dy);
    normal *= inversesqrt(max(dot(normal, normal), 1e-18));
    vec3 color = texture2D(image, vUv).rgb;
    if (texture2D(depth, vUv).x < 1.0) {
      vec3 world = (toWorld * vec4(p, 1.0)).xyz;
      // A derivative across a silhouette is not a usable surface normal.
      float seam = smoothstep(.009, .043, (abs(dx.z) + abs(dy.z)) / -p.z);
      float occlusion = -p.z < 72. ? mix(contact(p, normal), 1., seam) : 1.;
      color *= mix(vec3(1.03, .99, .96), vec3(1.), occlusion) * occlusion;
      color *= 1. - streetShade(world, normal) * (1. - seam) * vec3(.74, .70, .61);
      color = airborne(world, toWorld[3].xyz, color);
    }
    gl_FragColor = vec4(color, 1.0);
  }
`;

export function presentation(renderer: THREE.WebGLRenderer, scene: THREE.Scene, eye: THREE.PerspectiveCamera,
  sun: THREE.DirectionalLight, hdr: boolean) {
  if (!hdr) return renderer.getContext().getContextAttributes()?.antialias
    ? () => renderer.render(scene, eye) : lowLens(renderer, scene, eye);
  const depth = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
  const surface = new THREE.WebGLRenderTarget(1, 1, { depthTexture: depth, type: THREE.HalfFloatType, samples: 2 });
  const shaded = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, type: THREE.HalfFloatType });
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const px = new THREE.Vector2(), scale = new THREE.Vector2(), size = new THREE.Vector2();
  const clip = new THREE.Vector2(), metro = { value: false };
  const sunDepth = { value: null as THREE.DepthTexture | null };
  // Reuse the animated vertices and instance poses, never redraw the city
  // into the shadow map for a passing car. Low keeps only contact shadows.
  const moving = new THREE.OrthographicCamera(-15, 15, 15, -15, .1, 96);
  moving.layers.set(streetShadowLayer);
  moving.position.copy(lightDirection);
  moving.lookAt(0, 0, 0);
  const inverseLight = moving.quaternion.clone().invert();
  const resolution = 1024, texel = (moving.right - moving.left) / resolution;
  const movingDepth = new THREE.DepthTexture(resolution, resolution, THREE.UnsignedIntType);
  movingDepth.compareFunction = THREE.LessEqualCompare;
  movingDepth.magFilter = movingDepth.minFilter = THREE.LinearFilter;
  const dynamic = new THREE.WebGLRenderTarget(resolution, resolution, { format: THREE.RedFormat, depthTexture: movingDepth });
  const toMoving = new THREE.Matrix4();
  const pass = new THREE.ShaderMaterial({
    name: 'Travertine / contact shading and shafts',
    depthTest: false, depthWrite: false,
    uniforms: {
      image: { value: surface.texture }, depth: { value: depth }, sunDepth,
      movingDepth: { value: movingDepth }, toMoving: { value: toMoving },
      toWorld: { value: eye.matrixWorld }, toShadow: { value: sun.shadow.matrix },
      sunlight: { value: lightDirection }, metro, scale: { value: scale },
      clip: { value: clip },
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, .0, 1.0);
      }
    `,
    fragmentShader: finish,
  });
  const photo = lens(shaded.texture, depth, scale, clip, px);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), pass);
  return (closeFocus = true) => {
    renderer.getDrawingBufferSize(size);
    surface.setSize(size.x, size.y);
    shaded.setSize(size.x, size.y);
    clip.set(eye.far * eye.near, eye.far).divideScalar(eye.far - eye.near);
    px.set(1 / size.x, 1 / size.y);
    scale.set(1 / eye.projectionMatrix.elements[0], 1 / eye.projectionMatrix.elements[5]);
    renderer.setRenderTarget(surface);
    renderer.render(scene, eye);
    metro.value = underground(eye.position.x);
    if (!metro.value) {
      moving.position.copy(eye.position).applyQuaternion(inverseLight)
        .multiplyScalar(1 / texel).round().multiplyScalar(texel).applyQuaternion(moving.quaternion)
        .addScaledVector(lightDirection, 48);
      renderer.setRenderTarget(dynamic);
      renderer.render(scene, moving);
      toMoving.multiplyMatrices(moving.projectionMatrix, moving.matrixWorldInverse);
    }
    sunDepth.value = sun.shadow.map?.depthTexture ?? null;
    renderer.setRenderTarget(shaded);
    quad.material = pass;
    renderer.render(quad, camera);
    renderer.setRenderTarget(null);
    photo.closeFocus.value = closeFocus;
    quad.material = photo.material;
    renderer.render(quad, camera);
  };
}
