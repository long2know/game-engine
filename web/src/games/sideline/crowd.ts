import { MathUtils, Vector3, type MeshBasicMaterial } from 'three';

type Score = { tick: number; homeScore: number; awayScore: number };

// Use the live score, not the replay cursor. A rewind must not celebrate a goal twice.
export function crowdResponse() {
  const value = new Vector3();
  let previous: Score | undefined, goal = -Infinity, side = 0;
  function update(seconds: number, score: Score, attack: number) {
    if (!previous || score.tick < previous.tick) {
      value.set(0, 0, 0);
      goal = -Infinity;
    } else if (score.homeScore > previous.homeScore || score.awayScore > previous.awayScore) {
      goal = seconds;
      side = score.homeScore > previous.homeScore ? 1 : -1;
    }
    previous = score;
    if (!seconds) return;
    const age = seconds - goal;
    const cheer = MathUtils.smoothstep(age, 0, .48) * (1 - MathUtils.smoothstep(age, 1.48, 3.2));
    const dt = Math.max(0, seconds - value.x);
    value.x = seconds;
    value.y = MathUtils.damp(value.y, Math.max(attack, side > 0 ? cheer : 0), 7, dt);
    value.z = MathUtils.damp(value.z, Math.max(-attack, side < 0 ? cheer : 0), 7, dt);
  }
  return { value, update };
}

export function animateCrowd(material: MeshBasicMaterial) {
  const response = crowdResponse();
  const cutaway = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    cutaway.call(material, shader, renderer);
    shader.uniforms.crowd = response;
    shader.vertexShader = 'varying float sectionSeed;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      sectionSeed = fract(float(gl_VertexID / 4) * .618034);
    `);
    // Each spectator has two poses half an atlas apart. Only the upper body
    // rises; keep the seat fixed and sample the original gradients at seams.
    shader.fragmentShader = 'uniform vec3 crowd;\nvarying float sectionSeed;\n' +
      shader.fragmentShader.replace('#include <map_fragment>', `
        vec2 seat = vMapUv * vec2(64.0, 16.0);
        float fan = fract(floor(seat.x) * .75488 + sectionSeed);
        float support = seat.y < 10.0 ? crowd.z : crowd.y;
        float response = fract(fan * 17.0 + sectionSeed * 5.0);
        float stand = smoothstep(.04 + .63 * fan, .34 + .63 * fan, support) * smoothstep(.05, .37, response);
        float sway = sin(crowd.x * (1.65 + 1.3 * fan) + 23.0 * fan);
        float upper = smoothstep(.1, .48, fract(seat.y));
        vec2 uv = vMapUv;
        uv.y -= .5 * step(.51, stand);
        uv.y -= upper * ((.09 + .05 * response) * stand + (.012 + .021 * stand) * sway) / 16.0;
        uv.x -= upper * (.025 + .045 * stand) * sway / 64.0;
        diffuseColor *= textureGrad(map, uv, dFdx(vMapUv), dFdy(vMapUv));
      `);
  };
  return response.update;
}
