import * as THREE from 'three';
import { byId } from './controls';
import piazza from './photographs/2065989.webp';
import front from './photographs/29562993.webp';
import nave from './photographs/147068811.webp';
import cupola from './photographs/120049664.webp';
import gallery from './photographs/155890421.webp';
import chapel from './photographs/63606831.webp';
import night from './photographs/st-peters-square-night.webp';
import conciliazione from './photographs/15688831.webp';
import castle from './photographs/19554371.webp';
import navona from './photographs/7680717.webp';
import pantheon from './photographs/40260229.webp';
import trevi from './photographs/146711122.webp';
import vittoriano from './photographs/18023390.webp';
import forum from './photographs/193981866.webp';
import colosseum from './photographs/147036471.webp';
import palatine from './photographs/35121911.webp';

const commons = (id: number) => `https://commons.wikimedia.org/?curid=${id}`;
const licenses = {
  CC0: 'https://creativecommons.org/publicdomain/zero/1.0/',
  'CC BY-SA 2.0': 'https://creativecommons.org/licenses/by-sa/2.0/',
  'CC BY-SA 3.0': 'https://creativecommons.org/licenses/by-sa/3.0/',
  'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/',
};

const collection = [
  [piazza, "St. Peter's Square from the dome", 'Diliff', commons(2065989), 'CC BY-SA 3.0'],
  [front, 'The facade at blue hour', 'Jebulon', commons(29562993), 'CC0'],
  [nave, 'The nave and baldachin', 'Wilfredo Rodríguez', commons(147068811), 'CC0'],
  [cupola, 'Looking up into the cupola', 'Alvesgaspar', commons(120049664), 'CC BY-SA 4.0'],
  [gallery, 'Gallery of Maps', 'Tim Sackton', commons(155890421), 'CC BY-SA 2.0'],
  [chapel, 'Sistine Chapel, altar wall', 'Burkhard Mücke', commons(63606831), 'CC BY-SA 4.0'],
  [night, "St. Peter's Square at night", 'Andreas Mischok', 'https://polyhaven.com/a/st_peters_square_night', 'CC0'],
  [conciliazione, 'Via della Conciliazione', 'El fosilmaníaco', commons(15688831), 'CC BY-SA 3.0'],
  [castle, 'Ponte and Castel Sant’Angelo', 'Danbu14', commons(19554371), 'CC BY-SA 3.0'],
  [navona, 'Piazza Navona', 'Myrabella', commons(7680717), 'CC BY-SA 3.0'],
  [pantheon, 'Oculus of the Pantheon', 'Livioandronico2013', commons(40260229), 'CC BY-SA 4.0'],
  [trevi, 'Trevi Fountain', 'Wilfredo Rodríguez', commons(146711122), 'CC0'],
  [vittoriano, 'Piazza Venezia and the Vittoriano', 'Paolo Costa Baldi', commons(18023390), 'CC BY-SA 3.0'],
  [forum, 'Roman Forum, eastern end', 'Nhartmannphotos', commons(193981866), 'CC BY-SA 4.0'],
  [colosseum, 'The Colosseum from the Forum', 'Wilfredo Rodríguez', commons(147036471), 'CC0'],
  [palatine, 'Palatine Hill from Circus Maximus', 'Dietmar Rabich', commons(35121911), 'CC BY-SA 4.0'],
] as const;

export function photographViewer(renderer: THREE.WebGLRenderer) {
  const dialog = byId<HTMLDialogElement>('photographs'), frame = byId('photo-frame');
  const title = byId('photo-title'), status = byId('photo-status'), number = byId('photo-number');
  const source = byId<HTMLAnchorElement>('photo-source'), license = byId<HTMLAnchorElement>('photo-license');
  const closer = byId<HTMLButtonElement>('photo-close');
  let index = 0, x = 0, y = 0, zoom = 1;
  let photo: HTMLImageElement | undefined, sphere: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial> | undefined;
  let drag: { id: number; x: number; y: number } | undefined;
  const eye = new THREE.PerspectiveCamera(72, 1, .1, 5);
  const room = new THREE.Scene();

  function redraw() {
    if (!photo?.naturalWidth || !dialog.open) return;
    if (sphere) {
      eye.aspect = innerWidth / innerHeight;
      eye.fov = 72 / zoom;
      eye.updateProjectionMatrix();
      // The basilica lies at 29.4% of this equirectangular photograph's width.
      eye.rotation.set(.115 + y, 2 * Math.PI * (.75 - .294) + x, 0, 'YXZ');
      renderer.render(room, eye);
    } else {
      const fit = Math.min(frame.clientWidth / photo.naturalWidth, frame.clientHeight / photo.naturalHeight);
      const maxX = Math.max(0, (photo.naturalWidth * fit * zoom - frame.clientWidth) / 2);
      const maxY = Math.max(0, (photo.naturalHeight * fit * zoom - frame.clientHeight) / 2);
      x = THREE.MathUtils.clamp(x, -maxX, maxX);
      y = THREE.MathUtils.clamp(y, -maxY, maxY);
      photo.style.transform = `translate(${x}px,${y}px) scale(${zoom})`;
    }
  }
  function pan(dx: number, dy: number) {
    if (sphere) {
      x += dx * .003 / zoom;
      y = THREE.MathUtils.clamp(y + dy * .003 / zoom, -1.67, 1.44);
    } else {
      x += dx;
      y += dy;
    }
    redraw();
  }
  function magnify(factor: number) {
    const next = THREE.MathUtils.clamp(zoom * factor, 1, 4);
    if (!sphere) { x *= next / zoom; y *= next / zoom; }
    zoom = next;
    redraw();
  }
  function reset() {
    drag = photo = undefined;
    if (sphere) {
      room.remove(sphere);
      sphere.material.map?.dispose();
      sphere.material.dispose();
      sphere.geometry.dispose();
      sphere = undefined;
    }
    frame.replaceChildren();
    delete dialog.dataset.panorama;
    x = y = 0;
    zoom = 1;
  }
  async function display(i: number) {
    reset();
    index = (i + collection.length) % collection.length;
    const [url, name, artist, link, rights] = collection[index];
    title.textContent = name;
    number.textContent = `${index + 1} / ${collection.length}  ·  ${url === night ? '360° photograph' : 'Photograph'}`;
    source.href = link;
    source.textContent = artist;
    license.href = licenses[rights];
    license.textContent = rights;
    status.textContent = 'Opening photograph...';
    status.hidden = false;
    const image = new Image();
    image.alt = name;
    image.src = url;
    photo = image;
    try { await image.decode(); }
    catch (error) {
      if (photo !== image) return;
      console.error(`Cannot load ${name}.`, error);
      status.textContent = 'Photograph unavailable. Select another view or return to the walk.';
      photo = undefined;
      return;
    }
    if (photo !== image) return;
    status.hidden = true;
    if (url === night) {
      const map = new THREE.Texture(image);
      map.colorSpace = THREE.SRGBColorSpace;
      map.wrapS = THREE.RepeatWrapping;
      map.needsUpdate = true;
      sphere = new THREE.Mesh(new THREE.SphereGeometry(2, 112, 64).scale(-1, 1, 1),
        new THREE.MeshBasicMaterial({ map, toneMapped: false }));
      room.add(sphere);
      dialog.dataset.panorama = '';
    } else frame.append(image);
    redraw();
  }

  byId('photo-prev').onclick = () => display(index - 1);
  byId('photo-next').onclick = () => display(index + 1);
  byId('photo-plus').onclick = () => magnify(1.4);
  byId('photo-minus').onclick = () => magnify(1 / 1.4);
  closer.onclick = () => dialog.close();
  dialog.addEventListener('close', reset);
  frame.addEventListener('wheel', event => {
    event.preventDefault();
    magnify(Math.exp(-.0018 * event.deltaY));
  }, { passive: false });
  frame.addEventListener('pointerdown', e => {
    if (drag || e.button !== 0) return;
    frame.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  frame.addEventListener('pointermove', e => {
    if (e.pointerId !== drag?.id) return;
    pan(e.clientX - drag.x, e.clientY - drag.y);
    drag.x = e.clientX;
    drag.y = e.clientY;
  });
  frame.addEventListener('lostpointercapture', e => { if (drag?.id === e.pointerId) drag = undefined; });
  dialog.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    switch (event.code) {
      case 'KeyP': if (!event.repeat) dialog.close(); break;
      case 'ArrowLeft': pan(68, 0); break;
      case 'ArrowRight': pan(-68, 0); break;
      case 'ArrowUp': pan(0, 68); break;
      case 'ArrowDown': pan(0, -68); break;
      case 'Equal': magnify(1.25); break;
      case 'Minus': magnify(.8); break;
      case 'PageUp': void display(index - 1); break;
      case 'PageDown': void display(index + 1); break;
      default: return;
    }
    event.preventDefault();
  });
  window.addEventListener('resize', redraw);
  return {
    get open() { return dialog.open; },
    show(photo: number, close: () => void) {
      dialog.addEventListener('close', close, { once: true });
      dialog.showModal();
      closer.focus({ preventScroll: true });
      void display(photo);
    },
  };
}
