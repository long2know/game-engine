import * as THREE from 'three';
import type { PlacedObject, Vec2 } from '../../../scene';
import { position, type Studio } from '../art';
import { lightPools } from '../ash';
import { fountainLayer } from '../daylight';
import { isOutbreak, type Ride } from '../ride';
import { level } from '../route';
import type { CommonSurfaces } from '../surfaces';
import { buildAshfall } from './ashfall';
import { buildBlocks } from './blocks';
import { buildCafes } from './cafes';
import { buildCastel } from './castel';
import { buildColosseum } from './colosseum';
import { buildArch } from './constantine';
import { contactMask, streetEdges } from './edges';
import { buildFauna } from './fauna';
import { buildForum } from './forum';
import { buildFurnishings } from './furnishings';
import { buildImperial } from './imperial';
import { buildLitter } from './litter';
import { buildNavona } from './navona';
import { createNavigation } from './navigation';
import { neighbours, promenades, windowShoppers } from './neighbours';
import { buildPalatine } from './palatine';
import { buildPantheon } from './pantheon';
import { promenade } from './promenade';
import { quarantine } from './quarantine';
import { resonance } from './resonance';
import { streetTerrain } from './roadbed';
import { buildRubble } from './rubble';
import { signposts } from './signs';
import { castel, colosseum, constantine, navona, palatine, pantheon, trevi, venezia, type Site } from './sites';
import { buildTerrain, type Town } from './terrain';
import { buildTiber } from './tiber';
import { buildTraffic, vehicleView } from './traffic';
import { loadExpress } from './transit/express-land';
import { buildLandings, commuters } from './transit/landings';
import { schedule } from './transit/schedule';
import { buildService } from './transit/service';
import { buildTrevi } from './trevi';
import { treviCourt } from './trevi-court';
import { treviHouses } from './trevi-houses';
import { drop } from './trevi-plan';
import { buildVittoriano } from './vittoriano';
import { buildWeeds } from './weeds';

// The square already owns the first street's buildings, curbs and lamps.
// Bring up the moving scene and its actual road before the distant monuments.
export async function buildAvenue(s: Studio, art: CommonSurfaces, plan: Town,
  piazza: PlacedObject[], objects: PlacedObject[], hdr: boolean, pause?: () => Promise<void>) {
  const town = { ...plan, terrain: streetTerrain(plan) };
  const query = new URLSearchParams(location.search);
  const network = schedule(town, level.street, query.get('service') ?? undefined, query.get('time') ?? undefined);
  await pause?.();
  const mask = contactMask(s.high);
  const [surface, traffic] = await Promise.all([
    buildTerrain(s, town, art, mask, pause),
    buildTraffic(s, town, art, pause),
  ]);
  await pause?.();
  signposts(s, town);
  buildFurnishings(s, town);
  await pause?.();
  const street = await streetEdges(town, [...piazza, ...objects], pause);
  const vehicle = await vehicleView(s, street.ground, hdr, traffic, pause);
  const wave = resonance(s);
  const barricades = quarantine(s);
  function road(camera: THREE.Camera, frame?: readonly number[], ride?: Ride, reduced = false, dusk = false) {
    barricades.visible = isOutbreak(ride);
    surface.update(camera.position.x, camera.position.z);
    if (dusk && ride) surface.headlights(camera.position, traffic, ride);
    vehicle.update(camera, frame, ride, reduced);
    if (frame) wave(frame[0] + frame[11], ride?.arcade?.event, reduced, barricades.visible);
  }
  function update(camera: THREE.Camera, time: number, frame?: readonly number[], reduced?: boolean, ride?: Ride, dusk = false) {
    road(camera, frame, ride, reduced, dusk);
    street.shade(camera.position.x, camera.position.z, mask);
  }
  return { town, network, street, mask, traffic, horizon: { ...surface.horizon, lights: lightPools() },
    grass: surface.grass, mirrors: vehicle.mirrors,
    road, update, people: pause ? neighbours(street) : undefined };
}

export async function buildCity(s: Studio, art: CommonSurfaces, avenue: Awaited<ReturnType<typeof buildAvenue>>, floatingPoint: boolean,
  piazza: PlacedObject[], objects: PlacedObject[], pause?: () => Promise<void>) {
  const { town, road, mask } = avenue;
  const hdr = s.high && floatingPoint;
  const districts: { root: THREE.Group; x: number; z: number; range: number }[] = [];
  function local({ x, z, turn, height }: Site, range: number) {
    const place = position(s, [x, height, z], 1, 1, turn);
    districts.push({ root: place.root, x, z, range });
    return place;
  }
  await pause?.();
  const streets = await buildImperial(s, town, pause);
  const piazzaTrevi = local(trevi, 257), fountain = position(piazzaTrevi, [0, -drop, 0]);
  // These builders append to the same collision list. Keep the order
  // independent of decode speed, quality level and available frame time.
  const spring = await buildPantheon(local(pantheon, 320), art, pause);
  const pool = await buildTrevi(fountain, floatingPoint, pause);
  await pause?.();
  treviCourt(fountain, art);
  await pause?.();
  treviHouses(piazzaTrevi, art, pool.palace);
  if (!hdr) piazzaTrevi.root.traverse(mesh => mesh.layers.enable(fountainLayer));
  await pause?.();
  await buildArch(local(constantine, 390));
  await buildForum(local(palatine, 884), art, pause);
  const facades = await buildBlocks(s, streets, art, pause);
  const [trees, corridor] = await Promise.all([promenade(s, town, pause), loadExpress()]);
  await pause?.();
  const water = await buildTiber(s, town, hdr, pause);
  await pause?.();
  await buildCafes(s, pause);
  await pause?.();
  await buildCastel(local(castel, 876), art, pause);
  const fountains = await buildNavona(local(navona, 348), art, pause);
  await buildVittoriano(local(venezia, 670), art, pause);
  await buildColosseum(local(colosseum, 772), art, pause);
  await buildPalatine(local(palatine, 682), art, pause);
  await pause?.();
  const rail = position(s, [0, -level.street, 0]);
  buildLandings(rail, avenue.network);
  await pause?.();
  const scenery = [...piazza, ...objects];
  const edges = await streetEdges(town, scenery, pause);
  let finder: ReturnType<typeof createNavigation> | undefined, parkingKey = '';
  function navigate(from: Vec2, to: Vec2, clearance?: number) {
    const parked = avenue.traffic.obstacles();
    const key = parked.map(o => `${o.id}:${o.at[0]},${o.at[2]},${o.yaw}`).join(';');
    if (!finder || key !== parkingKey) {
      finder = createNavigation(town, [...scenery, ...parked]);
      parkingKey = key;
    }
    return finder(from, to, clearance);
  }
  await pause?.();
  const people = neighbours(edges);
  const boarding = commuters(people, avenue.network);
  const transit = buildService(rail.root, avenue.network, art, trees, avenue.grass, corridor, s.high, boarding);
  windowShoppers(people);
  promenades(people);
  people.castWalkers();
  const wildlife = position(s, [0, 0, 0]);
  const animals = buildFauna(wildlife, edges);
  const ashfall = buildAshfall(s, scenery, edges, avenue.horizon.lights, facades.sources);
  const rubble = buildRubble(s, edges);
  await pause?.();
  const plants = buildWeeds(s, edges.anchors, edges.ground);
  const litter = buildLitter(s, town, edges);
  await pause?.();
  function update(camera: THREE.Camera, time: number, frame?: readonly number[], reduced?: boolean, ride?: Ride, dusk = false) {
    const { x, z } = camera.position;
    road(camera, frame, ride, reduced, dusk);
    edges.shade(x, z, mask);
    if (frame) {
      const outbreak = isOutbreak(ride), seconds = (frame[0] + frame[11]) / 60;
      wildlife.root.visible = !outbreak;
      if (!outbreak) animals(frame[6], frame[8], seconds, !!reduced);
      facades.update(x, z, dusk);
      ashfall(camera.position, seconds, !!reduced, outbreak, dusk);
      rubble(x, z, outbreak);
      const weather = reduced ? 0 : frame[0] / 60;
      plants(x, z, weather);
      litter(frame[6], frame[7] - level.street, frame[8], weather);
    }
    for (const district of districts)
      district.root.visible = (district.x - x) ** 2 + (district.z - z) ** 2 < district.range ** 2;
    spring(time);
    pool.water(time);
    fountains(time);
    water(x, z, time);
  }
  return { update, people, transit, navigate, canPark: edges.open };
}
