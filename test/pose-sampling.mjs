import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Group} from 'three';
import {createRangerRig,poseRig} from '../public/ranger-pose.js';
import {pointSet,readJoints,sampleRanger} from '../public/ragdoll.js';
import {groundHeight} from '../public/world.js';

const dt=1/30;
const actor=()=>({id:1,life:{hp:100},yaw:0,moving:true,holstered:true,
  state:{x:0,y:groundHeight(0,15),z:15,grounded:true}});

test('world matrices are resolved once per queried pose and refreshed after respawn', t=>{
  const original=Group.prototype.updateMatrixWorld;
  let traversals=0;
  t.mock.method(Group.prototype,'updateMatrixWorld',function(force){
    if(!this.parent)traversals++;
    return original.call(this,force);
  });
  const player=actor();
  for(let i=0;i<10;i++)sampleRanger(player,dt);
  assert.equal(traversals,0);
  const first=player.hitPose.joints;
  const saved=first.map(point=>point.clone());
  assert.equal(player.hitPose.joints,first);
  assert.equal(traversals,1);

  player.state.x+=.1;
  sampleRanger(player,dt);
  const next=player.hitPose.joints;
  assert.deepEqual(first,saved,'the next sample leaves the previous buffer intact');
  assert.notDeepEqual(next,first);
  assert.equal(traversals,2);

  player.life={hp:100};
  sampleRanger(player,dt);
  assert.notEqual(player.hitPose.joints,next);
  assert.equal(traversals,3);
});

test('intermittent reads match eager joints through turns, stance changes and landing',()=>{
  const player=actor(),rig=createRangerRig(),expected=pointSet();
  for(let tick=0;tick<100;tick++){
    const state=player.state;
    state.z-=.07;
    state.y=groundHeight(state.x,state.z);
    state.stance=tick>=20 && tick<40 ? 'crouch' : undefined;
    state.grounded=tick<50 || tick>=60;
    player.yaw=Math.sin(tick*.08);
    poseRig(rig,{...player,...state},dt);
    readJoints(rig,expected);
    sampleRanger(player,dt);
    if(tick%7!==0)continue;
    const {x,y,z}=state;
    state.x+=.2;
    assert.deepEqual(player.hitPose.origin,{x,y,z});
    assert.deepEqual(player.hitPose.joints,expected);
    state.x=x;
  }
});
