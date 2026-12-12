// The menu and the HUD share the live map and score panels. Leave a marker
// at each HUD position so closing the menu restores their original order.
export function createGameMenu(menu, {pause, resume}) {
  const panels = [
    ['.map-panel', '[data-map]'],
    ['#match-card', '[data-scores]'],
    ['#supply-card', '[data-scores]'],
    ['#marina-card', '[data-scores]'],
  ].map(([selector, target]) => ({
    panel: document.querySelector(selector),
    slot: document.createComment(selector),
    target: menu.querySelector(target),
  }));

  function open(touch) {
    if (menu.open) return;
    pause();
    menu.querySelector('#touch-reference').open = false;
    menu.querySelector('[data-navigation]').open = !touch;
    menu.querySelector('[data-objectives]').open = false;
    for (const {panel, slot, target} of panels) {
      if (!slot.parentNode) panel.before(slot);
      target.append(panel);
    }
    menu.showModal();
    menu.scrollTop = 0;
  }

  menu.querySelector('[data-close]').onclick = () => menu.close();
  menu.addEventListener('close', () => {
    // A native close event is queued and can arrive after another Esc.
    if (menu.open) return;
    for (const {panel, slot} of panels) slot.replaceWith(panel);
    resume();
  });
  return open;
}
