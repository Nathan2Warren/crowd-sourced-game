const card = document.getElementById('zombie-card');
const status = document.getElementById('zombie-status');
const tally = document.getElementById('zombie-tally');
const start = document.getElementById('zombie-start');
const tools = document.getElementById('survival-tools');
const fund = document.getElementById('squad-scrap');

export function survivalHud(run, size) {
  card.hidden = false;
  const lobby = run.phase==='lobby', finished = run.phase==='finished';
  tools.hidden = lobby || finished;
  if (!tools.hidden) {
    const balance = run.scrap.toLocaleString() + ' scrap';
    if (fund.textContent !== balance) fund.textContent = balance;
  } else document.getElementById('survival-notice').hidden=true;
  card.classList.toggle('run-finished',finished);
  const title = lobby ? 'Harbor Key · '+size+' in squad' :
    finished ? 'Squad down · Final score '+run.score.toLocaleString()+(run.newBest?' · New best!':'') :
    run.phase==='ready' ? (run.brute ? 'Brute wave '+run.wave+' in '+run.readyIn+'s' : 'Wave '+run.wave+' in '+run.readyIn+'s') :
    'Wave '+run.wave+(run.brute?' · Brute':'')+' · '+run.waveKills+' / '+run.goal+' defeated';
  if (status.textContent!==title) status.textContent=title;
  const bonus = run.bonus && run.phase==='ready' && run.bonus.wave===run.wave-1 ?
    'Wave '+run.bonus.wave+' cleared · +'+run.bonus.points.toLocaleString()+(run.bonus.flawless?' flawless':'')+' · ' : '';
  const combo = run.combo>=2 && run.phase==='active' ? ' · Combo ×'+(1+.5*(Math.min(5,run.combo)-1)) : '';
  const best = run.best ? ' · Best '+run.best.toLocaleString() : '';
  const text = lobby ? 'Warm up here. A sedan is parked beside the squad spawn.'+best :
    finished ? run.kills+' kills · Reached wave '+run.wave+best :
    bonus+run.score.toLocaleString()+' points · '+run.kills+' squad kills'+combo;
  if (tally.textContent!==text) tally.textContent=text;
  start.hidden = !lobby && !finished;
  start.textContent = finished ? 'Play again' : size===1 ? 'Start solo run' : 'Start squad run';
}
