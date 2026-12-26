/** One is a fully grown tree. The last bit of stretch moves the feed without enlarging the artwork. */
export const pullDepth = (distance: number) => {
  const travel = Math.max(0, distance) / 310;
  if (travel <= 0.5) {
    return travel;
  }
  return 0.5 + 0.6 * Math.tanh((travel - 0.5) / 0.6);
};

// Sample the spring by elapsed time so a slow frame never delays the return.
export const releasePull = (depth: number, elapsed: number) => {
  const duration = 230 + 90 * Math.min(1, depth);
  if (elapsed >= duration) {
    return undefined;
  }
  const time = elapsed / duration;
  const phase = 7 * time;
  return depth * Math.exp(-8 * time) * (Math.cos(phase) + (8 / 7) * Math.sin(phase));
};
