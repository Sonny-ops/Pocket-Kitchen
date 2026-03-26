import { createInputController } from "./input.js";
import { createRenderer } from "./render.js";
import { createUi } from "./ui.js";
import { createInitialState } from "./core/state.js";
import { returnToMenu, startShift, stepGame } from "./core/step.js";

const FIXED_DT_MS = 1000 / 60;

const canvas = document.querySelector("#gameCanvas");
const renderer = createRenderer(canvas);
const input = createInputController();
const state = createInitialState();

const ui = createUi(() => {
  if (state.phase === "menu") {
    startShift(state);
    return;
  }

  if (state.phase === "results") {
    returnToMenu(state);
    startShift(state);
  }
});

window.addEventListener("resize", () => {
  renderer.resize();
});

renderer.resize();
ui.render(state);
renderer.render(state);

let previousFrameAt = performance.now();
let accumulator = 0;

function frame(nowMs) {
  const deltaMs = Math.min(100, nowMs - previousFrameAt);
  previousFrameAt = nowMs;
  accumulator += deltaMs;

  const direction = input.getDirectionalState();
  let interactPressed = input.consumeInteractPress();

  while (accumulator >= FIXED_DT_MS) {
    stepGame(
      state,
      {
        ...direction,
        interactPressed,
      },
      FIXED_DT_MS
    );

    interactPressed = false;
    accumulator -= FIXED_DT_MS;
  }

  ui.render(state);
  renderer.render(state);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
