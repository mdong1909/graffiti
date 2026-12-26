/** One is a fully grown tree. The last bit of stretch moves the feed without enlarging the artwork. */
export const pullDepth = (distance: number) => {
  const travel = Math.max(0, distance) / 310;
  if (travel <= 0.5) {
    return travel;
  }
  return 0.5 + 0.6 * Math.tanh((travel - 0.5) / 0.6);
};

export const releasePull = (depth: number, elapsed: number, preview = false) => {
  const size = Math.min(1, depth);
  const hold = preview ? 4800 : 750 * size ** 3;
  const duration = 380 + 420 * size;
  if (elapsed >= hold + duration) {
    return undefined;
  }

  const recoil = 420;
  const tension = 0.1 * size ** 2;
  const stretch = depth - tension * (1 - spring(elapsed / recoil, 14));
  const closing = Math.max(0, elapsed - hold) / duration;
  return {
    depth: stretch * spring(closing, 7),
    pause: elapsed >= recoil ? Math.max(0, hold - elapsed) : 0,
  };
};

// A damped spring released from rest. Sampling elapsed time keeps the bounce independent of frame rate.
const spring = (time: number, frequency: number) => {
  if (time >= 1) {
    return 0;
  }
  const phase = frequency * time;
  return Math.exp(-8 * time) * (Math.cos(phase) + (8 / frequency) * Math.sin(phase));
};
