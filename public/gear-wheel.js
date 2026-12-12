// Slots start at twelve o'clock and run clockwise. A little angular overlap
// keeps a flick near a divider from alternating between two choices.
const turn = Math.PI * 2;
const step = turn / 8;
export function wheelSlot(x, y, current = 0) {
  const distance = Math.hypot(x, y);
  if (distance < (current ? 11 : 23)) return 0;
  const angle = Math.atan2(x, -y);
  if (current) {
    const delta = angle - (current - 1) * step;
    if (Math.cos(delta) >= Math.cos(step / 2 + .075)) return current;
  }
  return (Math.round(angle / step) + 8) % 8 + 1;
}

export function wheelRelease(elapsed, hovered, moved) {
  if (hovered) return 'equip';
  return !moved && elapsed < 240 ? 'browse' : 'cancel';
}

// Original monochrome inventory glyphs, all in the same 80 × 40 view box.
const items = [
  ['Carbine', 'M3 19h15l5-6h8v-3h9v3h22v3h13v3H62v3H45l4 10-8 3-6-12h-5l-3 10h-7l2-11h-4L4 29z'],
  ['Sidearm', 'M17 9h46v10H43l-4 8H29l-3 9H14l7-18h-4zM32 19l-2 5h7l2-5z'],
  ['Scoped rifle', 'M1 21l17-4h14v-4h-6V7h20v6h-6v4h15v1h22v3H55v2H40v7h-8v-7h-7l-5 8h-6l3-7L2 30z'],
  ['Launcher', 'M7 12h5v2h18V9h11v5h21v-3h9v16h-9v-3H43l-3 9h-7l1-9H12v2H7L2 29V9z'],
  ['Projector', 'M4 14h9v-4h8v4h6v12H4zM29 13h17l6 4h10v5H46l-4 11h-7l2-10h-8zM70 26q-9-3-3-12l2 4q5-5 3-11 13 16-2 19'],
  ['Molotov', 'M28 15l7-5 2-7 8 2-2 7 3 6-4 20-19-4zM48 12q-1-7 9-10l-1 4 6-1q-4 8-14 7'],
  ['Bat', 'M12 29l3-2 1 1 22-12 22-13q9-4 11 5 2 4-5 7L41 24l-22 9 1 2-4 2z'],
  ['Sword', 'M9 32l15-8-6-9 4-2 5 6L61 4l14-1-11 11-33 11 3 9-4 2-5-8-13 9z'],
];

const svgNS = 'http://www.w3.org/2000/svg';
function svg(tag, attrs, text) {
  const el = document.createElementNS(svgNS, tag);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  if (text != null) el.textContent = text;
  return el;
}

function sector([label, icon], index) {
  const angle = index * step, rotation = 'rotate(' + (index * 45) + ')';
  const point = (r, a) => [r * Math.sin(a), -r * Math.cos(a)].join(' ');
  const half = step / 2 - .009;
  const arc = (r, direction) => 'A ' + r + ' ' + r + ' 0 0 ' + direction + ' ' + point(r, direction ? half : -half);
  const group = svg('g', {class:'wheel-sector', 'data-slot':index + 1});
  const band = 'M ' + point(270, -half) + ' ' + arc(270, 1);
  group.append(
    svg('path', {class:'sector-bg', transform:rotation, d:band + ' L ' + point(119, half) + ' ' + arc(119, 0) + ' Z'}),
    svg('path', {class:'sector-edge', transform:rotation, d:band}),
  );
  const content = svg('g', {transform:'translate(' + point(195, angle) + ')'});
  content.append(
    svg('path', {class:'sector-icon', 'fill-rule':'evenodd', transform:'translate(-40 -24)', d:icon}),
    svg('text', {class:'sector-name', y:35}, label),
    svg('text', {class:'sector-key', y:-33}, index + 1),
  );
  group.append(content);
  return group;
}

export function createGearWheel(root, equipment) {
  const ring = root.querySelector('svg');
  const sectors = items.map(sector);
  ring.append(...sectors);
  const marker = svg('circle', {class:'wheel-pointer', r:6});
  ring.append(marker);
  const caption = root.querySelector('[data-caption]');
  const title = root.querySelector('strong');
  const hint = root.querySelector('[data-hint]');
  let start, current, holstered, hovered, moved, browsing, x, y, scale;
  root.addEventListener('contextmenu', event => event.preventDefault());

  function highlight(slot) {
    hovered = slot;
    sectors.forEach((sector, i) => {
      sector.classList.toggle('equipped', current === i + 1);
      sector.classList.toggle('picked', slot === i + 1);
    });
    caption.textContent = slot ? 'Selected' : holstered ? 'Put away' : 'Equipped';
    title.textContent = equipment[slot || current].name;
    marker.style.display = slot ? '' : 'none';
  }

  function move(event, locked) {
    const cursor = browsing && !locked;
    if (cursor) {
      x = event.clientX - innerWidth / 2;
      y = event.clientY - innerHeight / 2;
    } else {
      x += event.movementX;
      y += event.movementY;
    }
    // Bound the virtual cursor so a long swipe doesn't require a long return.
    const distance = Math.hypot(x, y);
    const limit = 245 / scale;
    if (distance > limit) { x *= limit / distance; y *= limit / distance; }
    const slot = cursor && distance * scale < 119 ? 0 : wheelSlot(x, y, hovered);
    if (slot) moved = true;
    if (slot !== hovered) highlight(slot);
    // Keep the direction indicator clear of the glyphs even on a short flick.
    if (slot && !cursor) {
      const radius = 130 / Math.min(distance, limit);
      marker.setAttribute('cx', radius * x);
      marker.setAttribute('cy', radius * y);
    }
  }

  return {
    get open() { return !root.hidden; },
    get choice() { return hovered; },
    show(slot, time, putAway) {
      start = time;
      current = slot;
      holstered = putAway;
      x = y = 0;
      browsing = moved = false;
      root.hidden = false;
      scale = 560 / ring.getBoundingClientRect().width;
      hint.textContent = 'Flick and release B';
      highlight(0);
    },
    move,
    click(event, locked) {
      if (browsing && !locked) move(event, locked);
      return hovered;
    },
    release(time, locked) {
      const action = wheelRelease(time - start, hovered, moved);
      if (action === 'browse') {
        browsing = true;
        root.classList.toggle('use-cursor', !locked);
        hint.textContent = 'Click to equip';
      }
      return action;
    },
    hide() {
      root.hidden = true;
      root.classList.remove('use-cursor');
    },
  };
}
