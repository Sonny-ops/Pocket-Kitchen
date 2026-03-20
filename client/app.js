const roomInput = document.getElementById("roomInput");
const createBtn = document.getElementById("createBtn");
const joinBtn = document.getElementById("joinBtn");
const statusText = document.getElementById("statusText");
const roomCodeEl = document.getElementById("roomCode");
const scoreEl = document.getElementById("score");
const missedEl = document.getElementById("missed");
const heldItemEl = document.getElementById("heldItem");
const ordersList = document.getElementById("ordersList");
const actionBtn = document.getElementById("actionBtn");
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const RECIPES = {
  tomato_salad: "Tomato Salad",
  tomato_soup: "Tomato Soup"
};

const ITEM_NAMES = {
  raw_tomato: "Raw Tomato",
  chopped_tomato: "Chopped Tomato",
  tomato_soup: "Tomato Soup"
};

const ITEM_COLORS = {
  raw_tomato: "#f97316",
  chopped_tomato: "#fb923c",
  tomato_soup: "#facc15"
};

const STATION_COLORS = {
  tomatoCrate: "#ef4444",
  choppingBoard: "#b08968",
  stove: "#64748b",
  servingCounter: "#22c55e"
};

let ws;
let playerId = null;
let roomState = null;
let currentStatus = "Connecting...";
let isStatusError = false;

const inputState = { up: false, down: false, left: false, right: false };
let lastSentInput = { ...inputState };

function socketUrl() {
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.host}/ws`;
}

function setStatus(text, isError = false) {
  currentStatus = text;
  isStatusError = isError;
  statusText.textContent = text;
  statusText.classList.toggle("error", isError);
}

function send(payload) {
  if (!ws || ws.readyState !== WebSocket.OPEN) {
    return;
  }
  ws.send(JSON.stringify(payload));
}

function connect() {
  ws = new WebSocket(socketUrl());

  ws.addEventListener("open", () => {
    setStatus("Connected. Create or join a room.");
  });

  ws.addEventListener("close", () => {
    setStatus("Disconnected from server.", true);
  });

  ws.addEventListener("message", (event) => {
    let message;
    try {
      message = JSON.parse(event.data);
    } catch {
      return;
    }

    if (!message || typeof message.type !== "string") {
      return;
    }

    if (message.type === "error") {
      setStatus(message.message || "Server error.", true);
      return;
    }

    if (message.type === "room_joined") {
      playerId = message.playerId;
      roomCodeEl.textContent = message.roomCode;
      roomInput.value = message.roomCode;
      const baseText = message.created
        ? `Room ${message.roomCode} created. Share the code.`
        : `Joined room ${message.roomCode}.`;
      setStatus(baseText);
      return;
    }

    if (message.type === "state") {
      roomState = message.room;
      updateHudFromState();
    }
  });
}

function updateHudFromState() {
  if (!roomState) {
    return;
  }

  roomCodeEl.textContent = roomState.code;
  scoreEl.textContent = roomState.score;
  missedEl.textContent = roomState.missedOrders;

  const me = roomState.players.find((player) => player.id === playerId);
  heldItemEl.textContent = me && me.heldItem ? ITEM_NAMES[me.heldItem] : "None";

  ordersList.innerHTML = "";
  if (!roomState.orders.length) {
    const item = document.createElement("li");
    item.textContent = "No active orders";
    ordersList.appendChild(item);
  } else {
    for (const order of roomState.orders) {
      const item = document.createElement("li");
      const seconds = Math.ceil(order.remainingMs / 1000);
      item.textContent = `${RECIPES[order.recipe] || order.recipe} - ${seconds}s`;
      if (seconds <= 7) {
        item.classList.add("urgent");
      }
      ordersList.appendChild(item);
    }
  }

  if (!isStatusError) {
    if (roomState.waitingForPartner) {
      setStatus("Waiting for second player to join...");
    } else {
      setStatus(`Kitchen live. Room ${roomState.code}`);
    }
  }
}

function sameInput(a, b) {
  return a.up === b.up && a.down === b.down && a.left === b.left && a.right === b.right;
}

function setDirection(dir, isPressed) {
  inputState[dir] = isPressed;
}

function setupControls() {
  createBtn.addEventListener("click", () => {
    send({ type: "create_room" });
  });

  joinBtn.addEventListener("click", () => {
    const code = roomInput.value.trim().toUpperCase();
    roomInput.value = code;
    send({ type: "join_room", roomCode: code });
  });

  roomInput.addEventListener("input", () => {
    roomInput.value = roomInput.value.toUpperCase().slice(0, 4);
  });

  const buttons = document.querySelectorAll("[data-dir]");
  for (const button of buttons) {
    const dir = button.dataset.dir;

    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      setDirection(dir, true);
      button.setPointerCapture(event.pointerId);
    });

    const release = (event) => {
      event.preventDefault();
      setDirection(dir, false);
    };

    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", release);
  }

  actionBtn.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    send({ type: "action" });
  });

  const keyToDir = {
    ArrowUp: "up",
    ArrowDown: "down",
    ArrowLeft: "left",
    ArrowRight: "right",
    w: "up",
    a: "left",
    s: "down",
    d: "right",
    W: "up",
    A: "left",
    S: "down",
    D: "right"
  };

  window.addEventListener("keydown", (event) => {
    const dir = keyToDir[event.key];
    if (dir) {
      event.preventDefault();
      setDirection(dir, true);
    }

    if ((event.key === " " || event.key === "Enter") && !event.repeat) {
      event.preventDefault();
      send({ type: "action" });
    }
  });

  window.addEventListener("keyup", (event) => {
    const dir = keyToDir[event.key];
    if (dir) {
      event.preventDefault();
      setDirection(dir, false);
    }
  });

  window.addEventListener("blur", () => {
    inputState.up = false;
    inputState.down = false;
    inputState.left = false;
    inputState.right = false;
  });

  setInterval(() => {
    if (sameInput(inputState, lastSentInput)) {
      return;
    }

    send({ type: "input", input: inputState });
    lastSentInput = { ...inputState };
  }, 50);
}

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.max(1, window.devicePixelRatio || 1);
  canvas.width = Math.floor(rect.width * dpr);
  canvas.height = Math.floor(rect.height * dpr);
}

function drawWorld(room) {
  const world = room.world;
  const drawWidth = canvas.width;
  const drawHeight = canvas.height;
  const scale = Math.min(drawWidth / world.width, drawHeight / world.height);
  const offsetX = (drawWidth - world.width * scale) / 2;
  const offsetY = (drawHeight - world.height * scale) / 2;

  const toPixels = (x, y) => ({
    x: offsetX + x * scale,
    y: offsetY + y * scale
  });

  ctx.fillStyle = "#efe4cf";
  ctx.fillRect(offsetX, offsetY, world.width * scale, world.height * scale);

  ctx.strokeStyle = "#e2d3b5";
  ctx.lineWidth = 1;
  for (let x = 1; x < world.width; x += 1) {
    const p = toPixels(x, 0);
    ctx.beginPath();
    ctx.moveTo(p.x, offsetY);
    ctx.lineTo(p.x, offsetY + world.height * scale);
    ctx.stroke();
  }

  for (let y = 1; y < world.height; y += 1) {
    const p = toPixels(0, y);
    ctx.beginPath();
    ctx.moveTo(offsetX, p.y);
    ctx.lineTo(offsetX + world.width * scale, p.y);
    ctx.stroke();
  }

  const stationLabel = {
    tomatoCrate: "Crate",
    choppingBoard: "Board",
    stove: "Stove",
    servingCounter: "Serve"
  };

  for (const [stationKey, station] of Object.entries(room.stations)) {
    const center = toPixels(station.x, station.y);
    const size = 0.95 * scale;

    ctx.fillStyle = STATION_COLORS[stationKey] || "#94a3b8";
    ctx.fillRect(center.x - size / 2, center.y - size / 2, size, size);

    ctx.fillStyle = "#ffffff";
    ctx.font = `${Math.max(10, 0.16 * scale)}px Trebuchet MS`;
    ctx.textAlign = "center";
    ctx.fillText(stationLabel[stationKey] || "", center.x, center.y + 3);

    if (stationKey === "stove" && station.item) {
      const itemColor = ITEM_COLORS[station.item] || "#fde047";
      ctx.fillStyle = itemColor;
      ctx.fillRect(center.x - size / 2, center.y - size / 2 - 7, size, 4);

      if (station.cookRemainingMs > 0) {
        const progress = 1 - station.cookRemainingMs / 6000;
        ctx.fillStyle = "#111827";
        ctx.fillRect(center.x - size / 2, center.y + size / 2 + 2, size, 4);
        ctx.fillStyle = "#4ade80";
        ctx.fillRect(center.x - size / 2, center.y + size / 2 + 2, size * Math.max(0, progress), 4);
      }
    }
  }

  for (const player of room.players) {
    const position = toPixels(player.x, player.y);
    const radius = 0.35 * scale;

    ctx.fillStyle = player.color;
    ctx.beginPath();
    ctx.arc(position.x, position.y, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = player.id === playerId ? "#ffffff" : "#3f3f46";
    ctx.lineWidth = player.id === playerId ? 3 : 2;
    ctx.stroke();

    ctx.fillStyle = "#111827";
    ctx.font = `${Math.max(11, 0.2 * scale)}px Trebuchet MS`;
    ctx.fillText(`P${player.slot + 1}`, position.x, position.y + radius + 13);

    if (player.heldItem) {
      ctx.fillStyle = ITEM_COLORS[player.heldItem] || "#facc15";
      ctx.fillRect(position.x - 8, position.y - radius - 14, 16, 10);
      ctx.strokeStyle = "#111827";
      ctx.lineWidth = 1;
      ctx.strokeRect(position.x - 8, position.y - radius - 14, 16, 10);
    }
  }

  ctx.strokeStyle = "#7c6f56";
  ctx.lineWidth = 3;
  ctx.strokeRect(offsetX, offsetY, world.width * scale, world.height * scale);
}

function drawLoop() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (!roomState) {
    ctx.fillStyle = "#6b7280";
    ctx.font = "18px Trebuchet MS";
    ctx.textAlign = "center";
    ctx.fillText("Create or join a room to start", canvas.width / 2, canvas.height / 2);
    requestAnimationFrame(drawLoop);
    return;
  }

  drawWorld(roomState);
  requestAnimationFrame(drawLoop);
}

window.addEventListener("resize", resizeCanvas);

connect();
setupControls();
resizeCanvas();
requestAnimationFrame(drawLoop);
