import { platforms } from './layout';

// The continuous runs of diffusers in station-metro and station-rail. Integrate
// along each strip instead of snapping the nearest point light between bays.
export const platformLight = /* glsl */`
  void railLight(vec3 p, vec3 n, vec3 ray, float rough, inout vec3 diffuse, inout vec3 specular) {
    bool metro = p.x < 2500.;
    float x = p.x - (metro ? ${platforms.colosseo[0]}. : ${platforms.termini[0]}.);
    float start = metro
      ? (p.z > 6100. ? ${platforms.colosseo[2]}. : p.z > 5500. ? ${platforms.cavour[2]}. : ${platforms['termini-metro'][2]}.)
      : (p.z > 21000. ? ${platforms.termini[2]}. : ${platforms.fiumicino[2]}.);
    float z = p.z - start;
    float along = abs(z - 20.);
    float hall = (1. - smoothstep(46., 55., along)) * (1. - smoothstep(13., 19., abs(x)));
    float height = (metro ? -13.49 : 5.326) - p.y;
    float above = saturate(.5 + .5 * n.y);
    float tunnel = 1. - smoothstep(1.55, 2.1, abs(x));
    if (metro) {
      diffuse = vec3(.074, .087, .103) + vec3(.44, .53, .63) * tunnel * (.53 + .57 * above);
      specular = vec3(.058, .084, .114);
    }
    if (hall <= .0) return;
    vec2 bars = metro ? vec2(2.54, 5.91) : vec2(2.56, 5.79);
    vec2 dx = bars - x;
    vec2 energy = inversesqrt(1.42 + dx * dx + height * height);
    vec2 facing = (dx * n.x + height * n.y) * energy;
    float panels = dot(energy, max(vec2(.0), .20 + .8 * facing));
    float period = metro ? 4. : 8.;
    float bay = (metro ? 2. : 0.) - z;
    float falloff = .92 + .08 * cos(6.2831853 * bay / period);
    // Project the reflected ray onto the same fixtures, with a broader
    // footprint for satin and scuffed surfaces than for glass and chrome.
    float t = height / max(.035, ray.y);
    vec2 strip = abs(ray.x * t - dx);
    float spread = .058 + rough * rough * abs(t);
    float end = abs(fract((bay - ray.z * t) / period + .5) - .5);
    float line = (1. - smoothstep(.07, .17 + spread, min(strip.x, strip.y)))
      * (1. - smoothstep(metro ? .41 : .35, .5, end)) * smoothstep(.04, .21, ray.y)
      * smoothstep(.0, .21, height) / (1. + 5.2 * spread);
    if (metro) {
      vec3 white = start == ${platforms.cavour[2]}. ? vec3(.82, 1., 1.06) : vec3(1.06, .961, .84);
      float wall = smoothstep(4.6, 8.2, x);
      vec3 glow = mix(vec3(.183, .231, .306), vec3(.53, .419, .332), wall * (.5 + .5 * n.x));
      // Light from the stairwells returns across the platform between
      // pools of warm light underneath the illuminated wall signs.
      vec3 stair = vec3(9.35 - x, height, mod(8. - z, 32.) - 16.);
      float gate = 1. - smoothstep(2., 15., length(stair));
      vec3 signLight = vec3(8.13 - x, height - 1.4, mod(-z, 4.) - 2.);
      float lamp = max(.0, dot(n, signLight)) / (1. + dot(signLight, signLight))
        * (1. - smoothstep(1., 2., abs(signLight.z))) * smoothstep(2.2, 3.2, abs(stair.z));
      diffuse += hall * (glow + white * panels * 4.07 * falloff + vec3(1.16, .96, .73) * lamp
        + vec3(.65, .82, 1.04) * gate * saturate(.21 + dot(n, stair) / max(.1, length(stair))));
      specular += hall * (glow * (.29 + .65 * saturate(ray.y)) + white * 7.2 * line);
    } else {
      // The airport has a second glazed wall facing the apron. At
      // Termini that side is in the warm shade of the concourse.
      bool airside = start == ${platforms.fiumicino[2]}.;
      vec3 window = normalize(vec3(-.71, .61, .79));
      vec3 sky = vec3(.738, .871, 1.02) * saturate(.146 + dot(n, window));
      float rim = saturate(dot(n, vec3(.81, .29, -.51)));
      vec3 returnLight = airside ? vec3(1.24, 1.34, 1.49) * rim : vec3(.417, .318, .244) * rim;
      vec3 floorLight = vec3(.241, .204, .166) * (.7 - .52 * n.y);
      diffuse = mix(diffuse, .254 * diffuse + sky + returnLight + floorLight + vec3(.946, .856, .77) * panels, hall);
      specular += hall * (vec3(4.1, 4.06, 3.89) * line + vec3(.57, .71, .93) * saturate(dot(ray, window)));
    }
  }
`;
