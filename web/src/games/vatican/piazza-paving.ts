import * as THREE from 'three';
import { brush } from './art';
import { arms, fountains, obeliskZ, plaque, sides, type Yard } from './piazza-stone';
import { portico, squareScale } from './route';
import { cityEdge } from './rome/sites';
import type { CommonSurfaces } from './surfaces';

const width = 180, depth = (cityEdge - portico) / squareScale;

function occlusion() {
  const canvas = document.createElement('canvas');
  canvas.width = 1536;
  canvas.height = 1280;
  const c = brush(canvas);
  c.setTransform(canvas.width / width, 0, 0, canvas.height / depth, canvas.width / 2, 0);
  c.fillStyle = 'white';
  c.fillRect(-width / 2, 0, width, depth);
  c.globalCompositeOperation = 'multiply';
  const shade = (x: number, z: number, inner: number, outer: number, grey: string) => {
    const g = c.createRadialGradient(x, z, inner, x, z, outer);
    g.addColorStop(0, grey);
    g.addColorStop(1, 'white');
    c.fillStyle = g;
    c.fillRect(x - outer, z - outer, outer * 2, outer * 2);
  };
  shade(0, obeliskZ, 1.84, 3.75, '#212121');
  for (const side of sides) {
    shade(side * fountains.x, fountains.z, fountains.r - .05, fountains.r + 1.51, '#252525');
    for (const dz of [-1, 1]) shade(side * 5.122, obeliskZ + dz * 5.122, .41, 1.15, '#393939');
    for (let j = 0; j <= arms.bays; j++) {
      const a = THREE.MathUtils.lerp(arms.start, arms.end, j / arms.bays);
      const x = (r: number) => side * (arms.focus + Math.cos(a) * r);
      const z = (r: number) => arms.z + Math.sin(a) * r;
      shade(x(38.6), z(38.6), 3.2, 7.62, '#cecece');
      for (const r of arms.radii) shade(x(r), z(r), .613, 1.414, '#555555');
    }
  }
  return new THREE.CanvasTexture(canvas);
}

// Cut the travertine ribbons and compass directly into the lit cobbles.
// This keeps even the long sightline level and free of coplanar decals.
const stonework = /* glsl */`
  varying vec2 vSquare;
  float fillet(float d, float halfWidth) {
    float edge = clamp(fwidth(d) * .59, .002, .29);
    return 1. - smoothstep(halfWidth - edge, halfWidth + edge, abs(d));
  }
  vec3 piazzaStone(vec3 basalt) {
    vec2 p = vSquare;
    vec2 v = p - vec2(0., ${obeliskZ.toFixed(5)});
    float r = length(v);
    float mottling = texture2D(strata, p * .136).g;
    vec3 cream = vec3(.53,.486,.41) * (.82 + .31 * mottling + .14 * basalt.r);
    float border = length(vec2(max(.0, abs(v.x) - ${arms.focus.toFixed(5)}), v.y));
    float spoke = abs(dot(abs(v), vec2(.63, -.776)));
    float lanes = max(fillet(abs(v.x) - 4.12, .151), fillet(abs(v.y) - 3.22, .152));
    float crosswalk = max(fillet(spoke, .127) * step(5.6, r), lanes);
    float frame = max(fillet(border - 32.81,.16), fillet(border - 31.53,.115));
    float lengthwise = fillet(abs(v.x) - 4.12, .151) * step(v.y, -27.0);
    float bands = max(frame, max(lengthwise, crosswalk * step(border, 32.81)));
    float fountain = length(vec2(abs(v.x) - ${fountains.x.toFixed(4)}, v.y));
    bands = max(bands, fillet(fountain - 4.1,.165));
    bands = max(bands, max(fillet(r - 6.61,.23), fillet(r - 6.03,.065)));
    // Meridian and shadow marks on the north arm of the transverse axis.
    bands = max(bands, fillet(v.y,.043) * step(7.1,v.x) * step(v.x,32.0));
    vec3 pavers = basalt * (.58 + .37 * mottling + .16 * texture2D(strata, p * .053).b);
    return mix(pavers, cream, bands);
  }
`;

function markers({ b }: Yard) {
  const winds = ['Tramontana', 'Tramont. Greco', 'Greco', 'Greco Levante', 'Levante', 'Levante Scirocco',
    'Scirocco', 'Ostro Scirocco', 'Ostro', 'Ostro Libeccio', 'Libeccio', 'Ponente Libeccio',
    'Ponente', 'Ponente Maestro', 'Maestro', 'Tramont. Maestro'];
  const plate = plaque('Rosa dei venti / sixteen marbles', 1024, 640, c => {
    for (const [i, label] of winds.entries()) {
      const x = (i % 4) * 256 + 128, y = Math.floor(i / 4) * 160 + 80;
      c.fillStyle = '#eadbc0';
      c.fillRect(x - 128, y - 80, 256, 160);
      c.lineWidth = 4;
      c.strokeStyle = '#875849';
      c.beginPath();
      c.ellipse(x, y, 119, 71, 0, 0, 2 * Math.PI);
      c.stroke();
      c.fillStyle = '#574236';
      c.textAlign = 'center';
      c.font = 'bold 19px Georgia, serif';
      c.fillText(label.toUpperCase(), x, y + 29, 196);
      c.beginPath();
      c.moveTo(x, y - 59);
      c.lineTo(x + 17, y);
      c.lineTo(x, y - 11);
      c.lineTo(x - 17, y);
      c.fill();
    }
  });
  for (let i = 0; i < winds.length; i++) {
    const yaw = Math.PI / 2 - i * Math.PI / 8;
    const disc = new THREE.CircleGeometry(1, 32).scale(.374, .282, 1).rotateX(-Math.PI / 2).rotateY(yaw);
    const uv = disc.getAttribute('uv');
    for (let j = 0; j < uv.count; j++)
      uv.setXY(j, (i % 4 + uv.getX(j)) / 4, (3 - Math.floor(i / 4) + uv.getY(j)) / 4);
    b.add(plate, disc, [6.61 * Math.sin(yaw), .008, obeliskZ + 6.61 * Math.cos(yaw)]);
  }
  const centre = plaque('Centro del colonnato', 256, 256, c => {
    c.fillStyle = '#e7d7b9';
    c.fillRect(0, 0, 256, 256);
    for (const r of [93, 114, 122]) {
      c.beginPath();
      c.arc(128, 128, r, 0, Math.PI * 2);
      c.lineWidth = r === 93 ? 4 : 9;
      c.strokeStyle = '#83493e';
      c.stroke();
    }
    c.fillStyle = '#43392b';
    c.font = 'bold 21px Georgia, serif';
    c.textAlign = 'center';
    c.fillText('CENTRO', 128, 108);
    c.fillText('DEL', 128, 136);
    c.fillText('COLONNATO', 128, 164);
  });
  for (const side of sides)
    b.add(centre, new THREE.CircleGeometry(.372, 36).rotateX(-Math.PI / 2), [arms.focus * side, .008, arms.z]);
}

export function paving(w: Yard, { paving: map, depth: relief }: CommonSurfaces) {
  map.repeat.set(width * squareScale / 2.4, depth * squareScale / 2.4);
  relief.repeat.copy(map.repeat);
  const stone = new THREE.MeshStandardMaterial({
    name: 'Piazza / basalt and travertine', map, bumpMap: relief, bumpScale: .016, roughness: .585,
    aoMap: occlusion(),
  });
  stone.userData.noShadow = true;
  stone.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec2 vSquare;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vSquare = position.xz;');
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', `${stonework}\nvoid main() {`)
      .replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = piazzaStone(diffuseColor.rgb);');
  };
  w.b.add(stone, new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2), [0, 0, depth / 2]);
  markers(w);
}
