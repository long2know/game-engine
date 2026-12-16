import type { Line, Mode, Network } from './schedule';

export const transitKeys = [4096, 8192, 16384];
export interface Coach {
  kind: Mode;
  reverse: boolean;
  headsign: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  door: number;
  metres: number;
  speed: number;
}

export function clock(seconds: number, precise = false) {
  const t = Math.floor(seconds);
  const pair = (n: number) => String(Math.floor(n) % 60).padStart(2, '0');
  return `${pair(t / 3600 % 24)}:${pair(t / 60)}${precise ? `:${pair(t)}` : ''}`;
}

const title = (line: Line, trip: number) => line.kind === 'bus' ? 'Bus 40' :
  line.kind === 'express' ? 'Leonardo Express' : `Metro ${line.headsigns[trip].split(' ')[0]}`;

function destination(line: Line, call: number, network: Network) {
  const end = network.stops[line.stops.at(-1)!];
  if (line.kind !== 'bus') return end.name.split(' ·')[0];
  return line.turnaround !== undefined && call < line.turnaround ? 'Sassia' : 'Termini';
}

// BrowserBridge.Transit: clock and passenger state, a variable number of
// departures/transfers, then the occupied vehicle first and nearby services.
export function journey(network: Network, data: readonly number[]) {
  const [seconds, index, aboard, requested, count, reach, blocked] = data;
  const start = 7 + count * 4;
  if (data.length < start || (data.length - start) % 11 || aboard && data.length === start)
    throw new Error('Incomplete Rome transit frame.');
  const fleet: Coach[] = [];
  for (let i = start; i < data.length; i += 11) {
    const line = network.lines[data[i]];
    fleet.push({ kind: line.kind, headsign: line.headsigns[data[i + 1]],
      reverse: line.kind !== 'bus' && line.path[0][1] < line.path.at(-1)![1],
      x: data[i + 3], y: data[i + 4], z: data[i + 5], yaw: data[i + 6], pitch: data[i + 7],
      door: data[i + 8], metres: data[i + 9], speed: data[i + 10] });
  }
  const actions: string[] = [];
  const at = network.stops[index];
  const day = network.days[Math.floor(seconds / 86400)];
  const now = day ? `${day} · ${clock(seconds, true)}` : 'End of timetable';
  let location = at?.name, description = '', hint = '', next = '', service = '', due = 0;
  if (aboard) {
    const [route, trip, call] = data.slice(start, start + 3);
    const line = network.lines[route], stops = line.stops, vehicle = fleet[0];
    const doors = vehicle.door >= .5;
    due = line.runs[trip][call];
    next = network.stops[stops[call]].name;
    service = title(line, trip);
    location = service;
    const verb = doors ? call === stops.length - 1 ? 'Arrived' : 'At' : 'Next';
    description = `${verb}: ${next} · ${line.exact[call] ? '' : '~'}${clock(due, true)}`;
    hint = `${vehicle.headsign.replace(/ +/g, ' ')} · ${Math.round(vehicle.speed * 3.6)} km/h`;
    actions.push(doors ? 'Get off' : requested ? 'Cancel stop' : 'Request stop', 'Skip ahead');
    const origin = vehicle.door > 0 ? call : Math.max(0, call - 1);
    if (call < stops.length - 1 && stops.length > 2) actions.push(`To ${destination(line, origin, network)}`);
    if (requested) hint += ' · Stopping next';
  } else if (at) {
    for (let i = 7; i < start; i += 4) {
      const [route, trip, call, ready] = data.slice(i, i + 4);
      if (route < 0) {
        const to = network.stops[call];
        actions.push(to.id === 'termini' ? 'Leonardo Express' : to.platform ? 'Metro B' : `Exit · ${to.name}`);
        continue;
      }
      if (trip < 0) {
        if (!description) description = 'End of timetable';
        actions.push(reach ? 'Restart service day' : '');
        continue;
      }
      const line = network.lines[route], departs = line.runs[trip][call];
      const towards = destination(line, call, network);
      actions.push(reach ? `${ready ? 'Board' : 'Wait'} · ${towards}` : '');
      const time = `${line.exact[call] ? '' : '~'}${clock(departs, true)}`;
      if (!description) {
        service = title(line, trip);
        due = departs;
        description = `${service} → ${towards} · ${time}`;
        hint = !reach ? at.platform ? 'Stand near the middle of the platform to board.' : 'Stand beside the bus stop to board.' :
          ready ? 'Doors open. Board before departure.' : 'Wait advances the clock to the next service.';
      } else description += `   /   ${towards} · ${time}`;
    }
    if (!description) description = at.id === 'termini-entrance' ? 'Station entrance' : 'Metro B · Entrance';
  }
  if (blocked) hint = 'Landing obstructed. Wait for the street to clear.';
  return { fleet, seconds, now, stop: at?.id, name: location, platform: !!at?.platform, description,
    aboard: !!aboard, requested: !!requested, actions, hint, service, next, due };
}

export type Journey = ReturnType<typeof journey>;
