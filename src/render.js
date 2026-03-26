import { getDishById, isBurntItem, ITEMS } from "./core/recipes.js";
import { GAME_TIMINGS } from "./core/constants.js";

const STATION_COLORS = {
  ingredient: "#5e9f60",
  plate: "#7b8ca8",
  prep: "#ad7a45",
  cook: "#60738d",
  trash: "#7a4f4f",
  customer_counter: "#99613f",
};

export function createRenderer(canvas) {
  const context = canvas.getContext("2d");

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const bounds = canvas.getBoundingClientRect();
    canvas.width = Math.max(400, Math.floor(bounds.width * dpr));
    canvas.height = Math.max(220, Math.floor(bounds.height * dpr));
  }

  function render(state) {
    const width = canvas.width;
    const height = canvas.height;

    context.clearRect(0, 0, width, height);

    const scale = Math.min(width / state.world.width, height / state.world.height);
    const offsetX = (width - state.world.width * scale) / 2;
    const offsetY = (height - state.world.height * scale) / 2;

    context.save();
    context.translate(offsetX, offsetY);
    context.scale(scale, scale);

    drawKitchenBackground(context, state.world);
    for (const station of state.stations) {
      drawStation(context, station);
    }
    for (const customer of state.customers) {
      drawCustomer(context, customer);
    }
    drawPlayer(context, state.player);

    context.restore();
  }

  return { resize, render };
}

function drawKitchenBackground(ctx, world) {
  ctx.fillStyle = "#f7ead4";
  ctx.fillRect(0, 0, world.width, world.height);

  ctx.fillStyle = "#deca9f";
  ctx.fillRect(35, 90, 930, 280);

  ctx.fillStyle = "#eed9b5";
  ctx.fillRect(0, 380, world.width, 240);

  ctx.fillStyle = "rgba(98, 64, 36, 0.14)";
  for (let x = 72; x < world.width; x += 92) {
    ctx.fillRect(x, 392, 6, 220);
  }
}

function drawStation(ctx, station) {
  ctx.fillStyle = STATION_COLORS[station.type] || "#666";
  drawRoundedRect(ctx, station.x, station.y, station.w, station.h, 18);
  ctx.fill();

  ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
  drawRoundedRect(ctx, station.x + 8, station.y + 8, station.w - 16, 34, 10);
  ctx.fill();

  ctx.fillStyle = "#2f261f";
  ctx.textAlign = "center";
  ctx.font = "bold 16px Trebuchet MS";
  ctx.fillText(station.label, station.x + station.w / 2, station.y + 30);

  if (station.type === "customer_counter") {
    ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
    drawRoundedRect(ctx, station.x + 18, station.y + 58, station.w - 36, station.h - 72, 12);
    ctx.fill();
  }

  if (station.slotItemId) {
    const item = ITEMS[station.slotItemId];
    ctx.fillStyle = item?.color || "#4c4c4c";
    drawRoundedRect(ctx, station.x + 23, station.y + 54, station.w - 46, 32, 12);
    ctx.fill();

    ctx.fillStyle = "#fff8ee";
    ctx.font = "bold 12px Trebuchet MS";
    ctx.fillText(item?.label || station.slotItemId, station.x + station.w / 2, station.y + 75);
  }

  if (station.readyItemId) {
    const readyItem = ITEMS[station.readyItemId];
    ctx.fillStyle = readyItem?.color || "#4c4c4c";
    drawRoundedRect(ctx, station.x + 20, station.y + station.h - 52, station.w - 40, 30, 12);
    ctx.fill();

    ctx.fillStyle = "#fff8ee";
    ctx.font = "bold 12px Trebuchet MS";
    ctx.fillText(
      readyItem?.label || station.readyItemId,
      station.x + station.w / 2,
      station.y + station.h - 31
    );
  }

  if (station.readyItemId && station.type === "cook" && !isBurntItem(station.readyItemId)) {
    const ratio = Math.max(
      0,
      Math.min(1, station.readyRemainingMs / GAME_TIMINGS.overcookGraceMs)
    );
    ctx.fillStyle = "rgba(255, 255, 255, 0.2)";
    drawRoundedRect(ctx, station.x + 14, station.y + station.h - 16, station.w - 28, 8, 999);
    ctx.fill();

    ctx.fillStyle = "#d95f46";
    drawRoundedRect(
      ctx,
      station.x + 14,
      station.y + station.h - 16,
      (station.w - 28) * ratio,
      8,
      999
    );
    ctx.fill();
  }

  if (station.processing) {
    const progress = station.processing.progressMs / station.processing.durationMs;
    ctx.fillStyle = "rgba(255, 255, 255, 0.2)";
    drawRoundedRect(ctx, station.x + 14, station.y + station.h - 16, station.w - 28, 8, 999);
    ctx.fill();

    ctx.fillStyle = "#f2d063";
    drawRoundedRect(
      ctx,
      station.x + 14,
      station.y + station.h - 16,
      (station.w - 28) * Math.min(progress, 1),
      8,
      999
    );
    ctx.fill();

    ctx.fillStyle = "#fff4da";
    ctx.font = "bold 11px Trebuchet MS";
    ctx.fillText(
      station.processing.mode === "slicing" ? "Slicing..." : "Cooking...",
      station.x + station.w / 2,
      station.y + station.h - 22
    );
  }

  if (station.readyItemId && isBurntItem(station.readyItemId)) {
    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    drawRoundedRect(ctx, station.x + 16, station.y + station.h - 58, station.w - 32, 36, 10);
    ctx.fill();

    ctx.fillStyle = "#ffbf8f";
    ctx.font = "bold 12px Trebuchet MS";
    ctx.fillText("Burnt", station.x + station.w / 2, station.y + station.h - 34);
  }
}

function drawPlayer(ctx, player) {
  ctx.fillStyle = "#3ea4f5";
  ctx.beginPath();
  ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#ecf6ff";
  ctx.lineWidth = 4;
  ctx.stroke();

  if (player.actionState === "slicing") {
    ctx.fillStyle = "#ffebc2";
    drawRoundedRect(ctx, player.x - 50, player.y - 50, 100, 20, 8);
    ctx.fill();

    ctx.fillStyle = "#47322b";
    ctx.font = "bold 11px Trebuchet MS";
    ctx.textAlign = "center";
    ctx.fillText("SLICING", player.x, player.y - 36);
  }

  if (player.holdingItemId) {
    const item = ITEMS[player.holdingItemId];
    ctx.fillStyle = item?.color || "#666";
    drawRoundedRect(ctx, player.x - 44, player.y + 28, 88, 24, 10);
    ctx.fill();

    ctx.fillStyle = "#fff6e5";
    ctx.font = "bold 12px Trebuchet MS";
    ctx.textAlign = "center";
    ctx.fillText(item?.label || player.holdingItemId, player.x, player.y + 45);
  }
}

function drawCustomer(ctx, customer) {
  let color = "#7aa2d6";
  if (customer.state === "leaving_happy") {
    color = "#66ad72";
  } else if (customer.state === "leaving_angry") {
    color = "#cd6955";
  } else if (customer.state === "entering") {
    color = "#8a98af";
  }

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(customer.x, customer.y, 22, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
  ctx.lineWidth = 3;
  ctx.stroke();

  if (customer.state === "waiting") {
    const dish = getDishById(customer.dishId);
    const bubbleX = customer.x - 38;
    const bubbleY = customer.y - 56;

    ctx.fillStyle = "rgba(255, 250, 241, 0.95)";
    drawRoundedRect(ctx, bubbleX, bubbleY, 110, 34, 10);
    ctx.fill();

    ctx.fillStyle = "#3b2d25";
    ctx.font = "bold 11px Trebuchet MS";
    ctx.textAlign = "center";
    ctx.fillText(dish?.label || customer.dishId, bubbleX + 55, bubbleY + 21);

    const ratio = Math.max(
      0,
      Math.min(1, customer.patienceRemainingMs / GAME_TIMINGS.customerPatienceMs)
    );
    ctx.fillStyle = "rgba(0, 0, 0, 0.2)";
    drawRoundedRect(ctx, bubbleX, bubbleY + 40, 110, 7, 999);
    ctx.fill();

    ctx.fillStyle = ratio > 0.4 ? "#6ab16c" : "#d95d45";
    drawRoundedRect(ctx, bubbleX, bubbleY + 40, 110 * ratio, 7, 999);
    ctx.fill();
  }
}

function drawRoundedRect(ctx, x, y, width, height, radius) {
  const safe = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + safe, y);
  ctx.lineTo(x + width - safe, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + safe);
  ctx.lineTo(x + width, y + height - safe);
  ctx.quadraticCurveTo(x + width, y + height, x + width - safe, y + height);
  ctx.lineTo(x + safe, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - safe);
  ctx.lineTo(x, y + safe);
  ctx.quadraticCurveTo(x, y, x + safe, y);
  ctx.closePath();
}
