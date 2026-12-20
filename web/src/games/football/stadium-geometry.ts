import * as THREE from 'three';

export type Point = [number, number, number];
type UV = [number, number, number, number];

// The broadcast boom can travel behind the nearer stand or a goal. Cut away only
// that foreground structure; do not change the player's camera or its shadow pass.
export function clearSightline(material: THREE.Material) {
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      vec3 p = cameraPosition + mvPosition.xyz * mat3(viewMatrix);
      if (mvPosition.z > -40. && (
          (p.z > 34. && cameraPosition.z > 35.) ||
          (p.x < -9. && cameraPosition.x < -9. && viewMatrix[0].z < -.2) ||
          (p.x > 109. && cameraPosition.x > 109. && viewMatrix[0].z > .2)))
        gl_Position.z = -2. * gl_Position.w;
    `);
  };
}

// Stadium ribbons, stepped decks and seat rows each need just one indexed surface.
export class Panels {
  private positions: number[] = [];
  private colors: number[] = [];
  private uvs: number[] = [];
  private indices: number[] = [];

  quad(a: Point, b: Point, c: Point, d: Point, ink: number, shade = 1, uv?: UV, light = 1) {
    const i = this.positions.length / 3;
    this.positions.push(...a, ...b, ...c, ...d);
    this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
    const { r, g, b: blue } = new THREE.Color(ink).multiplyScalar(light);
    this.colors.push(r * shade, g * shade, blue * shade, r * shade, g * shade, blue * shade,
      r, g, blue, r, g, blue);
    if (uv) {
      const [l, bottom, right, top] = uv;
      this.uvs.push(l, bottom, right, bottom, right, top, l, top);
    }
  }

  add(scene: THREE.Scene, map: THREE.Texture | null = null, alphaTest = 0, doubleSided = false) {
    const geometry = new THREE.BufferGeometry();
    geometry.setIndex(this.indices);
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    if (map) geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
      map, vertexColors: true, toneMapped: false, alphaTest,
      side: doubleSided ? THREE.DoubleSide : THREE.FrontSide,
    }));
    scene.add(mesh);
    return mesh;
  }
}

type Instance = [THREE.Matrix4, number];
const up = new THREE.Vector3(0, 1, 0);

export class Fixtures {
  private boxes: Instance[] = [];
  private rods: Instance[] = [];
  private ovals: Instance[] = [];

  box(ink: number, at: Point, width: number, height: number, depth: number, angle = 0) {
    const matrix = new THREE.Matrix4().makeRotationY(angle).scale(new THREE.Vector3(width, height, depth));
    this.boxes.push([matrix.setPosition(...at), ink]);
  }

  oval(ink: number, at: Point, x: number, y: number, z: number, angle = 0) {
    const matrix = new THREE.Matrix4().makeRotationY(angle).scale(new THREE.Vector3(x, y, z));
    this.ovals.push([matrix.setPosition(...at), ink]);
  }

  rod(ink: number, a: Point, b: Point, radius: number) {
    const p = new THREE.Vector3(...a), axis = new THREE.Vector3(...b).sub(p);
    const center = p.addScaledVector(axis, .5), scale = new THREE.Vector3(radius, axis.length(), radius);
    const turn = new THREE.Quaternion().setFromUnitVectors(up, axis.normalize());
    this.rods.push([new THREE.Matrix4().compose(center, turn, scale), ink]);
  }

  add(scene: THREE.Scene, low: boolean, shadows: boolean) {
    const material = new THREE.MeshLambertMaterial();
    function add(items: Instance[], geometry: THREE.BufferGeometry) {
      const mesh = new THREE.InstancedMesh(geometry, material, items.length);
      items.forEach(([matrix, ink], i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, new THREE.Color(ink));
      });
      mesh.castShadow = mesh.receiveShadow = shadows && !low;
      scene.add(mesh);
    }
    if (this.boxes.length) add(this.boxes, new THREE.BoxGeometry());
    if (this.rods.length) add(this.rods, new THREE.CylinderGeometry(1, 1, 1, low ? 5 : 8, 1, true));
    if (this.ovals.length) add(this.ovals, new THREE.SphereGeometry(1, low ? 6 : 8, low ? 4 : 5));
    return material;
  }
}

type Ring = [along: number, radius: number, depth?: number];

// Static personnel share one indexed mesh and a uniform atlas. Printing the
// number into both curved halves of the chest also works at grazing angles.
export class Uniforms {
  private positions: number[] = [];
  private colors: number[] = [];
  private uvs: number[] = [];
  private indices: number[] = [];
  private sides: number;

  constructor(low: boolean) {
    this.sides = low ? 5 : 7;
  }

  fit(ink: number, start: Point, end: Point, angle: number, rings: Ring[], number = 0) {
    const a = new THREE.Vector3(...start), delta = new THREE.Vector3(...end).sub(a);
    const side = new THREE.Vector3(Math.cos(angle), 0, -Math.sin(angle));
    const front = new THREE.Vector3().crossVectors(side, delta).normalize();
    side.crossVectors(delta, front).normalize();
    const p = new THREE.Vector3(), color = new THREE.Color(number ? 0xffffff : ink);
    const n = number ? 6 : this.sides, width = number ? n + 1 : n;
    const u = (number % 8 + .5) / 8, v = 1 - (Math.floor(number / 8) + .5) / 10;
    for (const d of number ? [-1, 1] : [1]) {
      for (let j = 0; j < rings.length; j++) {
        const [t, w, depth = w] = rings[j];
        for (let i = 0; i < width; i++) {
          const rad = number ? (i / n - .5) * Math.PI : i / n * Math.PI * 2;
          const x = Math.sin(rad), z = Math.cos(rad);
          p.copy(a).addScaledVector(delta, t).addScaledVector(side, d * x * w).addScaledVector(front, d * z * depth);
          const k = this.positions.length / 3;
          this.positions.push(p.x, p.y, p.z);
          this.colors.push(color.r, color.g, color.b);
          this.uvs.push(number ? u + .058 * x : u, number ? v + .096 * (t - .5) : v);
          if (j && i < n) {
            const next = i + 1 === width ? k - i : k + 1;
            this.indices.push(k - width, next - width, k, k, next - width, next);
          }
        }
      }
    }
  }

  add(scene: THREE.Scene, map: THREE.Texture | null, low: boolean) {
    const g = new THREE.BufferGeometry();
    g.setIndex(this.indices);
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    g.computeVertexNormals();
    const uniforms = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map, vertexColors: true }));
    uniforms.castShadow = uniforms.receiveShadow = !low;
    scene.add(uniforms);
  }
}
