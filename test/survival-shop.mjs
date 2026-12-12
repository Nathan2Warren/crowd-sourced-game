import assert from 'node:assert/strict';
import {test} from 'node:test';
import {zombieSurvival} from '../zombie-survival.js';
import {quoteSupply} from '../survival-shop.js';
import {spendScrap} from '../survival-scrap.js';
import {damageActor, recoverPlayerHealth} from '../public/rivals.js';

function begin(){
  const game=zombieSurvival(), {state}=game;
  const players=new Map([1,2].map(id=>[id,{id,inputs:[],lastSeq:0}]));
  game.start(players,0);
  const buy=item=>spendScrap(state,players.get(1),{...state},()=>quoteSupply(state,players,item,100));
  return {game,state,players,buy};
}

test('ranks benefit the whole squad, including late joiners, and reset on a new run',()=>{
  const {game,state,players,buy}=begin();
  buy('guard');
  assert.equal(state.scrap,40);
  buy('guard');
  assert.equal(state.upgrades.guard,1);
  const late={id:3,inputs:[]};
  game.join(late,100);
  for(const player of [...players.values(),late]){
    damageActor(player,20,200);
    assert.equal(player.life.hp,82);
  }
  state.scrap=1000;
  buy('guard');buy('guard');buy('guard');
  assert.equal(state.upgrades.guard,3);
  assert.equal(state.scrap,560);
  assert.equal(begin().state.upgrades.guard,0);
  buy('__proto__');
  assert.equal(state.scrap,560);
});

test('recovery advances the first health tick by two seconds per rank',()=>{
  const {players,buy}=begin(), p=players.get(2);
  buy('recovery');
  damageActor(p,25,100);
  recoverPlayerHealth(p,339);
  assert.equal(p.life.hp,75);
  recoverPlayerHealth(p,340);
  assert.equal(p.life.hp,76);
});

test('salvage pays per defeat, then the build and shop break starts',()=>{
  const {game,state,players,buy}=begin();
  buy('salvage');
  players.get(2).life.hp=0;
  const down=Array.from({length:6},()=>({life:{hp:0},state:{}}));
  game.advance(players,down,90,{hp:{}});
  assert.equal(state.scrap,20+6*13+40);
  assert.equal(state.wave,2);
  assert.equal(state.readyIn,10);
  assert.equal(players.get(2).life.hp,100);
});

test('instant supplies do not charge for a full squad or a repeated shield',()=>{
  const {state,players,buy}=begin();
  buy('aid');
  assert.equal(state.scrap,120);
  players.get(1).life.hp=80;
  players.get(2).life.hp=0;
  buy('aid');
  assert.equal(players.get(1).life.hp,100);
  assert.equal(players.get(2).life.hp,0);
  assert.equal(state.scrap,75);
  state.scrap=200;
  buy('shelter');buy('shelter');
  assert.equal(state.scrap,110);
  assert.equal(players.get(1).life.immuneUntil,250);
  assert.equal(players.get(2).life.immuneUntil,60);
  state.wave++;
  buy('shelter');
  assert.equal(state.scrap,20);
});
