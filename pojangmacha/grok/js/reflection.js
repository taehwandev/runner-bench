import * as THREE from "three";

const vertexShader = `
  uniform mat4 textureMatrix;
  uniform float uTime;
  varying vec4 vUv;
  varying vec3 vWorld;
  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    worldPosition.x += sin(worldPosition.x * 14.0 + uTime * 2.1) * 0.012;
    worldPosition.z += cos(worldPosition.z * 12.0 - uTime * 1.6) * 0.012;
    vWorld = worldPosition.xyz;
    vUv = textureMatrix * worldPosition;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const fragmentShader = `
  uniform sampler2D tDiffuse;
  uniform vec3 waterColor;
  varying vec4 vUv;
  varying vec3 vWorld;
  void main() {
    vec3 reflected = texture2DProj(tDiffuse, vUv).rgb;
    vec3 viewDir = normalize(cameraPosition - vWorld);
    float fresnel = pow(1.0 - clamp(dot(viewDir, vec3(0.0, 1.0, 0.0)), 0.0, 1.0), 2.2);
    vec3 color = mix(waterColor, reflected, 0.34 + fresnel * 0.4);
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createReflection(renderer) {
  const rt = new THREE.WebGLRenderTarget(640, 960, {
    type: THREE.HalfFloatType,
    samples: 0,
  });
  const textureMatrix = new THREE.Matrix4();
  const virtualCamera = new THREE.PerspectiveCamera();
  const material = new THREE.ShaderMaterial({
    uniforms: {
      textureMatrix: { value: textureMatrix },
      tDiffuse: { value: rt.texture },
      waterColor: { value: new THREE.Color(0x141820) },
      uTime: { value: 0 },
    },
    vertexShader,
    fragmentShader,
  });
  let hidden = [];
  const planeY = 0.02;
  const normal = new THREE.Vector3(0, 1, 0);
  const reflectorPoint = new THREE.Vector3(0, planeY, 0);
  const cameraPosition = new THREE.Vector3();
  const rotation = new THREE.Matrix4();
  const look = new THREE.Vector3();
  const view = new THREE.Vector3();
  const target = new THREE.Vector3();
  const clip = new THREE.Vector4();
  const q = new THREE.Vector4();
  const reflectorPlane = new THREE.Plane();

  function resize(width, height) {
    rt.setSize(Math.max(320, width >> 1), Math.max(480, height >> 1));
  }

  function update(scene, camera, time) {
    material.uniforms.uTime.value = time;
    cameraPosition.setFromMatrixPosition(camera.matrixWorld);
    view.copy(reflectorPoint).sub(cameraPosition);
    if (view.dot(normal) > 0) return;
    view.reflect(normal).negate().add(reflectorPoint);
    rotation.extractRotation(camera.matrixWorld);
    look.set(0, 0, -1).applyMatrix4(rotation).add(cameraPosition);
    target.copy(reflectorPoint).sub(look).reflect(normal).negate().add(reflectorPoint);
    virtualCamera.position.copy(view);
    // Horizontal mirror: local +Z lies on world +Y, so reflected up is -Z.
    virtualCamera.up.set(0, 0, -1);
    virtualCamera.lookAt(target);
    virtualCamera.far = camera.far;
    virtualCamera.near = camera.near;
    virtualCamera.fov = camera.fov;
    virtualCamera.aspect = camera.aspect;
    virtualCamera.updateProjectionMatrix();
    virtualCamera.updateMatrixWorld();
    textureMatrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    textureMatrix.multiply(virtualCamera.projectionMatrix);
    textureMatrix.multiply(virtualCamera.matrixWorldInverse);
    reflectorPlane.setFromNormalAndCoplanarPoint(normal, reflectorPoint);
    reflectorPlane.applyMatrix4(virtualCamera.matrixWorldInverse);
    clip.set(reflectorPlane.normal.x, reflectorPlane.normal.y, reflectorPlane.normal.z, reflectorPlane.constant);
    const projection = virtualCamera.projectionMatrix;
    q.x = (Math.sign(clip.x) + projection.elements[8]) / projection.elements[0];
    q.y = (Math.sign(clip.y) + projection.elements[9]) / projection.elements[5];
    q.z = -1;
    q.w = (1 + projection.elements[10]) / projection.elements[14];
    clip.multiplyScalar(2 / clip.dot(q));
    projection.elements[2] = clip.x;
    projection.elements[6] = clip.y;
    projection.elements[10] = clip.z + 1 - 0.003;
    projection.elements[14] = clip.w;
    hidden.forEach((obj) => { obj.visible = false; });
    const previous = renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(rt);
      renderer.clear();
      renderer.render(scene, virtualCamera);
      renderer.setRenderTarget(previous);
    } finally {
      hidden.forEach((obj) => { obj.visible = true; });
    }
  }

  return {
    material,
    resize,
    update,
    setHidden(list) { hidden = list; },
    dispose() { rt.dispose(); material.dispose(); },
  };
}

