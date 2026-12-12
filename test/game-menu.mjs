import assert from 'node:assert/strict';
import {createGameMenu} from '../public/game-menu.js';

// Model the HUD slots and the delayed close event of a native dialog.
const hud = new Map();
const parts = new Map();
globalThis.document = {
  querySelector(selector) {
    const panel = {before(slot) {slot.parentNode = hud;}};
    hud.set(selector, panel);
    return panel;
  },
  createComment(selector) {
    return {replaceWith(panel) {
      assert.equal(this.parentNode, hud);
      hud.set(selector, panel);
      this.parentNode = null;
    }};
  },
};
const menu = Object.assign(new EventTarget(), {
  open: false,
  showModal() {this.open = true;},
  close() {this.open = false;},
  querySelector(selector) {
    if (!parts.has(selector)) parts.set(selector, {append(panel) {
      for (const [key, value] of hud) if (value === panel) hud.delete(key);
    }});
    return parts.get(selector);
  },
});
const actions = [];
const open = createGameMenu(menu, {
  pause: () => actions.push('pause'),
  resume: () => actions.push('resume'),
});
const original = new Map(hud);
open(false);
open(false);
assert.equal(menu.open, true);
assert.equal(hud.size, 0);
assert.equal(parts.get('[data-navigation]').open, true);
assert.equal(parts.get('[data-objectives]').open, false);
assert.deepEqual(actions, ['pause']);

menu.close();
open(true);
menu.dispatchEvent(new Event('close'));
assert.equal(hud.size, 0, 'a stale close must leave the reopened menu intact');
assert.equal(parts.get('[data-navigation]').open, false);
parts.get('[data-close]').onclick();
menu.dispatchEvent(new Event('close'));
assert.equal(menu.open, false);
assert.deepEqual(actions, ['pause', 'pause', 'resume']);
assert.equal(hud.size, 4);
for (const [key, panel] of original) assert.equal(hud.get(key), panel);
