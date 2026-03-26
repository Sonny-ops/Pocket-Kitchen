import {
  CUSTOMER_LIMITS,
  GAME_TIMINGS,
  PLAYER,
  STATION_LAYOUT,
  WORLD,
} from "./constants.js";
import { createRng } from "./prng.js";

function createStations() {
  return STATION_LAYOUT.map((station) => ({
    ...station,
    slotItemId: null,
    processing: null,
    readyItemId: null,
    readyRemainingMs: 0,
  }));
}

export function createInitialState(seed = (Date.now() >>> 0) || 1) {
  const rng = createRng(seed);

  return {
    phase: "menu",
    world: { ...WORLD },
    rng,
    time: {
      elapsedMs: 0,
      countdownRemainingMs: GAME_TIMINGS.countdownMs,
      roundRemainingMs: GAME_TIMINGS.roundMs,
    },
    player: {
      x: PLAYER.spawn.x,
      y: PLAYER.spawn.y,
      radius: PLAYER.radius,
      speed: PLAYER.speed,
      facing: "right",
      holdingItemId: null,
      actionState: "idle",
      lockedStationId: null,
    },
    stations: createStations(),
    customers: [],
    customerControl: {
      nextId: 1,
      nextSpawnAtMs: GAME_TIMINGS.customerSpawnMs,
      maxActiveCounters: CUSTOMER_LIMITS.maxActiveCounters,
    },
    score: 0,
    missed: 0,
  };
}

export function resetRoundState(state) {
  state.time.countdownRemainingMs = GAME_TIMINGS.countdownMs;
  state.time.roundRemainingMs = GAME_TIMINGS.roundMs;
  state.player.x = PLAYER.spawn.x;
  state.player.y = PLAYER.spawn.y;
  state.player.facing = "right";
  state.player.holdingItemId = null;
  state.player.actionState = "idle";
  state.player.lockedStationId = null;
  state.stations = createStations();
  state.customers = [];
  state.customerControl.nextId = 1;
  state.customerControl.nextSpawnAtMs = state.time.elapsedMs + GAME_TIMINGS.customerSpawnMs;
  state.score = 0;
  state.missed = 0;
}
