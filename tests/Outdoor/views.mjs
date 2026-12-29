import assert from 'node:assert/strict';

export async function checkMirrors(page, modulePath) {
  const results = await page.evaluate(async path => {
    const E = await import(path);
    const renderer = E.createWebGL(document.createElement('canvas'), false, 1, 1);
    const target = new E.WebGLRenderTarget(300, 100);
    renderer.setRenderTarget(target);
    const rear = new E.Scene(), street = new E.Group(), display = new E.Scene();
    street.matrixAutoUpdate = false;
    const sun = new E.DirectionalLight();
    sun.castShadow = true;
    rear.add(street, sun);
    const panel = new E.PlaneGeometry(1, 1);
    function sign(color, x, y, w, h) {
      const mesh = new E.Mesh(panel, new E.MeshBasicMaterial({ color, side: E.DoubleSide }));
      mesh.position.set(x, y, 10);
      mesh.scale.set(w, h, 1);
      street.add(mesh);
    }
    sign(0xff0000, -8, 0, 12, 2);
    sign(0x00ff00, 0, 0, 4, 2);
    sign(0x0000ff, 8, 0, 12, 2);
    sign(0x00ffff, 0, 3, 28, 4);
    const road = new E.Mesh(panel, new E.MeshStandardMaterial({ color: 0, emissive: 0xffff00 }));
    road.rotation.x = -Math.PI / 2;
    road.position.y = -.35;
    road.scale.setScalar(40);
    road.receiveShadow = true;
    street.add(road);
    const eye = new E.PerspectiveCamera(90, 3, .1, 4);
    eye.position.z = 1;
    const samples = () => {
      renderer.render(display, eye);
      const pixels = new Uint8Array(target.width * target.height * 4);
      renderer.readRenderTargetPixels(target, 0, 0, target.width, target.height, pixels);
      const rgb = (x, y = 50) => {
        const start = (x + y * target.width) * 4;
        return ['r', 'g', 'b'].filter((_, i) => pixels[start + i] > 90).join('');
      };
      return [rgb(50), rgb(114), rgb(150), rgb(186), rgb(250), rgb(150, 12), rgb(150, 88)];
    };
    const outputs = [];
    for (const high of [true, false]) {
      const mirrors = E.createOutdoorMirrors(high);
      const panes = [mirrors.left, mirrors.center, mirrors.right];
      const released = [0, 0, 0, 0];
      display.clear();
      panes.forEach((material, i) => {
        const mesh = new E.Mesh(panel, material);
        mesh.position.x = (i - 1) * 2;
        mesh.scale.setScalar(2);
        display.add(mesh);
        material.addEventListener('dispose', () => released[i]++);
      });
      const strayPane = new E.Mesh(panel, mirrors.center);
      strayPane.position.set(0, .9, 2);
      street.add(strayPane);
      street.matrix.identity();
      street.matrixWorldNeedsUpdate = true;
      let abort = true, cancelled = false, passes = 0, restored = true, safe = true;
      rear.onBeforeRender = (r, scene, camera, surface) => {
        safe &&= camera.userData.rearView && surface !== target && !r.shadowMap.autoUpdate && !r.shadowMap.needsUpdate;
        if (abort) {
          surface.addEventListener('dispose', () => released[3]++);
          throw new DOMException('Switch cancelled', 'AbortError');
        }
        passes++;
      };
      const capture = (tick, frozen = false) => {
        renderer.shadowMap.autoUpdate = renderer.shadowMap.needsUpdate = true;
        try { mirrors.render(renderer, rear, street.matrix, tick, frozen); }
        catch (error) {
          if (!abort || error.name !== 'AbortError') throw error;
          cancelled = true;
        }
        restored &&= renderer.getRenderTarget() === target && renderer.shadowMap.autoUpdate &&
          renderer.shadowMap.needsUpdate && sun.castShadow && !sun.shadow.map && panes.every(p => p.visible);
        return passes;
      };
      capture(0);
      abort = false;
      const draws = [capture(0), capture(.5), capture(2)];
      const straight = samples();
      street.matrix.makeRotationFromEuler(new E.Euler(.21, 1.25, -.38, 'YXZ')).setPosition(6, 3, -9);
      street.matrixWorldNeedsUpdate = true;
      draws.push(capture(2.25, true), capture(2.25, true));
      const banked = samples();
      draws.push(capture(.1), capture(120));
      strayPane.removeFromParent();
      mirrors.dispose();
      mirrors.dispose();
      draws.push(capture(125));
      outputs.push({ high, safe, cancelled, restored, straight, banked, draws, released, gl: renderer.getContext().getError() });
    }
    for (const mesh of street.children) mesh.material.dispose();
    panel.dispose();
    sun.dispose();
    renderer.setRenderTarget(null);
    target.dispose();
    renderer.dispose();
    return outputs;
  }, modulePath);
  for (const view of results) {
    assert.ok(view.safe && view.cancelled && view.restored, JSON.stringify(view));
    assert.deepEqual(view.straight, ['r', 'r', 'g', 'b', 'b', 'rg', 'gb'], 'wings, cabin left/right, road and sky');
    assert.deepEqual(view.banked, view.straight, 'mirrors must follow the entire transformed chassis');
    assert.deepEqual(view.draws, view.high ? [1, 1, 2, 3, 3, 4, 5, 5] : [1, 1, 1, 2, 2, 3, 4, 4],
      'cadence, pause, rewind, skip and disposal');
    assert.deepEqual(view.released, [1, 1, 1, 1], 'three materials, one shared target');
    assert.equal(view.gl, 0, 'no framebuffer feedback or missing first-frame shadow texture');
  }
}

export async function checkSurfaces(page, modulePath) {
  const result = await page.evaluate(async path => {
    const E = await import(path);
    const renderer = E.createWebGL(document.createElement('canvas'), false, 1, 1);
    const assets = await E.loadOutdoorAssets(true);
    const scene = new E.Scene(), lighting = E.createOutdoorLighting(scene, renderer, { high: false, assets });
    // Look straight down at twenty repeats of the old 62 cm mineral band.
    const size = 400, period = 20, span = size / period / 1.61;
    const eye = new E.PerspectiveCamera(Math.atan(span / 24) * 360 / Math.PI, 1, .12, 100);
    eye.position.set(.19, 12, .73);
    eye.up.set(0, 0, -1);
    eye.lookAt(.19, 0, .73);
    const target = new E.WebGLRenderTarget(size, size);
    renderer.setRenderTarget(target);
    const plane = new E.PlaneGeometry(32, 32).rotateX(-Math.PI / 2);
    const { position, uv } = plane.attributes;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i), -position.getZ(i));
    lighting.update(eye, new E.Vector3(), 850);
    const weather = E.makeWeather(601, 8);
    const bands = [];
    for (const kind of ['asphalt', 'marking']) {
      const tar = kind === 'asphalt';
      const material = new E.MeshStandardMaterial({ color: tar ? '#53565e' : '#969696', roughness: tar ? .79 : .72 });
      const response = tar ? E.makeResponse(413, 'concrete', 8) : E.makeResponse(557, 'paint', 8);
      E.applyOutdoorResponse(material, response, weather, tar ? .57 : .3);
      E.applyOutdoorGround(material, assets, kind);
      const mesh = new E.Mesh(plane, material);
      lighting.bind(mesh);
      scene.add(mesh);
      renderer.render(scene, eye);
      const pixels = new Uint8Array(size * size * 4);
      renderer.readRenderTargetPixels(target, 0, 0, size, size, pixels);
      // Fold the rows and columns at that pitch. A stripe remains aligned;
      // real wear retains local contrast but averages out across the road.
      const x = new Float64Array(period), y = new Float64Array(period);
      let sum = 0, squares = 0;
      const count = size * size;
      for (let i = 0; i < count; i++) {
        const light = pixels[4 * i + 1];
        sum += light;
        squares += light ** 2;
        x[i % period] += light;
        y[Math.floor(i / size) % period] += light;
      }
      const deviation = Math.sqrt(squares / count - (sum / count) ** 2);
      const aligned = bins => Math.sqrt(bins.reduce((s, v) => s + ((v * period - sum) / count) ** 2, 0) / period);
      bands.push({ kind, deviation, ratio: Math.max(aligned(x), aligned(y)) / deviation });
      mesh.removeFromParent();
      response.dispose();
      material.dispose();
    }
    lighting.dispose();
    assets.dispose();
    weather.dispose();

    // A blue sky above a red street. Tilt only the base normal: the smooth
    // coating must still return blue light while the pigment sees red.
    function constant(color) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 4;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 4, 4);
      return new E.CanvasTexture(canvas);
    }
    const sky = constant('blue'), horizon = constant('red'), normalMap = constant('#ff80ff');
    const light = E.createOutdoorLighting(scene, renderer, { high: false, assets: { sky, horizon } });
    light.sun.intensity = 0;
    light.update(eye, new E.Vector3(), 850);
    const paint = new E.MeshPhysicalMaterial({ normalMap, metalness: 1, roughness: .32, clearcoat: 1, clearcoatRoughness: .08 });
    paint.normalScale.setScalar(2);
    const panel = new E.Mesh(plane, paint);
    light.bind(panel);
    scene.add(panel);
    renderer.render(scene, eye);
    const pixel = new Uint8Array(4);
    renderer.readRenderTargetPixels(target, size / 2, size / 2, 1, 1, pixel);
    renderer.setRenderTarget(null);
    for (const item of [sky, horizon, normalMap, paint, plane, light, target, renderer]) item.dispose();
    return { bands, paint: [...pixel] };
  }, modulePath);
  for (const band of result.bands)
    assert.ok(band.deviation > 2.5 && band.ratio < .05, `${band.kind} aggregate: ${JSON.stringify(band)}`);
  const [red, green, blue] = result.paint;
  assert.ok(red > green + 30 && blue > green + 10, `pigment and film radiance: ${result.paint}`);
}
