// Instanced unit quads whose per-instance motion is computed in the vertex
// shader from (seed, uTime) — no CPU simulation, so any frame can be rendered
// directly (seek) and motion never depends on frame rate.
import * as THREE from 'three';
import { mulberry32 } from './rng.js';

export function instancedQuads(count, seed, { corners = 'center' } = {}) {
  const g = new THREE.InstancedBufferGeometry();
  const y0 = corners === 'center' ? -0.5 : 0;
  const y1 = corners === 'center' ? 0.5 : 1;
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, y0, 0, 0.5, y0, 0, 0.5, y1, 0, -0.5, y1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const rand = mulberry32(seed);
  const s = new Float32Array(count * 4);
  for (let i = 0; i < s.length; i++) s[i] = rand();
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(s, 4));
  g.instanceCount = count;
  return g;
}

export function particleMesh(geometry, material) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false; // positions are generated in the shader
  return mesh;
}
