import {supplies, supplyOffer} from './survival-offers.js';

const icons = {
  guard:'M12 2 4 5v6q0 7 8 11 8-4 8-11V5z M12 6v11',
  recovery:'M2 13h5l3-9 4 16 3-10 2 3h3',
  salvage:'m12 3 10 5-10 5L2 8z M3 12l9 5 9-5 M3 16l9 5 9-5',
  aid:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  shelter:'M2 16a10 10 0 0 1 20 0H2z M12 2v2 M5 20h14 M6 13q1-3 4-4',
};

export function createSurvivalShop(dialog, trigger, {enter, leave, buy}) {
  const get = selector => dialog.querySelector(selector);
  const balance = get('[data-balance]'), wave = get('[data-wave]'), message = get('[data-message]');
  let run, injured, pendingUntil = 0;
  const rows = supplies.map((item, index) => {
    const upgrade = item.prices.length > 1;
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-keyshortcuts', String(index + 1));
    button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[item.id]}"/></svg>
      <span><b>${item.name}</b> <small></small><span>${item.detail}</span></span>
      <strong></strong><kbd>${index+1}</kbd>`;
    button.onclick = () => {
      if (button.disabled || !dialog.open || performance.now() < pendingUntil) return;
      pendingUntil = performance.now() + 800;
      buy(item.id);
    };
    get(upgrade ? '[data-upgrades]' : '[data-supplies]').append(button);
    return {item, button, level:button.querySelector('small'), price:button.querySelector('strong')};
  });
  function render() {
    const caption = run.phase === 'ready' ? 'Wave ' + run.wave + ' in ' + run.readyIn + 's' : 'Wave ' + run.wave + ' · Live';
    if (wave.textContent !== caption) wave.textContent = caption;
    const funds = run.scrap.toLocaleString();
    if (balance.textContent !== funds) balance.textContent = funds;
    for (const {item, button, level, price} of rows) {
      const {rank, cost, reason} = supplyOffer(run, item, injured);
      const label = reason ?? cost + ' scrap';
      if (price.textContent !== label) price.textContent = label;
      const progress = item.prices.length > 1 ? rank + ' / ' + item.prices.length : '';
      if (level.textContent !== progress) level.textContent = progress;
      const disabled = !!reason || cost > run.scrap;
      if (button.disabled !== disabled) button.disabled = disabled;
    }
  }
  function show() {
    if (!run || dialog.open || document.querySelector('dialog[open]')) return;
    enter();
    render();
    message.textContent = 'Shared funds · The run continues while you shop.';
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  trigger.onclick = show;
  get('[data-close]').onclick = () => dialog.close();
  dialog.addEventListener('close', () => { if (!dialog.open) leave(); });
  return {
    show,
    get open() {return dialog.open;},
    keydown(e) {
      if (e.code === 'KeyI' || e.code === 'Escape') {
        e.preventDefault();
        if (!e.repeat) dialog.close();
      } else if (/^Digit[1-5]$/.test(e.code) && !e.repeat) {
        e.preventDefault();
        rows[Number(e.code.at(-1))-1].button.click();
      }
    },
    update(state, dead, players) {
      run = !dead && ['active','ready'].includes(state?.phase) ? state : null;
      if (trigger.disabled !== !run) trigger.disabled = !run;
      if (!run) {if (dialog.open) dialog.close(); return;}
      injured = players.some(player => player.hp > 0 && player.hp < 100);
      if (dialog.open) render();
    },
    notify(text) {
      pendingUntil = 0;
      message.textContent = text;
    },
  };
}
