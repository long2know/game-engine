import assert from 'node:assert/strict';
import test from 'node:test';
import { gamepadReader, pad } from '../../web/src/engine/gamepad.ts';

function device(index = 0) {
  return {
    connected: true, mapping: 'standard', index,
    axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })),
  };
}

test('ignore stick drift and idle devices, preserve analog speed, and bound diagonals', () => {
  const reader = gamepadReader(), spare = device(1), active = device(2);
  const pads = [null, spare, active];
  spare.axes = [.11, -.12, -.09, .1];
  active.axes = [1, -1, -.59, 0];
  const frame = reader.read(pads);
  assert.ok(Math.abs(frame.right - Math.SQRT1_2) < 1e-6 && frame.forward === frame.right);
  assert.ok(Math.abs(frame.yaw + .5) < 1e-6);
  spare.buttons[0].pressed = true;
  active.axes = [0, .11, 0, -1];
  const look = reader.read(pads);
  assert.equal(look.forward, 0);
  assert.equal(look.pitch, 1);
  assert.equal(look.pressed, 0, 'another controller cannot take over mid-play');
});

test('mutable snapshots produce a single press and release; pause and focus consume held actions', () => {
  const reader = gamepadReader(), gamepad = device();
  const sample = focus => reader.read([gamepad], focus);
  gamepad.buttons[2].pressed = true;
  assert.equal(sample().pressed, pad.x);
  assert.equal(sample().pressed, 0);
  assert.equal(sample().held, pad.x);
  gamepad.buttons[2].pressed = false;
  assert.equal(sample().released, pad.x);
  assert.equal(sample().released, 0);
  gamepad.buttons[9].pressed = true;
  gamepad.axes[0] = 1;
  assert.equal(sample().pressed, pad.start);
  reader.clear();
  assert.equal(sample().held, 0);
  assert.equal(sample().right, 0);
  gamepad.buttons[0].pressed = true;
  assert.equal(sample(false).pressed, 0);
  assert.equal(sample().held, 0);
  gamepad.buttons[0].pressed = false;
  gamepad.axes[0] = 0;
  sample();
  gamepad.buttons[0].pressed = true;
  gamepad.axes[0] = 1;
  assert.equal(sample().pressed, pad.a);
  assert.equal(sample().right, 1);
});

test('disconnect cancels rather than fires a charged shot and allows another standard pad', () => {
  const reader = gamepadReader(), first = device(), next = device(1);
  first.buttons[2].pressed = true;
  first.axes[1] = -1;
  assert.equal(reader.read([first]).held, pad.x);
  next.buttons[0].pressed = true;
  next.mapping = '';
  const lost = reader.read([null, next]);
  assert.ok(lost.lost);
  assert.equal(lost.released, 0);
  assert.equal(lost.forward, 0);
  assert.ok(!reader.read([null, next]).lost);
  assert.equal(reader.state.held, 0);
  next.mapping = 'standard';
  assert.equal(reader.read([null, next]).pressed, pad.a);
});
