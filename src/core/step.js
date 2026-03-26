import {
  CUSTOMER_SPEED,
  GAME_TIMINGS,
  INTERACT_DISTANCE,
  SCORE_RULES,
} from "./constants.js";
import {
  DISHES,
  getDishById,
  getDishForServedItem,
  getPlatedItem,
  getTransform,
  isBurntItem,
} from "./recipes.js";
import { pickOne } from "./prng.js";
import { resetRoundState } from "./state.js";

export function startShift(state) {
  resetRoundState(state);
  state.phase = "countdown";
}

export function returnToMenu(state) {
  resetRoundState(state);
  state.phase = "menu";
}

export function stepGame(state, input, dtMs) {
  state.time.elapsedMs += dtMs;

  if (state.phase === "menu" || state.phase === "results") {
    return;
  }

  if (state.phase === "countdown") {
    state.time.countdownRemainingMs -= dtMs;
    if (state.time.countdownRemainingMs <= 0) {
      state.time.countdownRemainingMs = 0;
      state.phase = "playing";
      state.time.roundRemainingMs = GAME_TIMINGS.roundMs;
      spawnInitialCustomers(state);
      state.customerControl.nextSpawnAtMs =
        state.time.elapsedMs + GAME_TIMINGS.customerSpawnMs;
    }
    return;
  }

  if (state.phase !== "playing") {
    return;
  }

  movePlayer(state, input, dtMs);
  updateStationProcessing(state, dtMs);
  updateCustomers(state, dtMs);

  if (input.interactPressed) {
    handleInteraction(state);
  }

  spawnCustomersOnSchedule(state);

  state.time.roundRemainingMs = Math.max(0, state.time.roundRemainingMs - dtMs);
  if (state.time.roundRemainingMs <= 0) {
    clearSlicingLock(state.player);
    state.phase = "results";
  }
}

function movePlayer(state, input, dtMs) {
  const player = state.player;
  if (player.actionState === "slicing") {
    return;
  }

  const dtSeconds = dtMs / 1000;
  const xInput = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const yInput = (input.down ? 1 : 0) - (input.up ? 1 : 0);

  if (xInput === 0 && yInput === 0) {
    return;
  }

  const length = Math.hypot(xInput, yInput) || 1;
  const velocityX = (xInput / length) * player.speed * dtSeconds;
  const velocityY = (yInput / length) * player.speed * dtSeconds;

  player.x = clamp(player.x + velocityX, player.radius, state.world.width - player.radius);
  player.y = clamp(player.y + velocityY, player.radius, state.world.height - player.radius);

  if (Math.abs(velocityX) > 0.01) {
    player.facing = velocityX > 0 ? "right" : "left";
  }
}

function updateStationProcessing(state, dtMs) {
  for (const station of state.stations) {
    if (station.processing) {
      station.processing.progressMs += dtMs;
      if (station.processing.progressMs >= station.processing.durationMs) {
        if (station.processing.mode === "slicing") {
          station.readyItemId = station.processing.outputItemId;
          station.slotItemId = null;
          station.processing = null;
          if (state.player.lockedStationId === station.id) {
            clearSlicingLock(state.player);
          }
        } else if (station.processing.mode === "cooking") {
          station.readyItemId = station.processing.outputItemId;
          station.readyRemainingMs = GAME_TIMINGS.overcookGraceMs;
          station.slotItemId = null;
          station.processing = null;
        }
      }
      continue;
    }

    if (station.type === "cook" && station.readyItemId && !isBurntItem(station.readyItemId)) {
      station.readyRemainingMs = Math.max(0, station.readyRemainingMs - dtMs);
      if (station.readyRemainingMs <= 0) {
        station.readyItemId = "burnt_food";
      }
    }
  }
}

function handleInteraction(state) {
  if (state.player.actionState === "slicing") {
    cancelSlicing(state);
    return;
  }

  const station = findNearestStation(state.player, state.stations);
  if (!station) {
    return;
  }

  if (station.type === "ingredient" || station.type === "plate") {
    if (!state.player.holdingItemId) {
      state.player.holdingItemId = station.ingredientItemId;
    }
    return;
  }

  if (station.type === "trash") {
    state.player.holdingItemId = null;
    return;
  }

  if (station.type === "prep") {
    handlePrepStation(state, station);
    return;
  }

  if (station.type === "cook") {
    handleCookStation(state, station);
    return;
  }

  if (station.type === "customer_counter") {
    handleServeToCounter(state, station.counterId);
  }
}

function handlePrepStation(state, station) {
  const player = state.player;

  if (player.holdingItemId === "plate" && station.readyItemId && !isBurntItem(station.readyItemId)) {
    const platedItem = getPlatedItem(station.readyItemId);
    if (platedItem) {
      player.holdingItemId = platedItem;
      clearStationReady(station);
    }
    return;
  }

  if (!player.holdingItemId && station.readyItemId && !station.processing) {
    player.holdingItemId = station.readyItemId;
    clearStationReady(station);
    return;
  }

  if (station.processing) {
    return;
  }

  if (station.slotItemId && !player.holdingItemId) {
    const transform = getTransform("prep", station.slotItemId);
    if (!transform) {
      player.holdingItemId = station.slotItemId;
      station.slotItemId = null;
      return;
    }

    station.processing = {
      mode: "slicing",
      inputItemId: station.slotItemId,
      outputItemId: transform.outputItemId,
      durationMs: transform.durationMs,
      progressMs: 0,
    };
    player.actionState = "slicing";
    player.lockedStationId = station.id;
    return;
  }

  if (station.slotItemId || !player.holdingItemId) {
    return;
  }

  const transform = getTransform("prep", player.holdingItemId);
  if (!transform) {
    return;
  }

  station.slotItemId = player.holdingItemId;
  station.processing = {
    mode: "slicing",
    inputItemId: player.holdingItemId,
    outputItemId: transform.outputItemId,
    durationMs: transform.durationMs,
    progressMs: 0,
  };
  player.holdingItemId = null;
  player.actionState = "slicing";
  player.lockedStationId = station.id;
}

function handleCookStation(state, station) {
  const player = state.player;

  if (player.holdingItemId === "plate" && station.readyItemId && !isBurntItem(station.readyItemId)) {
    const platedItem = getPlatedItem(station.readyItemId);
    if (platedItem) {
      player.holdingItemId = platedItem;
      clearStationReady(station);
    }
    return;
  }

  if (!player.holdingItemId && station.readyItemId && !station.processing) {
    player.holdingItemId = station.readyItemId;
    clearStationReady(station);
    return;
  }

  if (station.slotItemId || station.processing || station.readyItemId || !player.holdingItemId) {
    return;
  }

  const transform = getTransform("cook", player.holdingItemId);
  if (!transform) {
    return;
  }

  station.slotItemId = player.holdingItemId;
  station.processing = {
    mode: "cooking",
    inputItemId: player.holdingItemId,
    outputItemId: transform.outputItemId,
    durationMs: transform.durationMs,
    progressMs: 0,
  };
  player.holdingItemId = null;
}

function handleServeToCounter(state, counterId) {
  const heldItem = state.player.holdingItemId;
  if (!heldItem) {
    return;
  }

  const dish = getDishForServedItem(heldItem);
  if (!dish) {
    return;
  }

  const customer = state.customers.find(
    (entry) =>
      entry.counterId === counterId &&
      entry.state === "waiting" &&
      entry.dishId === dish.id
  );
  if (!customer) {
    return;
  }

  const dishMeta = getDishById(customer.dishId);
  state.score += dishMeta?.reward || SCORE_RULES.onServe;
  state.player.holdingItemId = null;
  customer.state = "leaving_happy";
  customer.targetX = state.world.width + 120;
}

function cancelSlicing(state) {
  const player = state.player;
  if (player.actionState !== "slicing") {
    return;
  }

  const station = state.stations.find((entry) => entry.id === player.lockedStationId);
  if (!station || !station.processing || station.processing.mode !== "slicing") {
    clearSlicingLock(player);
    return;
  }

  const inputItemId = station.processing.inputItemId;
  station.processing = null;
  station.readyItemId = null;
  station.slotItemId = inputItemId;
  clearSlicingLock(player);
}

function updateCustomers(state, dtMs) {
  const survivors = [];
  for (const customer of state.customers) {
    if (customer.state === "entering") {
      const entered = moveCustomer(customer, dtMs);
      if (entered) {
        customer.state = "waiting";
        customer.patienceRemainingMs = GAME_TIMINGS.customerPatienceMs;
      }
      survivors.push(customer);
      continue;
    }

    if (customer.state === "waiting") {
      customer.patienceRemainingMs = Math.max(0, customer.patienceRemainingMs - dtMs);
      if (customer.patienceRemainingMs <= 0) {
        customer.state = "leaving_angry";
        customer.targetX = state.world.width + 120;
        state.missed += 1;
        state.score = Math.max(0, state.score - SCORE_RULES.onExpirePenalty);
      }
      survivors.push(customer);
      continue;
    }

    const exited = moveCustomer(customer, dtMs);
    if (!exited) {
      survivors.push(customer);
    }
  }
  state.customers = survivors;
}

function spawnInitialCustomers(state) {
  while (spawnCustomerIfPossible(state)) {
    // Fill both counters at shift start.
  }
}

function spawnCustomersOnSchedule(state) {
  const now = state.time.elapsedMs;
  while (now >= state.customerControl.nextSpawnAtMs) {
    spawnCustomerIfPossible(state);
    state.customerControl.nextSpawnAtMs += GAME_TIMINGS.customerSpawnMs;
  }
}

function spawnCustomerIfPossible(state) {
  const counterId = getFreeCounterId(state);
  if (counterId == null) {
    return false;
  }

  const station = findCounterStation(state, counterId);
  if (!station) {
    return false;
  }

  const dish = pickOne(state.rng, DISHES);
  const customerId = state.customerControl.nextId++;

  state.customers.push({
    id: `C${customerId}`,
    counterId,
    dishId: dish.id,
    state: "entering",
    x: state.world.width + 120,
    y: station.y + station.h * 0.68,
    targetX: station.x - 34,
    patienceRemainingMs: GAME_TIMINGS.customerPatienceMs,
  });

  return true;
}

function getFreeCounterId(state) {
  for (let counterId = 1; counterId <= state.customerControl.maxActiveCounters; counterId += 1) {
    const occupied = state.customers.some(
      (customer) =>
        customer.counterId === counterId &&
        (customer.state === "entering" || customer.state === "waiting")
    );
    if (!occupied) {
      return counterId;
    }
  }
  return null;
}

function findCounterStation(state, counterId) {
  return (
    state.stations.find(
      (station) => station.type === "customer_counter" && station.counterId === counterId
    ) || null
  );
}

function moveCustomer(customer, dtMs) {
  const step = CUSTOMER_SPEED * (dtMs / 1000);
  if (Math.abs(customer.targetX - customer.x) <= step) {
    customer.x = customer.targetX;
    return true;
  }

  customer.x += customer.targetX > customer.x ? step : -step;
  return false;
}

function clearStationReady(station) {
  station.readyItemId = null;
  station.readyRemainingMs = 0;
}

function clearSlicingLock(player) {
  player.actionState = "idle";
  player.lockedStationId = null;
}

function findNearestStation(player, stations) {
  let nearest = null;
  let bestDistance = Infinity;

  for (const station of stations) {
    const centerX = station.x + station.w / 2;
    const centerY = station.y + station.h / 2;
    const distance = Math.hypot(player.x - centerX, player.y - centerY);
    if (distance < bestDistance && distance <= INTERACT_DISTANCE) {
      nearest = station;
      bestDistance = distance;
    }
  }

  return nearest;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
