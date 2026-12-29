import * as THREE from 'three';

type RuntimeModule<T> = {
  dotnet: {
    create(): Promise<{
      getAssemblyExports(assembly: string): Promise<T>;
      runMain(assembly: string, args: string[]): Promise<number>;
    }>;
  };
};

export async function startManaged<T>(base: URL, assembly: string): Promise<T> {
  const boot = new URL('_framework/dotnet.js', base);
  const { dotnet }: RuntimeModule<T> = await import(/* @vite-ignore */ boot.href);
  const runtime = await dotnet.create();
  const exports = await runtime.getAssemblyExports(assembly);
  const exitCode = await runtime.runMain(assembly, []);
  if (exitCode !== 0) throw new Error(`${assembly} failed to start (exit ${exitCode}).`);
  return exports;
}

export function createWebGL(canvas: HTMLCanvasElement, antialias: boolean, scale: number, exposure: number) {
  const context = canvas.getContext('webgl2', { alpha: false, antialias });
  if (!context) throw new Error('WebGL2 is required.');
  const renderer = new THREE.WebGLRenderer({ canvas, context });
  if (scale !== renderer.getPixelRatio()) renderer.setPixelRatio(scale);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = exposure;
  return renderer;
}

export function fitViewport(canvas: HTMLCanvasElement, renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera) {
  function resize() {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    camera.aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();
}

export const webGLContextLost = 'The browser lost its WebGL context. Reload to retry.';

function requireGraphicsContext(gl: WebGLRenderingContext | WebGL2RenderingContext) {
  if (gl.isContextLost()) throw new Error(webGLContextLost);
}

export async function warmViewports(renderer: THREE.WebGLRenderer, world: THREE.Scene, camera: THREE.Camera,
  viewpoints: readonly (() => void)[], presentFirst?: () => void, signal?: AbortSignal) {
  const gl = renderer.getContext();
  if (!(gl instanceof WebGL2RenderingContext)) throw new Error('Graphics warm-up requires WebGL2.');

  const previous = renderer.debug.onShaderError;
  renderer.debug.onShaderError = (context, program, vertex, fragment) => {
    requireGraphicsContext(context);
    const logs = [context.getProgramInfoLog(program), context.getShaderInfoLog(vertex), context.getShaderInfoLog(fragment)]
      .filter(Boolean).join('\n');
    throw new Error('The browser could not compile a game shader. Try a different browser graphics backend.', { cause: logs });
  };
  try {
    signal?.throwIfAborted();
    requireGraphicsContext(gl);
    if (signal) renderer.compile(world, camera);
    else await renderer.compileAsync(world, camera);
    // Some drivers queue the uploads and first draws even after compileAsync resolves.
    // Bound each batch independently so slow, progressing views do not look like a hang.
    await waitForGraphics(gl, signal);
    for (const [i, view] of viewpoints.entries()) {
      signal?.throwIfAborted();
      view();
      camera.updateMatrixWorld();
      // A complete presentation already drew the scene. Don't queue a
      // second copy of the heaviest view behind the same startup fence.
      if (i === 0 && presentFirst) presentFirst();
      else renderer.render(world, camera);
      await waitForGraphics(gl, signal);
    }
  } finally {
    renderer.debug.onShaderError = previous;
  }
}

async function waitForGraphics(gl: WebGL2RenderingContext, signal?: AbortSignal) {
  signal?.throwIfAborted();
  requireGraphicsContext(gl);
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!fence) {
    requireGraphicsContext(gl);
    throw new Error('Could not queue graphics warm-up.');
  }
  try {
    gl.flush();
    const deadline = performance.now() + 10_000;
    for (;;) {
      signal?.throwIfAborted();
      const state = gl.clientWaitSync(fence, 0, 0);
      if (state === gl.ALREADY_SIGNALED || state === gl.CONDITION_SATISFIED) return;
      requireGraphicsContext(gl);
      if (state !== gl.TIMEOUT_EXPIRED) throw new Error('The graphics driver failed during warm-up.');
      if (performance.now() > deadline) throw new Error('Graphics warm-up timed out. Reload or try the Low preset.');
      await new Promise<void>(resolve => setTimeout(resolve, 16));
    }
  } finally { gl.deleteSync(fence); }
}
