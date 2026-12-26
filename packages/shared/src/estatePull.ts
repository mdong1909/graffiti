/** One is a fully grown tree. The last bit of stretch moves the feed without enlarging the artwork. */
export const pullDepth = (distance: number, available: number) => {
  const depth = resistedDepth(distance);
  // A low starting point can leave too little screen to finish the pull. Ease in the missing
  // growth near the bottom, keeping the same resistance for the first part of every swipe.
  const limit = Math.max(220, available * 0.86);
  const missing = 1 - resistedDepth(limit);
  if (missing <= 0 || distance <= limit * 0.6) {
    return depth;
  }
  const progress = Math.min(1, (distance / limit - 0.6) / 0.4);
  return Math.min(1.1, depth + missing * progress ** 2 * (3 - 2 * progress));
};

const resistedDepth = (distance: number) => {
  const travel = Math.max(0, distance) / 480;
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
