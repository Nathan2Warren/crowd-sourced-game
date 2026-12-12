import assert from 'node:assert/strict';
import {test} from 'node:test';
import {wheelSlot, wheelRelease} from '../public/gear-wheel.js';
import {equipmentKeys} from '../public/arcade-melee.js';

const point = (degrees, distance = 100, current) => {
  const a = degrees * Math.PI / 180;
  return wheelSlot(Math.sin(a) * distance, -Math.cos(a) * distance, current);
};

test('flicks match the number keys clockwise from the top at any distance', () => {
  for (const [index, code] of equipmentKeys.entries()) {
    for (const distance of [25, 70, 900]) {
      for (const offset of [-21, 0, 21]) {
        assert.equal('Digit' + point(index * 45 + offset, distance), code);
      }
    }
  }
});

test('the center ignores jitter and returning there clears a selection', () => {
  assert.equal(wheelSlot(8, -7), 0);
  assert.equal(point(180, 18), 0);
  assert.equal(point(180, 18, 5), 5);
  assert.equal(point(180, 6, 5), 0);
});

test('small motions at a divider keep the current item until the next sector is clear', () => {
  assert.equal(point(24, 60, 1), 1);
  assert.equal(point(29, 60, 1), 2);
  assert.equal(point(21, 60, 2), 2);
  assert.equal(point(-21, 60, 8), 8);
  assert.equal(point(-15, 60, 8), 1);
});

test('tap to browse, flick to equip, or return to center to cancel', () => {
  assert.equal(wheelRelease(75, 0, false), 'browse');
  assert.equal(wheelRelease(650, 0, false), 'cancel');
  assert.equal(wheelRelease(75, 2, true), 'equip');
  assert.equal(wheelRelease(800, 2, true), 'equip');
  assert.equal(wheelRelease(75, 0, true), 'cancel');
});
