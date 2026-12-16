import * as THREE from 'three';
import type { PlacedObject } from '../../../scene';
import { position, type Studio } from '../art';
import { level } from '../route';
import type { CommonSurfaces } from '../surfaces';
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
import { motorino } from './motorino';
import { buildNavona } from './navona';
import { neighbours } from './neighbours';
import { buildPalatine } from './palatine';
import { buildPantheon } from './pantheon';
import { promenade } from './promenade';
import { streetTerrain } from './roadbed';
import { signposts } from './signs';
import { castel, colosseum, constantine, navona, palatine, pantheon, trevi, venezia, type Site } from './sites';
import { buildTerrain, type Town } from './terrain';
import { buildTiber } from './tiber';
import { buildTraffic } from './traffic';
import { buildTrevi } from './trevi';
import { buildVittoriano } from './vittoriano';
import { buildWeeds } from './weeds';

export async function buildCity(s: Studio, art: CommonSurfaces, plan: Town, hdr: boolean,
  piazza: PlacedObject[], objects: PlacedObject[]) {
  const town = { ...plan, terrain: streetTerrain(plan) };
  const districts: { root: THREE.Group; x: number; z: number; range: number }[] = [];
  function local({ x, z, turn, height }: Site, range: number) {
    const place = position(s, [x, height, z], 1, 1, turn);
    districts.push({ root: place.root, x, z, range });
    return place;
  }
  const streets = buildImperial(s, town);
  const mask = contactMask(s.high);
  const [spring, pool, surface] = await Promise.all([
    buildPantheon(local(pantheon, 320), art),
    buildTrevi(local(trevi, 257), hdr),
    buildTerrain(s, town, art, mask),
    buildArch(local(constantine, 390)),
    buildForum(local(palatine, 884), art),
    buildBlocks(s, streets, art),
    promenade(s, town),
  ]);
  const water = buildTiber(s, town, hdr);
  signposts(s, town);
  buildCafes(s);
  buildFurnishings(s, town);
  buildCastel(local(castel, 876), art);
  const fountains = buildNavona(local(navona, 348), art);
  buildVittoriano(local(venezia, 670), art);
  buildColosseum(local(colosseum, 772), art);
  buildPalatine(local(palatine, 682), art);
  const traffic = buildTraffic(s, town);
  const edges = streetEdges(town, [...piazza, ...objects]);
  const people = neighbours(edges);
  const animals = buildFauna(s, edges);
  const plants = buildWeeds(s, edges.anchors, edges.ground);
  const litter = buildLitter(s, town, edges);
  const vehicle = motorino(s, edges.ground);
  function update(camera: THREE.Camera, time: number, frame?: readonly number[], reduced?: boolean) {
    const { x, z } = camera.position;
    surface(x, z);
    edges.shade(x, z, mask);
    if (frame) {
      traffic.draw(camera);
      animals(frame[6], frame[8], (frame[0] + frame[11]) / 60, !!reduced);
      const weather = reduced ? 0 : frame[0] / 60;
      plants(x, z, weather);
      litter(frame[6], frame[7] - level.street, frame[8], weather);
    }
    vehicle(frame);
    for (const district of districts)
      district.root.visible = (district.x - x) ** 2 + (district.z - z) ** 2 < district.range ** 2;
    spring(time);
    pool(time);
    fountains(time);
    water(x, z, time);
  }
  return { town, update, people, traffic, canPark: edges.open };
}
