import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

const shader = {
  name: 'Rain-soaked asphalt',
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, time: { value: 0 } },
  vertexShader: `
    uniform mat4 textureMatrix;
    varying vec4 vReflection;
    varying vec3 vWorld;
    void main() {
      vReflection = textureMatrix * vec4(position, 1.);
      vWorld = (modelMatrix * vec4(position, 1.)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float time;
    varying vec4 vReflection;
    varying vec3 vWorld;

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }
    float noise(vec2 p) {
      vec2 f = fract(p), i = floor(p);
      vec2 w = f*f*(3.-2.*f);
      return mix(mix(hash(i), hash(i+vec2(1.,0.)), w.x),
                 mix(hash(i+vec2(0.,1.)), hash(i+1.), w.x), w.y);
    }
    void main() {
      vec2 p = vWorld.xz;
      vec3 view = normalize(cameraPosition - vWorld);
      float pooling = noise(p*vec2(2.05, .98))*.64 + noise(p*3.9)*.22 + noise(p*10.)*.14;
      float pooled = smoothstep(.48,.60,pooling) * (1.-smoothstep(1.9,2.62,abs(p.x)));
      float gravel = noise(p*89.)*.54 + noise(p*33.)*.46;
      vec2 ripple = vec2(noise(p*18.+vec2(0.,time*5.)), noise(p*22.-vec2(time*3.,0.))) - .5;
      vec2 texel = vReflection.xy/vReflection.w + ripple * mix(.018,.006,pooled);
      vec3 reflected = texture2D(tDiffuse, texel).rgb*.5;
      reflected += texture2D(tDiffuse, texel+ripple*.007).rgb*.27;
      reflected += texture2D(tDiffuse, texel-ripple*.009).rgb*.23;
      float fresnel = pow(1.-max(view.y,0.), 2.2);
      float amber = exp(-length((p-vec2(.02,-.15))*vec2(1.0,.59))*.91);
      float cyan = exp(-length((p-vec2(-2.62,5.))*vec2(.82,.5))*1.03);
      float rose = exp(-length((p-vec2(2.76,1.))*vec2(1.2,.6))*1.12);
      vec3 base = vec3(.023,.037,.050) * (.38 + gravel*.85 + noise(p*2.5)*.25);
      base += amber * vec3(.13,.044,.012) + cyan*vec3(.008,.047,.066) + rose*vec3(.046,.012,.034);
      float seam = 1.-smoothstep(.009,.026,abs(abs(p.x)-2.52+.016*noise(p*8.)));
      base *= 1.-seam*.43;
      vec3 color = base * (1.-pooled*.46) +
        reflected * mix(.085,.70,pooled) * mix(.30,1.,fresnel) * vec3(.86,.94,1.);
      float fog = 1.-exp(-length(cameraPosition-vWorld)*.042);
      color = mix(color,vec3(.014,.028,.046),fog*.58);
      gl_FragColor = vec4(color,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
};

export function addPavement(scene) {
  const mirror = new Reflector(new THREE.PlaneGeometry(6.1, 36), {
    textureWidth: 448, textureHeight: 796, multisample: 0, clipBias: .001, shader,
  });
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.z = 7.3;
  scene.add(mirror);
  return time => { mirror.material.uniforms.time.value = time; };
}
