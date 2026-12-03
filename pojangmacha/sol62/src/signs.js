import * as THREE from 'three';

function plaque(scene, spec) {
  const canvas = document.createElement('canvas');
  canvas.width = spec.resolution[0];
  canvas.height = spec.resolution[1];
  const context = canvas.getContext('2d');
  const { width, height } = canvas;
  const fill = context.createLinearGradient(0, 0, width, height);
  fill.addColorStop(0, spec.base[0]);
  fill.addColorStop(1, spec.base[1]);
  context.fillStyle = fill;
  context.fillRect(0, 0, width, height);
  context.strokeStyle = spec.ink;
  context.globalAlpha = .55;
  context.lineWidth = 2;
  context.strokeRect(8, 8, width-16, height-16);
  context.globalAlpha = 1;
  context.fillStyle = spec.ink;
  context.textBaseline = 'middle';
  context.textAlign = 'center';
  for (const [text, size, weight, x, y] of spec.lines) {
    context.font = `${weight} ${size}px "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans CJK KR", sans-serif`;
    context.fillText(text, width*x, height*y, width-24);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const [w, h] = spec.size;
  const sign = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w+.035,h+.03,.042),
    new THREE.MeshStandardMaterial({color: 0x36241f, roughness: .52, metalness: .28}));
  sign.add(frame);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w,h),
    new THREE.MeshBasicMaterial({map: texture, color: spec.tint}));
  face.position.z = .023;
  sign.add(face);
  sign.position.set(...spec.position);
  sign.rotation.y = spec.yaw ?? 0;
  scene.add(sign);
}

export function addSigns(scene) {
  const specs = [
    {
      position: [-.86,2.51,.385], size: [1.38,.40], resolution: [512,152],
      base: ['#ffe5ae','#ec9b54'], ink: '#561e13', tint: 0xffcc93,
      lines: [['포장마차',83,900,.50,.42],['어묵   ·   떡볶이   ·   소주',23,700,.50,.812]],
    },
    {
      position: [.88,.67,-.315], size: [.66,.37], resolution: [400,228], yaw: -.06,
      base: ['#df9d6e','#af6950'], ink: '#411e21', tint: 0xfbb98a,
      lines: [['오늘의 메뉴',40,900,.50,.19],['어    묵',32,700,.35,.46],['떡볶이',32,700,.35,.71],
        ['₩ 1,000',26,700,.75,.46],['₩ 4,000',26,700,.75,.71]],
    },
    {
      position: [2.67,2.30,1.92], size: [.38,1.22], resolution: [144,480], yaw: -.13,
      base: ['#422637','#652940'], ink: '#ffc4ba', tint: 0xe688a6,
      lines: [['세',90,800,.5,.21],['탁',90,800,.5,.50],['소',90,800,.5,.79]],
    },
    {
      position: [-2.73,2.52,5.48], size: [.32,.89], resolution: [144,400], yaw: .24,
      base: ['#284b5b','#183141'], ink: '#a9dde2', tint: 0x9bdbe8,
      lines: [['수',85,800,.5,.29],['리',85,800,.5,.68]],
    },
  ];
  specs.forEach(spec => plaque(scene, spec));
}
