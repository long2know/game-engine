import * as THREE from 'three';
import { castPassengers, type Crowd } from '../crowd';
import { createFigures, pair, type FigurePose } from '../figures';

interface Stop { name: string; z: number }

function passengers({ name, z }: Stop) {
  const people: FigurePose[] = [];

  // Work in the same platform frame as the shelters. The opposite platform
  // turns about the second track, not about the direction of travel.
  function platform(opposite: boolean) {
    function wait(x: number, along: number, yaw: number, gesture?: FigurePose['gesture'], pose: 'stand' | 'sit' = 'stand') {
      const person: FigurePose = { id: Math.round(z) + people.length, pose, gesture, y: .8,
        x: opposite ? -4.6 - x : x, z: opposite ? -along : along, yaw: opposite ? yaw + Math.PI : yaw };
      people.push(person);
      return person;
    }
    function sit(bench: -24 | -18 | -12 | 12 | 18 | 24, offset: -.93 | -.31 | .31 | .93, gesture: FigurePose['gesture']) {
      wait(5.12, bench + offset, -Math.PI / 2, gesture, 'sit');
    }
    function chat(x: number, along: number, u: number, v: number) {
      const yaw = Math.atan2(u - x, along - v);
      pair(wait(x, along, yaw - .24, 'chat'), wait(u, v, yaw + Math.PI + .37, 'listen'));
    }
    const timetable = (shelter: -18 | 18) => wait(5.13, shelter - 4.29, Math.PI / 2);
    return { wait, sit, chat, timetable };
  }

  // The door post cuts across the middle of each shelter broadside. Use
  // the outer seats and the gaps beside the benches, clear of the signs.
  const near = platform(false), far = platform(true);
  switch (name) {
    case 'Roma Tuscolana':
      near.sit(-24, .31, 'read');
      near.wait(3.82, -16.27, -2.52);
      near.chat(4.34, -.98, 4.12, -2.13);
      near.wait(4.19, 16.12, -1.18);
      near.sit(18, .93, 'lean');
      near.wait(4.23, 31.36, -.93, 'call');
      far.wait(3.77, -16.12, -1.42);
      far.wait(4.51, -1.73, -2.17, 'ticket');
      far.sit(12, -.31, 'fold');
      far.wait(3.93, 27.83, -.75);
      break;
    case 'Roma Ostiense':
      near.wait(4.15, -34.62, -2.34);
      near.sit(-18, -.93, 'fold');
      near.sit(-18, .93, 'read');
      near.wait(3.86, -8.56, -1.24, 'ticket');
      near.chat(3.99, -1.02, 4.28, -2.3);
      near.timetable(18);
      near.sit(24, -.31, 'lean');
      near.wait(3.87, 19.74, -2.62);
      far.wait(4.32, -30.3, -.74, 'call');
      far.sit(-24, .31, 'rest');
      far.wait(3.91, -15.28, -2.38);
      far.chat(4.56, -1.35, 3.84, -2.5);
      far.sit(12, .31, 'read');
      far.wait(4.15, 20.9, -1.76);
      break;
    case 'Roma Trastevere':
      near.timetable(-18);
      near.sit(-18, .93, 'guide');
      near.chat(4.09, -3.51, 3.85, -4.68);
      near.wait(3.74, -1.18, -2.21);
      near.wait(3.94, 16.46, -.85, 'call');
      near.sit(18, .93, 'rest');
      near.wait(4.83, 32.4, -1.62, 'ticket');
      far.wait(3.96, -28.1, -1.81);
      far.sit(-18, .93, 'fold');
      far.wait(4.33, -1.94, -1.04, 'call');
      far.wait(3.77, 11.07, -2.43);
      far.chat(3.83, 21.96, 4.29, 20.8);
      break;
    case 'Villa Bonelli':
      near.wait(4.41, -1.41, -1.28, 'ticket');
      near.sit(-18, .93, 'rest');
      near.wait(3.84, 19.62, -2.54);
      far.chat(4.19, -1.29, 3.82, -2.49);
      break;
    case 'Magliana':
      near.chat(4.87, -.82, 3.87, -1.65);
      near.wait(4.09, -16.28, -1.42, 'ticket');
      near.sit(18, -.93, 'lean');
      far.sit(18, -.93, 'read');
      far.wait(3.83, -1.92, -2.05);
      break;
    case 'Muratella':
      near.wait(3.87, -28.18, -1.21);
      near.sit(-18, .93, 'fold');
      near.wait(4.33, -1.48, -.66, 'call');
      near.wait(3.71, 16.5, -2.31);
      far.chat(3.94, -1.38, 4.62, -2.49);
      far.sit(12, -.93, 'read');
      break;
    case 'Ponte Galeria':
      near.sit(18, .93, 'rest');
      near.wait(3.93, -1.06, -2.43);
      near.wait(4.26, -16.04, -.95);
      far.wait(4.23, -1.51, -.71, 'ticket');
      break;
    case 'Fiera di Roma':
      near.sit(-18, .93, 'lean');
      near.wait(3.93, -1.9, -1.47, 'ticket');
      near.chat(4.24, 19.78, 3.87, 18.64);
      far.wait(3.88, -1.82, -2.23);
      far.sit(18, .93, 'guide');
      break;
    case 'Parco Leonardo':
      near.wait(3.75, -16.1, -2.36);
      near.chat(4.03, -1.04, 4.54, -2.28);
      near.sit(18, .93, 'read');
      near.wait(4.66, 28.93, -1.76, 'call');
      far.wait(4.25, -31.42, -1.36, 'ticket');
      far.sit(-24, -.93, 'rest');
      far.wait(3.87, -1.55, -.82);
      break;
  }
  castPassengers(people);
  return { z, people };
}

export function waitingPassengers(root: THREE.Group, high: boolean, crowd: Crowd, stations: readonly Stop[]) {
  // Even the closest two stops are over 1.5 km apart. A single set of
  // batches can serve both platforms at every stop, including on a seek.
  const stops = stations.map(passengers), group = new THREE.Group(), eye = new THREE.Vector3();
  group.name = 'Fermate / viaggiatori';
  group.visible = false;
  root.add(group);
  const figures = createFigures(group, high, Math.max(1, ...stops.map(s => s.people.length)), crowd, 'station');
  const range = high ? 220 : 160;
  return (z: number, time: number, observer: THREE.Vector3) => {
    const stop = stops.find(s => Math.abs(s.z - z) < range);
    group.visible = !!stop;
    if (!stop) return;
    group.position.z = stop.z;
    eye.subVectors(observer, root.position).sub(group.position);
    figures.begin(time, eye);
    for (const person of stop.people) figures.place(person);
    figures.end();
  };
}
