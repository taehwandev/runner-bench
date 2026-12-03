export const duration = 30;

const shots = [
  {
    name: 'Approach', start: 0, fov: 47,
    from: [.48, 1.65, 9.85], to: [-.22, 1.57, 6.35],
    lookFrom: [-.18, 1.48, -.35], lookTo: [-.05, 1.59, -.65],
  },
  {
    name: 'Counter', start: 10, fov: 48,
    from: [-1.24, 1.96, 2.62], to: [.42, 1.76, 1.91],
    lookFrom: [-.57, 1.64, -.76], lookTo: [-.31, 1.73, -.81],
  },
  {
    name: 'Retreat', start: 19, fov: 46,
    from: [.83, .76, 5.66], to: [-.28, 1.40, 10.34],
    lookFrom: [-.10, 1.43, -.25], lookTo: [0, 1.61, -.52],
  },
];

const mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);

export function frameAt(time) {
  const index = time < 10 ? 0 : time < 19 ? 1 : 2;
  const shot = shots[index];
  const end = shots[index + 1]?.start ?? duration;
  const progress = (time - shot.start) / (end - shot.start);
  const eased = progress * progress * (3 - 2 * progress);
  const u = .46 * progress + .54 * eased;
  const position = mix(shot.from, shot.to, u);
  position[1] += Math.sin(time * .79) * .009;
  return { shot: shot.name, position, target: mix(shot.lookFrom, shot.lookTo, u), fov: shot.fov };
}
