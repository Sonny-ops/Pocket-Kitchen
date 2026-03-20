const http = require("http");
const fs = require("fs");
const path = require("path");
const { randomUUID } = require("crypto");
const WebSocket = require("ws");

const { WebSocketServer } = WebSocket;

const HOST = process.env.HOST || "0.0.0.0";
const PORT = Number(process.env.PORT || 3000);
const TICK_RATE = 20;
const TICK_MS = Math.floor(1000 / TICK_RATE);
const PLAYER_SPEED = 4.2;
const INTERACT_DISTANCE = 1.2;
const WORLD_WIDTH = 16;
const WORLD_HEIGHT = 10;

const ORDER_LIFETIME_MS = 30000;
const ORDER_MIN_INTERVAL_MS = 7000;
const ORDER_MAX_INTERVAL_MS = 12000;
const MAX_ORDERS = 4;
const SCORE_PER_ORDER = 100;
const COOK_TIME_MS = 6000;

const PLAYER_COLORS = ["#ff7a59", "#38bdf8"];
const PLAYER_SPAWNS = [
  { x: 4, y: 7.5 },
  { x: 12, y: 7.5 }
];

const STATIONS = {
  tomatoCrate: { x: 2, y: 2, type: "tomato_crate" },
  choppingBoard: { x: 6, y: 2, type: "chopping_board" },
  stove: { x: 10, y: 2, type: "stove" },
  servingCounter: { x: 14, y: 2, type: "serving_counter" }
};

const ITEM_TO_RECIPE = {
  chopped_tomato: "tomato_salad",
  tomato_soup: "tomato_soup"
};

const RECIPES = ["tomato_salad", "tomato_soup"];
const ROOM_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const CLIENT_DIR = path.join(__dirname, "..", "client");
const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml"
};

const rooms = new Map();

function makeInputState() {
  return { up: false, down: false, left: false, right: false };
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function randomRange(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function createRoomCode() {
  while (true) {
    let code = "";
    for (let i = 0; i < 4; i += 1) {
      code += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
    }
    if (!rooms.has(code)) {
      return code;
    }
  }
}

function createRoom() {
  const code = createRoomCode();
  const room = {
    code,
    players: new Map(),
    score: 0,
    missedOrders: 0,
    orders: [],
    nextOrderInMs: 5000,
    stove: {
      item: null,
      cookRemainingMs: 0
    }
  };

  rooms.set(code, room);
  return room;
}

function findOpenSlot(room) {
  const taken = new Set();
  for (const player of room.players.values()) {
    taken.add(player.slot);
  }

  if (!taken.has(0)) {
    return 0;
  }

  if (!taken.has(1)) {
    return 1;
  }

  return null;
}

function addPlayerToRoom(room, ws) {
  const slot = findOpenSlot(room);
  if (slot === null) {
    return null;
  }

  const spawn = PLAYER_SPAWNS[slot];
  const player = {
    id: randomUUID().slice(0, 8),
    roomCode: room.code,
    ws,
    slot,
    color: PLAYER_COLORS[slot],
    x: spawn.x,
    y: spawn.y,
    heldItem: null,
    input: makeInputState()
  };

  room.players.set(player.id, player);
  ws.playerId = player.id;
  ws.roomCode = room.code;

  return player;
}

function removePlayer(ws) {
  if (!ws.roomCode || !ws.playerId) {
    return;
  }

  const room = rooms.get(ws.roomCode);
  if (!room) {
    return;
  }

  room.players.delete(ws.playerId);

  if (room.players.size === 0) {
    rooms.delete(room.code);
    return;
  }

  broadcastState(room);
}

function send(ws, payload) {
  if (ws.readyState !== WebSocket.OPEN) {
    return;
  }

  ws.send(JSON.stringify(payload));
}

function broadcastState(room) {
  const payload = {
    type: "state",
    room: serializeRoom(room)
  };

  for (const player of room.players.values()) {
    send(player.ws, payload);
  }
}

function serializeRoom(room) {
  return {
    code: room.code,
    world: {
      width: WORLD_WIDTH,
      height: WORLD_HEIGHT
    },
    waitingForPartner: room.players.size < 2,
    score: room.score,
    missedOrders: room.missedOrders,
    orders: room.orders.map((order) => ({
      id: order.id,
      recipe: order.recipe,
      remainingMs: Math.max(0, Math.round(order.remainingMs))
    })),
    players: Array.from(room.players.values()).map((player) => ({
      id: player.id,
      slot: player.slot,
      color: player.color,
      x: Number(player.x.toFixed(3)),
      y: Number(player.y.toFixed(3)),
      heldItem: player.heldItem
    })),
    stations: {
      tomatoCrate: STATIONS.tomatoCrate,
      choppingBoard: STATIONS.choppingBoard,
      servingCounter: STATIONS.servingCounter,
      stove: {
        x: STATIONS.stove.x,
        y: STATIONS.stove.y,
        type: STATIONS.stove.type,
        item: room.stove.item,
        cookRemainingMs: Math.max(0, Math.round(room.stove.cookRemainingMs))
      }
    }
  };
}

function updatePlayer(player, dtMs) {
  const dt = dtMs / 1000;
  const horizontal = (player.input.right ? 1 : 0) - (player.input.left ? 1 : 0);
  const vertical = (player.input.down ? 1 : 0) - (player.input.up ? 1 : 0);

  if (horizontal === 0 && vertical === 0) {
    return;
  }

  const length = Math.hypot(horizontal, vertical);
  const velocityX = (horizontal / length) * PLAYER_SPEED;
  const velocityY = (vertical / length) * PLAYER_SPEED;

  player.x = clamp(player.x + velocityX * dt, 0.6, WORLD_WIDTH - 0.6);
  player.y = clamp(player.y + velocityY * dt, 0.6, WORLD_HEIGHT - 0.6);
}

function addOrder(room) {
  const recipe = RECIPES[Math.floor(Math.random() * RECIPES.length)];
  room.orders.push({
    id: randomUUID().slice(0, 8),
    recipe,
    remainingMs: ORDER_LIFETIME_MS
  });
}

function updateOrders(room, dtMs) {
  if (room.players.size < 2) {
    return;
  }

  room.nextOrderInMs -= dtMs;
  if (room.nextOrderInMs <= 0) {
    if (room.orders.length < MAX_ORDERS) {
      addOrder(room);
    }
    room.nextOrderInMs = randomRange(ORDER_MIN_INTERVAL_MS, ORDER_MAX_INTERVAL_MS);
  }

  const activeOrders = [];
  for (const order of room.orders) {
    order.remainingMs -= dtMs;
    if (order.remainingMs <= 0) {
      room.missedOrders += 1;
      continue;
    }
    activeOrders.push(order);
  }

  room.orders = activeOrders;
}

function updateStove(room, dtMs) {
  if (!room.stove.item || room.stove.cookRemainingMs <= 0) {
    return;
  }

  room.stove.cookRemainingMs -= dtMs;
  if (room.stove.cookRemainingMs <= 0) {
    room.stove.cookRemainingMs = 0;
    room.stove.item = "tomato_soup";
  }
}

function getNearestStation(player) {
  let nearestKey = null;
  let nearestDistance = Infinity;

  for (const [key, station] of Object.entries(STATIONS)) {
    const distance = Math.hypot(player.x - station.x, player.y - station.y);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearestKey = key;
    }
  }

  if (nearestDistance > INTERACT_DISTANCE) {
    return null;
  }

  return nearestKey;
}

function handleAction(ws) {
  const room = rooms.get(ws.roomCode);
  if (!room) {
    return;
  }

  const player = room.players.get(ws.playerId);
  if (!player) {
    return;
  }

  const stationKey = getNearestStation(player);
  if (!stationKey) {
    return;
  }

  if (stationKey === "tomatoCrate") {
    if (!player.heldItem) {
      player.heldItem = "raw_tomato";
    }
  }

  if (stationKey === "choppingBoard") {
    if (player.heldItem === "raw_tomato") {
      player.heldItem = "chopped_tomato";
    }
  }

  if (stationKey === "stove") {
    if (player.heldItem === "chopped_tomato" && !room.stove.item) {
      player.heldItem = null;
      room.stove.item = "chopped_tomato";
      room.stove.cookRemainingMs = COOK_TIME_MS;
    } else if (!player.heldItem && room.stove.item === "tomato_soup" && room.stove.cookRemainingMs <= 0) {
      player.heldItem = "tomato_soup";
      room.stove.item = null;
      room.stove.cookRemainingMs = 0;
    }
  }

  if (stationKey === "servingCounter") {
    const recipe = ITEM_TO_RECIPE[player.heldItem];
    if (recipe) {
      const orderIndex = room.orders.findIndex((order) => order.recipe === recipe);
      if (orderIndex >= 0) {
        room.orders.splice(orderIndex, 1);
        room.score += SCORE_PER_ORDER;
        player.heldItem = null;
      }
    }
  }

  broadcastState(room);
}

function updateRoom(room, dtMs) {
  for (const player of room.players.values()) {
    updatePlayer(player, dtMs);
  }

  updateStove(room, dtMs);
  updateOrders(room, dtMs);
}

function handleCreateRoom(ws) {
  if (ws.roomCode) {
    send(ws, { type: "error", message: "You are already in a room." });
    return;
  }

  const room = createRoom();
  const player = addPlayerToRoom(room, ws);

  send(ws, {
    type: "room_joined",
    roomCode: room.code,
    playerId: player.id,
    created: true
  });

  broadcastState(room);
}

function handleJoinRoom(ws, roomCodeRaw) {
  if (ws.roomCode) {
    send(ws, { type: "error", message: "You are already in a room." });
    return;
  }

  const roomCode = String(roomCodeRaw || "").trim().toUpperCase();
  if (!/^[A-Z0-9]{4}$/.test(roomCode)) {
    send(ws, { type: "error", message: "Room code must be 4 characters." });
    return;
  }

  const room = rooms.get(roomCode);
  if (!room) {
    send(ws, { type: "error", message: "Room not found." });
    return;
  }

  if (room.players.size >= 2) {
    send(ws, { type: "error", message: "Room is full." });
    return;
  }

  const player = addPlayerToRoom(room, ws);
  if (!player) {
    send(ws, { type: "error", message: "Room is full." });
    return;
  }

  send(ws, {
    type: "room_joined",
    roomCode: room.code,
    playerId: player.id,
    created: false
  });

  broadcastState(room);
}

function handleInput(ws, inputPayload) {
  const room = rooms.get(ws.roomCode);
  if (!room) {
    return;
  }

  const player = room.players.get(ws.playerId);
  if (!player || typeof inputPayload !== "object" || !inputPayload) {
    return;
  }

  player.input = {
    up: Boolean(inputPayload.up),
    down: Boolean(inputPayload.down),
    left: Boolean(inputPayload.left),
    right: Boolean(inputPayload.right)
  };
}

function serveStatic(req, res) {
  let requestPath = "/";
  try {
    requestPath = new URL(req.url, "http://localhost").pathname;
  } catch {
    requestPath = "/";
  }

  if (requestPath === "/") {
    requestPath = "/index.html";
  }

  const normalizedPath = path.normalize(path.join(CLIENT_DIR, requestPath));
  if (!normalizedPath.startsWith(CLIENT_DIR)) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Forbidden");
    return;
  }

  fs.readFile(normalizedPath, (err, data) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }

    const ext = path.extname(normalizedPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || "application/octet-stream";
    res.writeHead(200, { "Content-Type": contentType });
    res.end(data);
  });
}

const server = http.createServer(serveStatic);
const wss = new WebSocketServer({ noServer: true });

server.on("upgrade", (req, socket, head) => {
  if (req.url !== "/ws") {
    socket.destroy();
    return;
  }

  wss.handleUpgrade(req, socket, head, (ws) => {
    wss.emit("connection", ws, req);
  });
});

wss.on("connection", (ws) => {
  send(ws, { type: "connected" });

  ws.on("message", (rawData) => {
    let message;
    try {
      message = JSON.parse(rawData.toString());
    } catch {
      send(ws, { type: "error", message: "Invalid JSON message." });
      return;
    }

    if (!message || typeof message.type !== "string") {
      return;
    }

    if (message.type === "create_room") {
      handleCreateRoom(ws);
      return;
    }

    if (message.type === "join_room") {
      handleJoinRoom(ws, message.roomCode);
      return;
    }

    if (message.type === "input") {
      handleInput(ws, message.input);
      return;
    }

    if (message.type === "action") {
      handleAction(ws);
    }
  });

  ws.on("close", () => {
    removePlayer(ws);
  });
});

setInterval(() => {
  for (const room of rooms.values()) {
    updateRoom(room, TICK_MS);
    broadcastState(room);
  }
}, TICK_MS);

server.listen(PORT, HOST, () => {
  console.log(`Pocket Kitchen listening on http://localhost:${PORT}`);
});

