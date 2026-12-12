import assert from 'node:assert/strict';
import {MeshStandardMaterial, ShaderLib} from 'three';
import {styleCharacter} from '../public/character-style.js';

const keys = new Set();
for (const kind of ['mike','pink','nathan','army']) {
  const material = new MeshStandardMaterial();
  const original = material.onBeforeCompile;
  styleCharacter(material, kind);
  keys.add(material.customProgramCacheKey());
  if (kind === 'army') {
    assert.equal(material.onBeforeCompile, original);
    continue;
  }
  assert.notEqual(material.onBeforeCompile, original);
  // The two dye-only materials work without a DOM or any extra samplers.
  if (kind === 'nathan') continue;
  const shader = {...ShaderLib.standard, uniforms:{}};
  material.onBeforeCompile(shader);
  assert.deepEqual(shader.uniforms, {});
  const vertex = shader.vertexShader;
  assert.ok(vertex.includes('rest = position;'));
  assert.ok(vertex.indexOf('rest = position;') < vertex.indexOf('#include <skinning_vertex>'));
  assert.match(shader.fragmentShader, /#include <color_fragment>\s+vec3 cloth = diffuseColor.rgb/);
  assert.ok(shader.fragmentShader.includes('dot(geometryNormal, geometryViewDir)'));
}
assert.equal(keys.size, 4, 'each outfit and the original material need distinct shader programs');
