import {
  BufferAttribute, DataTexture, HalfFloatType, LinearFilter,
  LinearSRGBColorSpace, RGBAFormat, Vector3, Vector4,
} from 'three';
import type { RenderContext, SceneMesh, Vec3 } from './scene';

type Rect = [number, number, number, number];
interface BakeLayout {
  version: 1;
  format: 'gzip-rgba16f-le';
  width: number;
  height: number;
  redAlbedo: Vec3;
  faces: Record<string, (Rect | null)[]>;
}

function atlasRect(rect: Rect, width: number, height: number) {
  const [x, y, w, h] = rect;
  return new Vector4((x + .5) / width, (y + .5) / height, (w - 1) / width, (h - 1) / height);
}

function setAtlasUvs(mesh: SceneMesh, faces: (Rect | null)[], layout: BakeLayout) {
  const geometry = mesh.geometry.clone();
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  const span = box.getSize(new Vector3());
  const position = geometry.getAttribute('position'), normal = geometry.getAttribute('normal');
  const uv = new Float32Array(position.count * 2);
  const rects = faces.map(r => r && atlasRect(r, layout.width, layout.height));
  const p = new Vector3(), n = new Vector3();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i).sub(box.min).divide(span);
    n.fromBufferAttribute(normal, i);
    const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
    const axis = ax >= ay && ax >= az ? 0 : ay >= az ? 1 : 2;
    const rect = rects[axis * 2 + Number(n.getComponent(axis) < 0)];
    if (!rect) continue;
    uv[2 * i] = rect.x + rect.z * p.getComponent(axis === 0 ? 2 : 0);
    uv[2 * i + 1] = rect.y + rect.w * p.getComponent(axis === 1 ? 2 : 1);
  }
  geometry.setAttribute('uv1', new BufferAttribute(uv, 2));
  mesh.geometry = geometry;
}

async function fetchBake(base: URL, name: string) {
  const response = await fetch(new URL(`bake/${name}`, base));
  if (!response.ok) throw new Error(`Could not load W1 bake ${name}: ${response.status}`);
  return response;
}

async function unpack(response: Response, layout: BakeLayout) {
  if (!response.body) throw new Error(`Empty W1 atlas: ${response.url}`);
  const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
  const bytes = await new Response(stream).arrayBuffer();
  if (bytes.byteLength !== layout.width * layout.height * 8) throw new Error(`Wrong W1 atlas size: ${response.url}`);
  const data = new Uint16Array(bytes);
  if (new Uint16Array(new Uint8Array([1, 0]).buffer)[0] !== 1) {
    for (let i = 0; i < data.length; i++) data[i] = (data[i] >>> 8) | (data[i] << 8);
  }
  const texture = new DataTexture(data, layout.width, layout.height, RGBAFormat, HalfFloatType);
  texture.name = response.url;
  texture.colorSpace = LinearSRGBColorSpace;
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.channel = 1;
  texture.needsUpdate = true;
  return texture;
}

export async function loadLightmaps(ctx: RenderContext) {
  const [layout, blueFile, redFile] = await Promise.all([
    fetchBake(ctx.baseUrl, 'layout.json').then(r => r.json() as Promise<BakeLayout>),
    fetchBake(ctx.baseUrl, 'blue.bin'),
    fetchBake(ctx.baseUrl, 'red.bin'),
  ]);
  if (layout.version !== 1 || layout.format !== 'gzip-rgba16f-le'
      || !Number.isInteger(layout.width) || layout.width < 1
      || !Number.isInteger(layout.height) || layout.height < 1) {
    throw new Error('Unsupported W1 lightmap layout');
  }
  const basinRect = layout.faces[`${ctx.scene.basin.id}-floor`]?.[2];
  if (!basinRect) throw new Error('W1 lightmap has no basin receiver');
  const [blue, red] = await Promise.all([unpack(blueFile, layout), unpack(redFile, layout)]);
  const textures = { blue, red };
  ctx.renderer.initTexture(blue);
  ctx.renderer.initTexture(red);

  const receivers: SceneMesh[] = [];
  const counts = new Map<SceneMesh['material'], number>();
  for (const mesh of ctx.objects.values()) counts.set(mesh.material, (counts.get(mesh.material) ?? 0) + 1);
  for (const [id, faces] of Object.entries(layout.faces)) {
    const mesh = ctx.objects.get(id);
    if (!mesh) continue;
    setAtlasUvs(mesh, faces, layout);
    if ((counts.get(mesh.material) ?? 0) > 1) {
      const source = mesh.material;
      mesh.material = source.clone();
      mesh.material.onBeforeCompile = source.onBeforeCompile;
      mesh.material.customProgramCacheKey = source.customProgramCacheKey;
    }
    // Three's standard BRDF applies the current receiver color to this irradiance.
    mesh.material.lightMap = blue;
    mesh.material.lightMapIntensity = 1;
    mesh.material.needsUpdate = true;
    receivers.push(mesh);
  }

  const donor = ctx.objects.get('enamel-source');
  let blueColor: SceneMesh['material']['color'] | undefined;
  let active: keyof typeof textures = 'blue', activeGi = true;
  return {
    textures,
    floorRect: atlasRect(basinRect, layout.width, layout.height),
    update(variant: keyof typeof textures, gi: boolean) {
      if (variant === active && gi === activeGi) return;
      if (variant !== active && donor) {
        if (variant === 'blue') {
          if (blueColor) donor.material.color.copy(blueColor);
        } else {
          blueColor = donor.material.color.clone();
          donor.material.color.setRGB(...layout.redAlbedo);
        }
      }
      for (const mesh of receivers) {
        mesh.material.lightMap = textures[variant];
        mesh.material.lightMapIntensity = gi ? 1 : 0;
      }
      active = variant;
      activeGi = gi;
    },
  };
}
