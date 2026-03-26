export const ITEMS = {
  tomato: { id: "tomato", label: "Tomato", color: "#d84f4f" },
  bread: { id: "bread", label: "Bread", color: "#b08f50" },
  plate: { id: "plate", label: "Plate", color: "#e8ecf3" },
  chopped_tomato: { id: "chopped_tomato", label: "Chopped Tomato", color: "#e06e4d" },
  toast: { id: "toast", label: "Toast", color: "#d3a055" },
  tomato_soup: { id: "tomato_soup", label: "Tomato Soup", color: "#d6802e" },
  plated_tomato_salad: {
    id: "plated_tomato_salad",
    label: "Plated Salad",
    color: "#f08264",
  },
  plated_toast_plate: {
    id: "plated_toast_plate",
    label: "Plated Toast",
    color: "#dfb46a",
  },
  plated_tomato_soup: {
    id: "plated_tomato_soup",
    label: "Plated Soup",
    color: "#e89d47",
  },
  burnt_food: { id: "burnt_food", label: "Burnt Food", color: "#3d332e" },
};

export const DISHES = [
  {
    id: "tomato_salad",
    label: "Tomato Salad",
    serveItemId: "plated_tomato_salad",
    reward: 100,
  },
  {
    id: "toast_plate",
    label: "Toast Plate",
    serveItemId: "plated_toast_plate",
    reward: 100,
  },
  {
    id: "tomato_soup",
    label: "Tomato Soup",
    serveItemId: "plated_tomato_soup",
    reward: 100,
  },
];

const STATION_TRANSFORMS = [
  { stationType: "prep", inputItemId: "tomato", outputItemId: "chopped_tomato", durationMs: 1200 },
  { stationType: "cook", inputItemId: "bread", outputItemId: "toast", durationMs: 2500 },
  { stationType: "cook", inputItemId: "chopped_tomato", outputItemId: "tomato_soup", durationMs: 4500 },
];

const PLATING_MAP = {
  chopped_tomato: "plated_tomato_salad",
  toast: "plated_toast_plate",
  tomato_soup: "plated_tomato_soup",
};

export function getTransform(stationType, inputItemId) {
  return (
    STATION_TRANSFORMS.find(
      (transform) =>
        transform.stationType === stationType && transform.inputItemId === inputItemId
    ) || null
  );
}

export function getDishById(dishId) {
  return DISHES.find((dish) => dish.id === dishId) || null;
}

export function getDishForServedItem(itemId) {
  return DISHES.find((dish) => dish.serveItemId === itemId) || null;
}

export function getPlatedItem(itemId) {
  return PLATING_MAP[itemId] || null;
}

export function isBurntItem(itemId) {
  return itemId === "burnt_food";
}
