/** The icons a tile can have, by the name that's saved. `equipmentIcons.ts` in the UI package draws them. */
export const EQUIPMENT_ICONS = {
  toolbox: "Anything",
  elevator: "Lift",
  extinguisher: "Fire extinguisher",
  alarm: "Alarm",
  camera: "Camera",
  barrier: "Barrier",
  door: "Door",
  defibrillator: "Defibrillator",
  power: "Power",
  engine: "Pump or engine",
  water: "Water",
  pool: "Pool",
  fan: "Fan or aircon",
  light: "Light",
  barbell: "Weights",
  treadmill: "Exercise machine",
  chair: "Chair",
  umbrella: "Umbrella",
  playground: "Playground",
  barbecue: "Barbecue",
  garden: "Garden",
  bin: "Bin",
  screen: "Screen",
  cart: "Trolley",
} as const;

export type EquipmentIconName = keyof typeof EQUIPMENT_ICONS;

export const isEquipmentIcon = (name: string): name is EquipmentIconName =>
  Object.hasOwn(EQUIPMENT_ICONS, name);
