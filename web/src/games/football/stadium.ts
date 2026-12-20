import * as THREE from 'three';
import { canvas, halfWidth, jerseyAtlas, post, print, randomStream, sunDirection, turf } from './stadium-art';
import { grandstands } from './stadium-bowl';
import { clearSightline, Fixtures, Panels, type Point, Uniforms } from './stadium-geometry';

const sides = [-1, 1], gold = 0xffd323, steel = 0xa6b4bf;
type Clock = { value: number };

export function daylight(scene: THREE.Scene, low: boolean, clock: Clock, center = 50) {
  const sun = new THREE.DirectionalLight(0xfff4e5, 3.25);
  sun.target.position.x = center;
  sun.position.copy(sun.target.position).addScaledVector(sunDirection, 96);
  sun.castShadow = !low;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { near: 24, far: 220, left: -73, right: 73, bottom: -68, top: 68 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -.00012;
  sun.shadow.normalBias = .018;
  sun.shadow.radius = 1.6;
  scene.add(sun, sun.target, new THREE.HemisphereLight(0xc6e3ff, 0xb0bd9e, 1.62));
  scene.fog = new THREE.Fog(0xc6dae5, 51, 408);
  scene.background = new THREE.Color(0xc8e2f2);

  const random = randomStream(917);
  const humidity = new THREE.DataTexture(Uint8Array.from({ length: 4096 }, () => random() * 255),
    64, 64, THREE.RedFormat);
  humidity.wrapS = humidity.wrapT = THREE.RepeatWrapping;
  humidity.minFilter = humidity.magFilter = THREE.LinearFilter;
  humidity.needsUpdate = true;
  const sky = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.ShaderMaterial({
    uniforms: { clock, sun: { value: sunDirection.clone().normalize() }, humidity: { value: humidity } },
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
        gl_Position = clip.xyww;
      }`,
    fragmentShader: `
      uniform vec3 sun;
      uniform sampler2D humidity;
      uniform float clock;
      varying vec3 direction;
      void main() {
        vec3 ray = normalize(direction);
        float altitude = max(0., ray.y);
        float glint = max(0., dot(ray, sun));
        vec3 blue = mix(vec3(.76,.875,.946), vec3(.046,.25,.56), pow(altitude, .49));
        vec2 uv = .031 * ray.xz / (.072 + altitude) + vec2(.00046 * clock, 0.);
        float vapor = .53 * texture2D(humidity, uv).r + .28 * texture2D(humidity, uv * 2.6).r
          + .14 * texture2D(humidity, uv * 6.3).r + .05 * texture2D(humidity, uv * 16.).r;
        float cloud = smoothstep(.54,.82,vapor) * smoothstep(.0,.17,altitude);
        vec3 sky = mix(blue, vec3(1.,.975,.935), cloud * .86);
        sky += vec3(1.,.81,.56) * (.23 * pow(glint, 12.) + .72 * pow(glint, 118.));
        gl_FragColor = vec4(sky, 1.);
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide, depthWrite: false, toneMapped: false,
  }));
  sky.frustumCulled = false;
  sky.renderOrder = 1000;
  scene.add(sky);
}

// Low uses a single union of projected silhouettes baked into the turf. Contact
// patches fill the small gaps under benches and equipment on both presets.
export function occlusion(low: boolean) {
  const ambient = new Path2D(), cast = new Path2D();
  function contact(x: number, z: number, w: number, d: number) {
    ambient.moveTo(x + w, z);
    ambient.ellipse(x, z, w, d, 0, 0, Math.PI * 2);
  }
  function project(a: Point, b: Point, r: number) {
    if (!low) return;
    const x = a[0] - a[1] * sunDirection.x, z = a[2] - a[1] * sunDirection.z;
    const dx = b[0] - b[1] * sunDirection.x - x, dz = b[2] - b[1] * sunDirection.z - z;
    const scale = r / Math.hypot(dx, dz), u = dz * scale, v = -dx * scale;
    cast.moveTo(x + u, z + v);
    cast.lineTo(x + dx + u, z + dz + v);
    cast.lineTo(x + dx - u, z + dz - v);
    cast.lineTo(x - u, z - v);
    cast.closePath();
  }
  function paint(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = '#051d2e4f';
    ctx.fill(ambient);
    ctx.fillStyle = '#05193168';
    ctx.fill(cast);
  }
  return { contact, project, paint };
}

export type Shade = ReturnType<typeof occlusion>;

function goalPosts(scene: THREE.Scene, low: boolean, shade: Shade) {
  const posts = new Fixtures(), tips: Point[] = [];
  const orange = new THREE.MeshLambertMaterial({ color: 0xff520c });
  const pylons = new THREE.InstancedMesh(new THREE.BoxGeometry(1 / 9, .5, 1 / 9), orange, 12);
  pylons.castShadow = !low;
  function pole(a: Point, b: Point, r: number, ink = gold) {
    posts.rod(ink, a, b, r);
    shade.project(a, b, r);
  }
  let i = 0, rear = 8;
  for (const s of sides) {
    const x = 50 + s * 60, base = x + s * 1.94;
    const h = 10 / 3 - .066;
    const arc = new THREE.CubicBezierCurve3(new THREE.Vector3(base, 1.96, 0), new THREE.Vector3(base, h, 0),
      new THREE.Vector3(x + 1.15 * s, h, 0), new THREE.Vector3(x, h, 0)).getPoints(9);
    for (let j = 1; j < arc.length; j++) pole(arc[j - 1].toArray(), arc[j].toArray(), .099);
    pole([base, 0, 0], [base, 2.04, 0], .25, 0x07354a);
    posts.oval(0x053543, [base, 2.04, 0], .253, .05, .253);
    posts.rod(0x23d6c2, [base, 1.74, 0], [base, 1.86, 0], .257);
    posts.rod(0xffbf41, [base, 1.64, 0], [base, 1.7, 0], .257);
    shade.contact(base, 0, .43, .39);
    pole([x, h, -post - .055], [x, h, post + .055], .066);
    for (const side of sides) {
      const z = side * (post + .055), top: Point = [x, 15, z];
      pole([x, h, z], top, .055);
      posts.oval(gold, [x, h, z], .067, .067, .067);
      tips.push(top);
      for (const end of [50, 60]) {
        const px = 50 + s * (end + 1 / 18), pz = side * (halfWidth + 1 / 18);
        pylons.setMatrixAt(i++, new THREE.Matrix4().makeTranslation(px, .25, pz));
        shade.project([px, 0, pz], [px, .5, pz], .067);
      }
      pylons.setMatrixAt(rear++, new THREE.Matrix4().makeTranslation(x + 3 * s, .25, side * 20 / 3));
    }
  }
  pylons.count = 8;
  scene.add(pylons);
  clearSightline(posts.add(scene, low, true));
  return { tips, pylons };
}

function pennants(scene: THREE.Scene, clock: Clock, flags: Point[], streamers: Point[]) {
  const cloth = new Panels();
  function fabric([x, y, z]: Point, length: number, height: number, inks: number[]) {
    const at = (u: number, v: number): Point => [x + u * length, y - v * height - u * .12, z - .52 * u * length];
    inks.forEach((ink, i) => {
      const top = i / inks.length, bottom = (i + 1) / inks.length;
      for (let j = 0; j < 9; j++) {
        const a = j / 9, b = (j + 1) / 9;
        cloth.quad(at(a, bottom), at(b, bottom), at(b, top), at(a, top), ink, .77, [a, 0, b, 1]);
      }
    });
  }
  for (const p of flags) {
    const width = p[1] > 30 ? 2.8 : 1.55;
    fabric(p, width, width * .56, [0x0c5469, 0x2fc8b4, 0xffc244]);
  }
  for (const p of streamers) fabric(p, 1.08, .13, [0xff521b]);
  const mesh = cloth.add(scene, null, 0, true);
  clearSightline(mesh.material);
  const clip = mesh.material.onBeforeCompile;
  mesh.material.onBeforeCompile = (shader, renderer) => {
    clip(shader, renderer);
    shader.uniforms.clock = clock;
    shader.vertexShader = 'uniform float clock;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      float wave = sin(uv.x * 7. - clock * 4. + position.x * .6 + position.z);
      transformed.y += .085 * uv.x * wave;
      transformed.z += .31 * uv.x * wave;
    `);
  };
}

export function local([x, y, z]: Point, turn: number) {
  const c = Math.cos(turn), s = Math.sin(turn);
  return (right: number, up: number, forward = 0): Point =>
    [x + right * c + forward * s, y + up, z - right * s + forward * c];
}

export function along(a: Point, b: Point, t: number): Point {
  return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2])];
}

function sidelines(scene: THREE.Scene, low: boolean, shade: Shade) {
  const kit = new Fixtures(), labels = new Panels(), trim = new Panels();
  const uniforms = new Uniforms(low), atlas = jerseyAtlas();
  const random = randomStream(4299);
  const ctx = canvas(768, 128);
  ctx.textAlign = 'center';
  ctx.font = '900 98px sans-serif';
  for (let i = 0; i < 6; i++) {
    const x = i * 128;
    ctx.fillStyle = '#ff7b2a';
    ctx.fillRect(x, 0, 128, 128);
    ctx.fillStyle = '#1a1a21';
    ctx.fillText(i ? String(i * 10) : 'G', x + 64, 101, 112);
  }
  for (const s of sides) {
    const home = s > 0;
    const shirt = home ? 0x083854 : 0xfffefa, stripe = home ? 0x0de2cc : 0xec3520;
    const helmet = home ? 0x034357 : 0xe72f17, pants = home ? 0xdae6ea : 0xd82a1b;
    const white = 0xf6faf5, dark = 0x102235, crest = home ? stripe : white;
    let next = 0;
    function shell(center: Point, turn: number, worn: boolean) {
      const at = local(center, turn), cage = home ? 0xd9eced : 0x461b20;
      kit.oval(helmet, center, .157, .15, .167, turn);
      kit.oval(0x132532, at(0, -.025, .147), .12, .043, .054, turn);
      kit.rod(cage, at(-.105, -.104, .183), at(.105, -.104, .183), .014);
      for (const d of sides) {
        kit.rod(cage, at(.13 * d, .002, .093), at(.09 * d, -.113, .183), .013);
        if (!low && worn) kit.rod(white, at(.123 * d, -.055, .058), at(.04 * d, -.154, .142), .01);
      }
      const band = (d: number, a: number) => at(d * .021, Math.sin(a) * .16, Math.cos(a) * .177);
      for (let i = 0; i < 5; i++) {
        const a = i * Math.PI / 5, b = (i + 1) * Math.PI / 5;
        trim.quad(band(-1, a), band(1, a), band(1, b), band(-1, b), crest);
      }
    }

    function person(x: number, z: number, role: 'reserve' | 'seated' | 'coach' | 'crew') {
      const seated = role === 'seated', crew = role === 'crew', player = seated || role === 'reserve';
      const pose = Math.floor(random() * 6), bare = player && (seated || pose >= 4);
      const skin = [0x694129, 0x995c3c, 0xb87a54, 0xe4ab83, 0x573328][Math.floor(random() * 5)];
      const top = player ? shirt : crew ? 0x232c38 : random() > .5 ? helmet : 0xe0e3db;
      const leg = player ? pants : crew ? 0x414758 : 0xab9e81;
      const turn = (home ? Math.PI : 0) - s * (crew ? -.12 :
        (50 - x) * .015 + (random() - .5) * (seated ? .51 : 1.78));
      const at = local([x, 0, z], turn);
      const hip = seated ? .674 : .965 + random() * .136 - (pose === 3 ? .079 : 0);
      const reach = (player ? .55 : .51) + random() * .035;
      const lean = seated ? .36 + random() * .38 : pose === 3 ? .46 : crew ? .29 : random() * .17;
      const shift = (random() - .5) * .22;
      const chest = (dx: number, y: number, f = 0) => at(dx + y * shift, hip + y, f + y * lean);
      const head = chest(0, reach + .272, .041);
      const wide = player ? .258 + .046 * random() : .219;
      const stride = (random() - .5) * .44, stance = .143 + random() * .117;
      const collar = chest(0, reach + .099);
      const number = player ? atlas.slot(home, next++) : 0;
      uniforms.fit(top, chest(0, .043), collar, turn, [
        [0, .187, .141], [.24, .207, .151], [.76, wide, .194], [.9, wide, .165], [1, .114, .096],
      ], number);
      kit.oval(leg, at(0, hip), .23, .147, .166, turn);
      kit.oval(home ? dark : 0x931d21, chest(0, .057), .222, .04, .171, turn);
      kit.rod(skin, chest(0, reach + .065), head, .083);
      const headTurn = turn + (random() - .5) * .81;
      const face = local(head, headTurn);
      if (player && !bare) {
        kit.oval(skin, face(0, -.074, .073), .11, .115, .118, headTurn);
        shell(head, headTurn, true);
      } else {
        const hair = random() < .8 ? 0x2a1c18 : 0x5b3824;
        kit.oval(skin, face(0, -.014, .015), .116, .149, .129, headTurn);
        kit.oval(bare ? hair : crew ? dark : helmet, face(0, .069, -.014), .126, .089, .14, headTurn);
        if (!bare) kit.oval(crew ? dark : helmet, face(0, .046, .117), .129, .027, .118, headTurn);
        kit.rod(0x241e20, face(-.075, 0, .128), face(.075, 0, .128), bare ? .013 : .027);
        if (!low && bare && pose % 2) kit.oval(hair, face(0, -.11, .081), .083, .049, .052, headTurn);
        if (!player) {
          kit.oval(dark, face(.123, -.009, 0), .04, .069, .069, headTurn);
          kit.rod(0x1a242d, face(.126, -.024, .01), face(.063, -.086, .166), .013);
        }
      }

      for (const d of sides) {
        const foot = seated ? .59 + random() * .15 : stride * d;
        const thigh = at(d * .115, hip);
        const knee = at(d * stance * .87, seated ? .594 : hip * .51, seated ? .48 : foot * .56 + .079);
        const ankle = at(d * stance, .116, foot);
        uniforms.fit(leg, thigh, knee, turn, [[-.08, .1], [.21, .126, .145], [.76, .098], [1.09, .091]]);
        uniforms.fit(player ? shirt : leg, knee, ankle, turn, [[-.07, .073], [.31, .087], [.87, .055], [1.1, .061]]);
        kit.oval(player && !home ? 0xc4291c : dark, at(d * stance, .077, foot + .063), .085, .077, .166, turn);
        if (player) {
          kit.rod(stripe, along(knee, ankle, .27), along(knee, ankle, .37), .088);
          const seam = (p: Point, w: number, side: number) => local(p, turn)(d * w, 0, side * .035);
          trim.quad(seam(thigh, .12, -1), seam(thigh, .12, 1), seam(knee, .103, 1), seam(knee, .103, -1),
            home ? dark : white);
        }

        const arm = chest(d * (wide - .014), reach);
        const folded = pose === 1, hipRest = pose === 2 || (pose === 0 && d === -1);
        const hold = !seated && d === 1 && pose === 4 && player;
        const drink = !seated && d === 1 && pose === 5;
        const elbow = seated ? at(d * .27, hip + .22, .48) :
          chest(d * (hipRest ? .428 : .326), reach - .306, folded || drink || crew ? .159 : -.013);
        const hand = seated ? at(d * .105, hip + .112, .713) :
          crew ? chest(d * .185, .345, .37) :
          drink ? chest(.127, reach + .164, .272) :
          folded ? chest(-d * .024, .327, .233) :
          hipRest ? chest(d * .215, .12, .102) :
          pose === 3 ? at(d * .225, hip - .119, .348) : chest(d * (hold ? .431 : .29), -.088, .085);
        const sleeve = player && random() < .23 ? (home ? white : 0x921c22) : skin;
        uniforms.fit(top, arm, elbow, turn, [[-.31, .057], [-.071, player ? .143 : .11], [.21, .13], [.55, .1]]);
        kit.rod(player ? stripe : top, along(arm, elbow, .401), along(arm, elbow, .55), .115);
        kit.rod(sleeve, along(arm, elbow, .47), elbow, .079);
        uniforms.fit(sleeve, elbow, hand, turn, [[-.114, .06], [.166, .075], [.94, .047]]);
        kit.oval(player && !drink ? crest : skin, hand, .058, .078, .064, turn);
        if (hold) shell(at(.446, hip - .267, .103), turn + .88, false);
        if (drink) kit.rod(0x10a687, hand, chest(.161, reach + .41, .33), .06);
        shade.contact(ankle[0], ankle[2], .14, .15);
        shade.project(ankle, knee, .089);
        shade.project(knee, thigh, .114);
        shade.project(arm, elbow, .115);
        shade.project(elbow, hand, .065);
      }
      if (!player && !crew && pose === 1) kit.box(0x293643, chest(0, .27, .314), .36, .27, .032, turn);
      shade.contact(x, z, .424, .28);
      shade.project(at(0, hip - .095), head, .22);
    }

    for (let x = 0; x <= 100; x += 10) {
      const z = s * (halfWidth + 2.52), slot = Math.min(x, 100 - x) / 10;
      for (const d of sides) {
        labels.quad([x - .4 * d, 0, z + d * .31], [x + .4 * d, 0, z + d * .31],
          [x + .4 * d, .59, z], [x - .4 * d, .59, z], 0xffffff, .83,
          [(slot + .01) / 6, .01, (slot + .99) / 6, .99]);
      }
      shade.contact(x, z, .55, .39);
    }
    for (const x of [34, 43, 57, 66]) {
      const z = s * 37.07;
      kit.box(steel, [x, .49, z], 6.32, .11, .66);
      kit.box(helmet, [x, .95, z + s * .29], 6.34, .52, .11);
      kit.box(stripe, [x, 1.13, z + s * .29], 6.36, .068, .12);
      for (const dx of [-2.62, 0, 2.62]) {
        kit.box(steel, [x + dx, .24, z], .13, .48, .62);
        kit.box(steel, [x + dx, .81, z + s * .36], .075, .69, .09);
      }
      const direction = x % 2 ? -1 : 1;
      for (const dx of [-2.3, -.94, .39]) person(x + dx * direction, z - s * .091, 'seated');
      const gear = x + 2.12 * direction;
      shell([gear, .723, z - s * .06], home ? 2.49 : .57, false);
      kit.box(white, [gear, .947, z + s * .205], .43, .565, .06);
      kit.box(stripe, [gear, .734, z + s * .167], .435, .076, .024);
      kit.oval(0x152c42, [gear - .23, .208, z - .713 * s], .598, .226, .279);
      shade.project([x - 3, .71, z], [x + 3, .71, z], .59);
      shade.contact(x, z, 3.47, .6);
    }
    for (const x of [30, 50, 70]) {
      const z = s * 36.68;
      kit.box(0x1f394b, [x, .54, z], 2.57, .93, 1.13);
      kit.box(steel, [x, 1.03, z], 2.68, .1, 1.22);
      for (const d of sides) {
        const dx = x + d * .62;
        kit.rod(0xfd5719, [dx, 1.08, z], [dx, 1.87, z], .34);
        kit.rod(white, [dx, 1.576, z], [dx, 1.72, z], .346);
        kit.oval(0xf5f4e9, [dx, 1.87, z], .38, .088, .38);
        kit.box(0xf5f4e9, [dx, 1.22, z - s * .376], .13, .11, .2);
      }
      shade.contact(x, z, 1.67, .72);
      shade.project([x - 1.05, 1, z], [x + 1.05, 1, z], .8);
    }
    for (const x of [38.54, 47.65, 61.45, 73.3]) {
      const z = s * 36.19;
      kit.box(0x253344, [x, .48, z], 1.31, .758, .88);
      for (const h of [.15, .71, .877]) kit.box(steel, [x, h, z], 1.34, .048, .91);
      for (let k = 0; k < 4; k++) {
        const dx = x + k * .231 - .34;
        kit.rod(0x018b71, [dx, .9, z], [dx, 1.216, z], .086);
        kit.oval(0xff661b, [dx, 1.224, z], .081, .052, .081);
      }
      shade.contact(x, z, .81, .5);
    }
    for (const x of [27.34, 32.6, 41.83, 47.4, 57.2, 68.85, 73.2]) {
      person(x, s * (29.64 + random() * .93), 'coach');
    }
    for (const mid of [27.8, 35.2, 42.1, 51.25, 62.26, 71.24]) {
      const flip = random() < .5 ? -1 : 1;
      for (const [dx, dz] of [[-1.72, 1.76], [-.69, .15], [.55, .91], [1.48, 2.84]]) {
        person(mid + flip * dx + random() * .53, s * (31.15 + dz + random() * 1.02), 'reserve');
      }
    }
    for (const x of [4, 17, 83, 96]) {
      const z = s * (33.7 + random() * 1.6);
      for (const d of [-1, 1]) kit.rod(0x1a2738, [x, 1.36, z], [x + d * .44, 0, z - s * .33], .038);
      kit.rod(0x1a2738, [x, 1.36, z], [x, 0, z + s * .52], .045);
      kit.box(0x364154, [x, 1.59, z], .52, .44, .69);
      kit.box(0x121825, [x, 1.56, z - s * .58], .39, .33, .63);
      kit.box(0xcdd5d4, [x, 1.61, z - s * .39], .42, .36, .09);
      person(x + .25, z + s * .82, 'crew');
    }
  }
  kit.add(scene, low, true);
  uniforms.add(scene, atlas.map, low);
  trim.add(scene, null, 0, true);
  labels.add(scene, print(ctx), .4);
}

export function createStadium(scene: THREE.Scene, low: boolean): { update(college: boolean, timeSeconds: number): void } {
  const clock = { value: 0 }, shade = occlusion(low);
  daylight(scene, low, clock);
  const flags = grandstands(scene, low);
  const { tips, pylons } = goalPosts(scene, low, shade);
  pennants(scene, clock, flags, tips);
  sidelines(scene, low, shade);
  const layout = turf(scene, low, shade.paint);
  return {
    update(college, timeSeconds) {
      layout(college);
      pylons.count = college ? 12 : 8;
      clock.value = timeSeconds;
    },
  };
}
