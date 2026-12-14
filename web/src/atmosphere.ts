import * as THREE from 'three';
import { airGLSL, airUniforms } from './atmosphere-air';
import { addSunHaze } from './atmosphere-sun-haze';
import type { RenderContext } from './scene';

const skyVertex = /* glsl */`
  varying vec3 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
    // The dome is a background, even in the reflector's oblique projection.
    gl_Position.z = gl_Position.w;
  }
`;

const skyFragment = /* glsl */`
  ${airGLSL}
  uniform vec2 weatherSeed;
  uniform float time;
  varying vec3 vWorld;

  float hash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * .1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
  }

  float weather(vec2 p) {
    mat2 turn = mat2(.8, -.6, .6, .8);
    return .55 * noise(p) + .26 * noise(2.08 * turn * p + 7.3)
      + .13 * noise(4.14 * p - 4.1) + .06 * noise(8.54 * turn * p + 12.6);
  }

  void main() {
    vec3 ray = normalize(vWorld - cameraPosition);
    float elevation = max(0.0, ray.y), mu = dot(ray, toSun), sunward = max(0.0, mu);
    float horizon = exp(-6.15 * elevation);
    vec3 air = horizonAir(ray);
    vec3 sky = mix(airTint * vec3(.22, .55, 1.21) * (.85 + .15 * mu * mu), air, horizon);
    sky *= .62 + .38 * smoothstep(-.40, 0.0, ray.y);
    sky += sunTint * (.17 * pow(sunward, 8.0) + .61 * pow(sunward, 48.0));

    // Flattened projections make the distant decks compress toward the horizon.
    mat2 wind = mat2(.90, -.44, .44, .90);
    vec2 direction = wind * ray.xz;
    vec2 high = direction * vec2(1.75, 5.2) / (.21 + elevation)
      + weatherSeed.yx * .61 + time * vec2(.0031, -.0017);
    high.y += .95 * noise(vec2(.73 * high.x, .38 * high.y));
    float cirrus = smoothstep(.49, .75, weather(high)) * smoothstep(.037, .24, elevation);
    sky = mix(sky, airTint * vec3(1.31, 1.44, 1.54), .64 * cirrus);

    vec2 low = direction * vec2(1.86, 2.27) / (.15 + elevation)
      + weatherSeed + time * vec2(.0046, .0009);
    low += .53 * vec2(noise(low * .62), noise(low * .63 + 13.4));
    float body = weather(low), litNeighbor = weather(low + .28 * (wind * toSun.xz));
    float cover = smoothstep(.44, .65, body) * smoothstep(.015, .116, elevation);
    cover *= 1.0 - .88 * smoothstep(.965, .9996, sunward);
    float lit = clamp(.64 + 2.25 * (body - litNeighbor) - .26 * smoothstep(.48, .77, body), .18, .98);
    vec3 cool = airTint * vec3(.64, .77, .87);
    vec3 pearl = mix(airTint * vec3(1.27, 1.46, 1.61), sunTint * 1.65, .34);
    vec3 cloud = mix(mix(cool, pearl, lit), air, .69 * horizon);
    sky = mix(sky, cloud, .94 * cover);
    float sunEdge = max(.000002, fwidth(mu));
    sky += 4.0 * sunTint * smoothstep(.999989 - sunEdge, .999989 + sunEdge, mu);

    gl_FragColor = vec4(sky, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createAtmosphere(ctx: RenderContext): {
  update(seconds: number, pumpOn: boolean, fill: number, diagnostic: boolean): void;
} {
  const seed = ctx.scene.seed >>> 0;
  const uniforms = {
    ...airUniforms(ctx.scene),
    weatherSeed: { value: new THREE.Vector2((seed & 255) * .37, ((seed >>> 8) & 255) * .21) },
    time: { value: 0 },
  };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(36, 24, 12), new THREE.ShaderMaterial({
    name: 'Atmosphere / two cloud decks',
    side: THREE.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: skyVertex,
    fragmentShader: skyFragment,
  }));
  sky.name = 'Atmosphere / exterior sky';
  sky.renderOrder = 10;
  ctx.world.add(sky);

  const opening = ctx.scene.sky.openings.find(({ id }) => id === 'louver-aperture');
  const haze = opening && addSunHaze(ctx, opening);
  return {
    update(seconds, pumpOn, fill, diagnostic) {
      // Optical proof phases vary the water, not the weather.
      const time = diagnostic ? 0 : seconds;
      uniforms.time.value = time;
      haze?.(time, pumpOn, fill);
    },
  };
}
