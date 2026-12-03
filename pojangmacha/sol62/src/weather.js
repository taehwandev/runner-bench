import * as THREE from 'three';
function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}


function rainfall(scene, random) {
  const seeds = [];
  const points = [];
  for (let i = 0; i < 4300; i++) {
    const seed = [(random()-.5)*7.4, random()*22-4, random(), random()];
    seeds.push(...seed, ...seed);
    points.push(0, 0, 0, 0, 1, 0);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('drop', new THREE.Float32BufferAttribute(seeds, 4));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { time: { value: 0 } },
    vertexShader: `
      attribute vec4 drop;
      uniform float time;
      varying float vOpacity;
      varying float vWarm;
      void main() {
        float y = mod(drop.z * 8. - time * (6.2 + drop.w * 4.), 8.);
        vec3 p = vec3(drop.x + y*.095, y, drop.y + y*.045);
        float edge = abs(p.x);
        float shelter = step(edge,1.86) * step(p.z,.34) * step(-3.48,p.z) * (1.-step(2.81,y));
        vWarm = exp(-.5*length((p-vec3(0.,1.5,.15))*vec3(1.2,.64,1.)));
        vec4 eye = modelViewMatrix * vec4(p,1.);
        float streak = .075 + drop.w*.125;
        vOpacity = (1.-shelter) * smoothstep(.02,.17,y) * (1.-smoothstep(2.82,3.08,edge)) *
          (.10 + drop.w*.29) * (.72 + vWarm*.55) *
          smoothstep(.30,1.23,-eye.z) * (1.-smoothstep(5.,24.,-eye.z));
        vOpacity *= mix(.66,1.,position.y);
        p += position.y * vec3(streak*.095, streak, streak*.045);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
      }
    `,
    fragmentShader: `
      varying float vOpacity;
      varying float vWarm;
      void main() {
        gl_FragColor = vec4(mix(vec3(.26,.43,.57),vec3(.84,.48,.25),vWarm), vOpacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const rain = new THREE.LineSegments(geometry, material);
  rain.frustumCulled = false;
  scene.add(rain);
  return time => { material.uniforms.time.value = time; };
}

function ripples(scene, random) {
  const geometry = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2, 2));
  const seeds = [];
  for (let i = 0; i < 210; i++) seeds.push((random()-.5)*5.2, random()*14+.35, random(), random());
  geometry.setAttribute('drop', new THREE.InstancedBufferAttribute(new Float32Array(seeds), 4));
  geometry.instanceCount = 210;
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { time: { value: 0 } },
    vertexShader: `
      attribute vec4 drop;
      uniform float time;
      varying vec2 vUv;
      varying float vFade;
      varying float vWarm;
      void main() {
        vUv = uv * 2. - 1.;
        float age = fract(time * (.88 + drop.w * .65) + drop.z);
        float size = .02 + age * (.10 + drop.w * .12);
        vec3 p = vec3(drop.x + position.x*size, .008, drop.y + position.y*size);
        vFade = (1.-age) * smoothstep(0.,.08,age);
        vWarm = exp(-.48 * length(vec2(drop.x,drop.y*.65)));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying float vFade;
      varying float vWarm;
      void main() {
        float d = length(vUv);
        float ring = 1.-smoothstep(.024,.10,abs(d-.78));
        float inner = 1.-smoothstep(.03,.12,abs(d-.51));
        float sparkle = ring*.20 + inner*.075;
        gl_FragColor = vec4(mix(vec3(.15,.28,.38),vec3(.64,.33,.13),vWarm),vFade*sparkle);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  scene.add(mesh);
  return time => { material.uniforms.time.value = time; };
}

function steam(scene, origins, random) {
  const data = [], sources = [];
  for (const origin of origins) {
    for (let i = 0; i < 24; i++) {
      data.push(i / 24, random(), random(), random());
      sources.push(...origin.toArray());
    }
  }
  const geometry = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2, 2));
  geometry.setAttribute('puff', new THREE.InstancedBufferAttribute(new Float32Array(data), 4));
  geometry.setAttribute('source', new THREE.InstancedBufferAttribute(new Float32Array(sources), 3));
  geometry.instanceCount = data.length / 4;
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { time: { value: 0 } },
    vertexShader: `
      uniform float time;
      attribute vec4 puff;
      attribute vec3 source;
      varying vec2 vUv;
      varying vec3 vNoise;
      varying float vOpacity;
      void main() {
        float age = fract(puff.x + time * (.32+puff.y*.07));
        float wave = sin(age*8. + puff.y*6.28);
        float offset = (puff.z-.5) * (.23+age*.45);
        vec3 center = source + vec3(offset + wave*age*.11 + age*age*.29,
          .018 + age*(.67+puff.w*.39), (puff.w-.5)*.26 - age*.21);
        vec4 eye = modelViewMatrix * vec4(center,1.);
        float size = .063 + .20*age;
        float angle = puff.y*6.28 + age*1.4;
        eye.xy += mat2(cos(angle),-sin(angle),sin(angle),cos(angle)) * (position.xy * vec2(size,size*1.27));
        vUv = uv*2.-1.;
        vOpacity = sin(age*3.14159) * (.105 + puff.w*.09);
        vNoise = vec3(puff.y*18.,puff.z*23., age);
        gl_Position = projectionMatrix * eye;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vNoise;
      varying float vOpacity;
      float hash(vec2 p) {
        p = fract(p * vec2(123.34,456.21));
        p += dot(p,p+45.32);
        return fract(p.x*p.y);
      }
      float noise(vec2 p) {
        vec2 i=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
          mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      void main() {
        vec2 p = vUv*2.9 + vNoise.xy + vec2(.1,-vNoise.z*1.8);
        float shape = noise(p)*.68 + noise(p*2.12)*.23 + noise(p*4.3)*.09;
        float vapor = smoothstep(.16,.71,shape) * (1.-smoothstep(.12,1.,length(vUv)));
        gl_FragColor = vec4(mix(vec3(.65,.54,.40),vec3(.95,.67,.38),shape),vOpacity*vapor);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  scene.add(mesh);
  return time => { material.uniforms.time.value = time; };
}

export function addWeather(scene, origins) {
  const random = seeded(7923);
  const updates = [rainfall(scene, random), ripples(scene, random), steam(scene, origins, random)];
  return time => updates.forEach(update => update(time));
}
