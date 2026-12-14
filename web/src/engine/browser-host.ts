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
  renderer.setPixelRatio(scale);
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

export async function warmViewports(renderer: THREE.WebGLRenderer, world: THREE.Scene, camera: THREE.Camera,
  viewpoints: readonly (() => void)[]) {
  const gl = renderer.getContext();
  if (!(gl instanceof WebGL2RenderingContext)) throw new Error('Graphics warm-up requires WebGL2.');
  await renderer.compileAsync(world, camera);
  for (const view of viewpoints) {
    view();
    camera.updateMatrixWorld();
    renderer.render(world, camera);
  }
  // Warm draws also allocate geometry and offscreen targets that compileAsync does not touch.
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!fence) throw new Error('Could not queue graphics warm-up.');
  try {
    gl.flush();
    const deadline = performance.now() + 10_000;
    for (;;) {
      const state = gl.clientWaitSync(fence, 0, 0);
      if (state === gl.ALREADY_SIGNALED || state === gl.CONDITION_SATISFIED) return;
      if (state !== gl.TIMEOUT_EXPIRED || performance.now() > deadline)
        throw new Error('Graphics warm-up did not finish.');
      await new Promise<void>(resolve => setTimeout(resolve, 16));
    }
  } finally { gl.deleteSync(fence); }
}
