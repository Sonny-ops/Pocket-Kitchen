export function createRng(seed) {
  const sanitizedSeed = (seed >>> 0) || 1;
  return {
    seed: sanitizedSeed,
    state: sanitizedSeed,
  };
}

export function nextFloat(rng) {
  rng.state = (1664525 * rng.state + 1013904223) >>> 0;
  return rng.state / 4294967296;
}

export function pickOne(rng, list) {
  if (!list.length) {
    return null;
  }
  const index = Math.floor(nextFloat(rng) * list.length);
  return list[index];
}
