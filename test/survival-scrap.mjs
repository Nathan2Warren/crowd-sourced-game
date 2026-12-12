import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spendScrap} from '../survival-scrap.js';
import {zombieSurvival} from '../zombie-survival.js';

function run(){
  const game=zombieSurvival(), player={id:1,inputs:[],lastSeq:0};
  const squad=new Map([[1,player]]);
  game.start(squad,10);
  return {game,player,squad,state:game.state};
}

test('a fresh squad gets one fund, earns once per defeat and gets a flawless bonus',()=>{
  const {game,state,squad}=run();
  assert.equal(state.scrap,120);
  game.join({id:2,inputs:[],lastSeq:0},11);
  const down=Array.from({length:6},()=>({state:{x:0,y:0,z:0},life:{hp:0}}));
  game.advance(squad,down,100,{hp:{}});
  assert.equal(state.scrap,120+60+60);
  game.advance(squad,down,101,{hp:{}});
  assert.equal(state.scrap,240);
  assert.equal(run().state.scrap,120);
});

test('only a current, affordable offer from a living player changes the fund',()=>{
  const {state,player}=run(), order={...state};
  let grants=0;
  const buy=(cost,request=order)=>spendScrap(state,player,request,()=>({cost,apply(){grants++;},message:'OK'}));
  assert.notEqual(buy(121),'OK');
  assert.notEqual(buy(-9),'OK');
  assert.notEqual(buy(10,{...order,runId:9}),'OK');
  assert.equal(buy(40),'OK');
  assert.notEqual(buy(40),'OK');
  player.life.hp=0;
  assert.notEqual(buy(40,{...state}),'OK');
  assert.equal(state.scrap,80);
  assert.equal(grants,1);
  assert.equal(state.score,0);
});
