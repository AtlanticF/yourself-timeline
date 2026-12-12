// Cubic Hermite keys: time, distance along the camera rail, velocity.
// The near-stop at the dial is deliberate. Preserve velocity across every splice.
const keys = [
  [0, 0.008, 0.24],
  [0.19, 0.151, 1.05],
  [0.349, 0.268, 0.205],
  [0.438, 0.276, 0.044],
  [0.545, 0.35, 1.56],
  [0.68, 0.621, 2.35],
  [0.8, 0.84, 1.21],
  [0.91, 0.937, 0.42],
  [1, 0.966, 0.12],
];
export function rail(p) {
  let i = 1;
  while (i < keys.length - 1 && p > keys[i][0]) i++;
  const [x, y, m] = keys[i - 1],
    [end, target, n] = keys[i];
  const h = end - x,
    s = (p - x) / h;
  const a = 2 * (y - target) + h * (m + n),
    b = 3 * (target - y) - h * (2 * m + n);
  return {
    position: y + s * (h * m + s * (b + a * s)),
    speed: m + (s * (2 * b + 3 * a * s)) / h,
  };
}
export function chronology(p) {
  return (
    (rail(p).position - keys[0][1]) / (keys[keys.length - 1][1] - keys[0][1])
  );
}

// Keep camera, footfalls, narration and the count on the same pausable clock.
export function stride(q) {
  return 9 * q + 7 * q * q;
}
export function travelClock(p) {
  const run = Math.min(1, p / 0.445);
  const flight = Math.max(0, (p - 0.356) / 0.644);
  const amount = (0.125 * stride(run)) / 16 + 0.875 * chronology(flight);
  return { run, flight, amount };
}
