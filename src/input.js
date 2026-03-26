export function createInputController() {
  const directional = { up: false, down: false, left: false, right: false };
  let interactQueued = false;

  const directionButtons = {
    up: document.querySelector("#btnUp"),
    down: document.querySelector("#btnDown"),
    left: document.querySelector("#btnLeft"),
    right: document.querySelector("#btnRight"),
  };
  const interactButton = document.querySelector("#btnInteract");

  for (const [direction, button] of Object.entries(directionButtons)) {
    bindHoldButton(button, () => {
      directional[direction] = true;
    }, () => {
      directional[direction] = false;
    });
  }

  interactButton.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    interactQueued = true;
    interactButton.classList.add("active");
    interactButton.setPointerCapture(event.pointerId);
  });

  for (const eventName of ["pointerup", "pointercancel", "lostpointercapture"]) {
    interactButton.addEventListener(eventName, () => {
      interactButton.classList.remove("active");
    });
  }

  window.addEventListener("keydown", (event) => {
    if (event.repeat) {
      return;
    }

    if (event.key === "ArrowUp" || event.key === "w" || event.key === "W") {
      directional.up = true;
      return;
    }
    if (event.key === "ArrowDown" || event.key === "s" || event.key === "S") {
      directional.down = true;
      return;
    }
    if (event.key === "ArrowLeft" || event.key === "a" || event.key === "A") {
      directional.left = true;
      return;
    }
    if (event.key === "ArrowRight" || event.key === "d" || event.key === "D") {
      directional.right = true;
      return;
    }
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      interactQueued = true;
    }
  });

  window.addEventListener("keyup", (event) => {
    if (event.key === "ArrowUp" || event.key === "w" || event.key === "W") {
      directional.up = false;
      return;
    }
    if (event.key === "ArrowDown" || event.key === "s" || event.key === "S") {
      directional.down = false;
      return;
    }
    if (event.key === "ArrowLeft" || event.key === "a" || event.key === "A") {
      directional.left = false;
      return;
    }
    if (event.key === "ArrowRight" || event.key === "d" || event.key === "D") {
      directional.right = false;
    }
  });

  return {
    getDirectionalState() {
      return { ...directional };
    },
    consumeInteractPress() {
      const value = interactQueued;
      interactQueued = false;
      return value;
    },
  };
}

function bindHoldButton(button, onPress, onRelease) {
  const pointerIds = new Set();

  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    pointerIds.add(event.pointerId);
    button.classList.add("active");
    onPress();
    button.setPointerCapture(event.pointerId);
  });

  for (const eventName of ["pointerup", "pointercancel", "lostpointercapture"]) {
    button.addEventListener(eventName, (event) => {
      pointerIds.delete(event.pointerId);
      if (pointerIds.size === 0) {
        button.classList.remove("active");
        onRelease();
      }
    });
  }
}
