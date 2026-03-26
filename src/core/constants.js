export const WORLD = {
  width: 1000,
  height: 620,
};

export const PLAYER = {
  radius: 24,
  speed: 220,
  spawn: { x: 220, y: 500 },
};

export const GAME_TIMINGS = {
  countdownMs: 3000,
  roundMs: 120000,
  customerPatienceMs: 30000,
  customerSpawnMs: 8000,
  overcookGraceMs: 8000,
};

export const CUSTOMER_LIMITS = {
  maxActiveCounters: 2,
};

export const SCORE_RULES = {
  onServe: 100,
  onExpirePenalty: 25,
};

export const CUSTOMER_SPEED = 130;

export const INTERACT_DISTANCE = 105;

export const STATION_LAYOUT = [
  {
    id: "bin_tomato",
    type: "ingredient",
    label: "Tomato Bin",
    ingredientItemId: "tomato",
    x: 64,
    y: 114,
    w: 140,
    h: 98,
  },
  {
    id: "bin_bread",
    type: "ingredient",
    label: "Bread Bin",
    ingredientItemId: "bread",
    x: 64,
    y: 230,
    w: 140,
    h: 98,
  },
  {
    id: "plate_stack",
    type: "plate",
    label: "Plates",
    ingredientItemId: "plate",
    x: 64,
    y: 346,
    w: 140,
    h: 98,
  },
  {
    id: "prep_board",
    type: "prep",
    label: "Chop Board",
    x: 320,
    y: 130,
    w: 170,
    h: 120,
  },
  {
    id: "stove_pan",
    type: "cook",
    label: "Stove",
    x: 560,
    y: 130,
    w: 170,
    h: 120,
  },
  {
    id: "trash_bin",
    type: "trash",
    label: "Trash",
    x: 560,
    y: 274,
    w: 170,
    h: 110,
  },
  {
    id: "counter_1",
    type: "customer_counter",
    label: "Counter A",
    counterId: 1,
    x: 814,
    y: 120,
    w: 154,
    h: 118,
  },
  {
    id: "counter_2",
    type: "customer_counter",
    label: "Counter B",
    counterId: 2,
    x: 814,
    y: 258,
    w: 154,
    h: 118,
  },
];
