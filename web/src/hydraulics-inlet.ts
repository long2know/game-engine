import {
  CatmullRomCurve3, CylinderGeometry, Group, LatheGeometry, Mesh, MeshStandardMaterial, ShaderMaterial,
  TubeGeometry, Vector2, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { RenderContext } from './scene';

const gravity = 9.81;
const jetVertex = /* glsl */`
  uniform vec2 velocity;
  uniform float flight, seconds, flow;
  varying vec2 vStream;
  varying vec3 vWorld, vNormal;
  #include <common>
  #include <logdepthbuf_pars_vertex>
  void main() {
    float t = (1.0 - uv.y) * flight;
    vec2 speed = velocity - vec2(${gravity} * t, 0.0);
    vec2 across = normalize(vec2(speed.y, -speed.x));
    vec3 n = vec3(position.x, across * position.z);
    float radius = .034 * sqrt(flow * length(velocity) / length(speed));
    radius *= 1.0 + .07 * sin(uv.x * 18.84956 + (t - seconds) * 55.0);
    vec3 p = radius * n + vec3(0.0, velocity.x * t - ${gravity * .5} * t * t, velocity.y * t);
    vec4 world = modelMatrix * vec4(p, 1.0);
    vStream = vec2(uv.x, t);
    vWorld = world.xyz;
    vNormal = mat3(modelMatrix) * n;
    gl_Position = projectionMatrix * viewMatrix * world;
    #include <logdepthbuf_vertex>
  }
`;

const jetFragment = /* glsl */`
  uniform float seconds;
  varying vec2 vStream;
  varying vec3 vWorld, vNormal;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  void main() {
    #include <logdepthbuf_fragment>
    float t = vStream.y - seconds;
    float band = sin(vStream.x * 37.69911 + 96.0 * t) * sin(vStream.x * 18.84956 - 64.0 * t);
    float streak = smoothstep(.08, .84, band);
    float rim = pow(1.0 - clamp(dot(normalize(vNormal), normalize(cameraPosition - vWorld)), 0.0, 1.0), 2.0);
    vec3 water = mix(vec3(.085, .26, .29), vec3(.70, .83, .78), .15 + .63 * streak + .22 * rim);
    gl_FragColor = vec4(water, .58 + .17 * streak + .18 * rim);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export const inletSurfaceGLSL = /* glsl */`
  uniform vec2 inletImpact;
  uniform float inletFlow;
  vec3 inletSurface(vec3 water, vec2 p, float time) {
    if (inletFlow <= 0.0) return water;
    vec2 delta = (p - inletImpact - vec2(0.0, .027)) * vec2(1.0, .81);
    float r = length(delta);
    if (r > .39) return water;
    float eddies = noise(delta * 77.0 + vec2(.5, -4.1) * time);
    float froth = (1.0 - smoothstep(.022, .101, r)) * smoothstep(.25, .75, eddies);
    float crest = .5 + .5 * cos(63.0 * r - 15.0 * time + (eddies - .5) * 1.15);
    float rings = smoothstep(.60, .98, crest) * smoothstep(.025, .09, r) * (1.0 - smoothstep(.12, .39, r));
    float flecks = noise(delta * 31.0 - vec2(.7, 2.1) * time);
    return mix(water, vec3(.65, .82, .78), sqrt(inletFlow) * (.70 * froth + (.045 + .11 * flecks) * rings));
  }
`;

export function createBasinInlet(ctx: RenderContext) {
  const { basin, objects, zone } = ctx.scene;
  const northRim = objects.find(o => o.id === 'rim-north');
  const rimTop = northRim ? northRim.at[1] + northRim.size[1] / 2 : basin.level + .16;
  // The curb-mounted return is supplied from below the floor, leaving the walks clear.
  const mount = new Group();
  mount.name = `${zone}/${basin.id}-pump-return`;
  mount.position.set(
    basin.min[0] + .27 * (basin.max[0] - basin.min[0]),
    rimTop,
    basin.min[1] - (northRim?.size[2] ?? .25) / 2,
  );
  const pipe = new CatmullRomCurve3([
    new Vector3(0, 0, 0), new Vector3(0, .118, 0), new Vector3(0, .217, .045),
    new Vector3(0, .233, .130), new Vector3(0, .197, .237),
  ]);
  const outlet = pipe.getPoint(1), axis = pipe.getTangent(1);
  const enamel = new Mesh(new TubeGeometry(pipe, 20, .042, 12, false),
    new MeshStandardMaterial({ color: '#426d6a', roughness: .48, metalness: .18 }));
  const collar = new LatheGeometry([
    new Vector2(.041, -.027), new Vector2(.054, -.027), new Vector2(.058, -.015),
    new Vector2(.058, .014), new Vector2(.052, .024), new Vector2(.036, .024),
    new Vector2(.036, -.027), new Vector2(.041, -.027),
  ], 16);
  const fittings = new Mesh(mergeGeometries([
    new CylinderGeometry(.076, .089, .040, 16).translate(0, .020, 0),
    collar.rotateX(Math.atan2(axis.z, axis.y)).translate(outlet.x, outlet.y, outlet.z),
    ...[-.048, .048].flatMap(x => [-.048, .048].map(z =>
      new CylinderGeometry(.010, .010, .012, 6).translate(x, .033, z))),
  ]), new MeshStandardMaterial({ color: '#89775b', roughness: .57, metalness: .24 }));
  enamel.receiveShadow = fittings.receiveShadow = true;

  const velocity = new Vector2(axis.y, axis.z).multiplyScalar(1.65);
  const flight = { value: 0 }, time = { value: 0 }, flow = { value: 0 };
  const jet = new Mesh(new CylinderGeometry(1, 1, 1, 12, 16, true), new ShaderMaterial({
    name: 'LockNineInlet',
    uniforms: { velocity: { value: velocity }, flight, seconds: time, flow },
    vertexShader: jetVertex, fragmentShader: jetFragment,
    transparent: true, depthWrite: false,
  }));
  jet.position.copy(outlet).addScaledVector(axis, .021);
  jet.visible = false;
  mount.add(enamel, fittings, jet);
  ctx.world.add(mount);

  const impact = new Vector2();
  const fallTime = (height: number) =>
    (velocity.x + Math.sqrt(velocity.x ** 2 + 2 * gravity * height)) / gravity;
  const mouthY = mount.position.y + jet.position.y, mouthZ = mount.position.z + jet.position.z;
  return {
    impact,
    update(level: number, seconds: number, visible: boolean, amount: number) {
      mount.visible = visible;
      jet.visible = visible && amount > 0;
      if (!jet.visible) return;
      const fall = mouthY - level;
      // Extend the jet into wave troughs; the water surface clips the submerged tip.
      flight.value = fallTime(fall + .034);
      time.value = seconds;
      flow.value = amount;
      impact.set(mount.position.x, mouthZ + velocity.y * fallTime(fall));
    },
  };
}
