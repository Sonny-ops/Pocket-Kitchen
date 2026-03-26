import { GAME_TIMINGS } from "./core/constants.js";
import { getDishById, ITEMS } from "./core/recipes.js";

export function createUi(onPhaseButtonPress) {
  const timerValue = document.querySelector("#timerValue");
  const scoreValue = document.querySelector("#scoreValue");
  const missedValue = document.querySelector("#missedValue");
  const holdingValue = document.querySelector("#holdingValue");
  const phaseBadge = document.querySelector("#phaseBadge");
  const ticketsList = document.querySelector("#ticketsList");
  const phaseOverlay = document.querySelector("#phaseOverlay");
  const phaseTitle = document.querySelector("#phaseTitle");
  const phaseSubtitle = document.querySelector("#phaseSubtitle");
  const phaseButton = document.querySelector("#phaseButton");
  const interactButton = document.querySelector("#btnInteract");

  phaseButton.addEventListener("click", onPhaseButtonPress);

  function render(state) {
    timerValue.textContent = formatRoundTime(state);
    scoreValue.textContent = String(state.score);
    missedValue.textContent = String(state.missed);
    holdingValue.textContent = state.player.holdingItemId
      ? ITEMS[state.player.holdingItemId].label
      : "Empty";

    phaseBadge.textContent = getPhaseBadge(state.phase);
    renderCustomers(state);
    renderInteractButton(state);
    renderOverlay(state);
  }

  function renderCustomers(state) {
    ticketsList.replaceChildren();
    for (const counterId of [1, 2]) {
      const card = document.createElement("article");
      card.className = "ticket";

      const customer = findDisplayedCustomer(state, counterId);
      const counterLabel = document.createElement("div");
      counterLabel.className = "ticket-time";
      counterLabel.textContent = counterId === 1 ? "Counter A" : "Counter B";

      const title = document.createElement("div");
      title.className = "ticket-name";

      const time = document.createElement("div");
      time.className = "ticket-time";

      const track = document.createElement("div");
      track.className = "ticket-track";

      const fill = document.createElement("div");
      fill.className = "ticket-fill";

      if (!customer) {
        title.textContent = "Open counter";
        time.textContent = "Waiting for customer";
        fill.style.transform = "scaleX(0)";
      } else if (customer.state === "waiting") {
        const dish = getDishById(customer.dishId);
        const ratio = Math.max(
          0,
          Math.min(1, customer.patienceRemainingMs / GAME_TIMINGS.customerPatienceMs)
        );
        title.textContent = dish ? dish.label : customer.dishId;
        time.textContent = `${Math.ceil(customer.patienceRemainingMs / 1000)}s patience`;
        fill.style.transform = `scaleX(${ratio})`;
      } else if (customer.state === "entering") {
        title.textContent = "Customer incoming";
        time.textContent = "Taking seat";
        fill.style.transform = "scaleX(0.3)";
      } else if (customer.state === "leaving_angry") {
        title.textContent = "Walked out angry";
        time.textContent = "Missed order";
        fill.style.transform = "scaleX(0)";
      } else {
        title.textContent = "Served";
        time.textContent = "Leaving happy";
        fill.style.transform = "scaleX(1)";
      }

      track.append(fill);
      card.append(counterLabel, title, time, track);
      ticketsList.append(card);
    }
  }

  function renderInteractButton(state) {
    if (state.phase === "playing" && state.player.actionState === "slicing") {
      interactButton.textContent = "Cancel Slice";
      interactButton.classList.add("cancel-mode");
      return;
    }

    interactButton.textContent = "Interact";
    interactButton.classList.remove("cancel-mode");
  }

  function renderOverlay(state) {
    if (state.phase === "playing") {
      phaseOverlay.classList.add("hidden");
      return;
    }

    phaseOverlay.classList.remove("hidden");

    if (state.phase === "menu") {
      phaseTitle.textContent = "Pocket Kitchen";
      phaseSubtitle.textContent = "Plate dishes and serve two live counters.";
      phaseButton.textContent = "Start Shift";
      phaseButton.classList.remove("hidden");
      return;
    }

    if (state.phase === "countdown") {
      phaseTitle.textContent = String(Math.max(1, Math.ceil(state.time.countdownRemainingMs / 1000)));
      phaseSubtitle.textContent = "Get ready";
      phaseButton.classList.add("hidden");
      return;
    }

    phaseTitle.textContent = "Shift Complete";
    phaseSubtitle.textContent = `Score ${state.score} | Missed ${state.missed}`;
    phaseButton.textContent = "Cook Again";
    phaseButton.classList.remove("hidden");
  }

  return { render };
}

function findDisplayedCustomer(state, counterId) {
  const byPriority = ["waiting", "entering", "leaving_angry", "leaving_happy"];
  for (const status of byPriority) {
    const customer = state.customers.find(
      (entry) => entry.counterId === counterId && entry.state === status
    );
    if (customer) {
      return customer;
    }
  }
  return null;
}

function getPhaseBadge(phase) {
  if (phase === "menu") {
    return "Menu";
  }
  if (phase === "countdown") {
    return "Countdown";
  }
  if (phase === "playing") {
    return "Live";
  }
  return "Results";
}

function formatRoundTime(state) {
  if (state.phase === "menu") {
    return "02:00";
  }

  if (state.phase === "countdown") {
    return "00:03";
  }

  const totalSeconds = Math.ceil(state.time.roundRemainingMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}
