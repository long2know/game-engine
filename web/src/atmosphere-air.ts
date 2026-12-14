import { Color, Vector3 } from 'three';
import type { SceneFile } from './scene';

export function airUniforms(scene: SceneFile) {
  return {
    toSun: { value: new Vector3(...scene.sun.toSun).normalize() },
    sunTint: { value: new Color(...scene.sun.color) },
    airTint: { value: new Color(...scene.sky.tint).multiplyScalar(scene.sky.radiance / 3.15) },
  };
}

export const airGLSL = /* glsl */`
  uniform vec3 toSun, sunTint, airTint;

  vec3 horizonAir(vec3 ray) {
    float towardSun = smoothstep(.04, .98, dot(ray, toSun));
    return mix(airTint * vec3(1.01, 1.10, 1.15), sunTint * vec3(1.54, 1.43, 1.36), .70 * towardSun);
  }
`;

export const canalAirGLSL = /* glsl */`
  ${airGLSL}
  uniform float waterline;

  vec3 canalAir(vec3 radiance, vec3 point, float depth) {
    vec3 travel = point - cameraPosition;
    float distanceToEye = max(length(travel), .0001);
    vec3 ray = travel / distanceToEye;
    // Only the part of the sightline north of the opening accumulates exterior haze.
    float outside = max(0.0, min(distanceToEye, depth / max(-ray.z, .0001)) - 1.25);
    float height = max(0.0, point.y - .5 * outside * ray.y - waterline);
    float density = .33 + .67 * exp(-height / 1.9);
    vec3 transmittance = exp(-vec3(.066, .059, .052) * density * outside);
    return radiance * transmittance + horizonAir(ray) * (1.0 - transmittance);
  }
`;
