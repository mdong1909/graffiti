import { isEquipmentIcon } from "@graffiti/shared/equipment/icons.ts";
import type { EquipmentIconName } from "@graffiti/shared/equipment/icons.ts";
import {
  BarbellIcon,
  BarricadeIcon,
  BellRingingIcon,
  ChairIcon,
  CookingPotIcon,
  DoorIcon,
  DropIcon,
  ElevatorIcon,
  EngineIcon,
  FanIcon,
  FireExtinguisherIcon,
  FlowerIcon,
  HeartbeatIcon,
  HorseIcon,
  LightbulbIcon,
  LightningIcon,
  MonitorIcon,
  PersonSimpleRunIcon,
  SecurityCameraIcon,
  ShoppingCartIcon,
  SwimmingPoolIcon,
  ToolboxIcon,
  TrashIcon,
  UmbrellaIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

const ICONS: Record<EquipmentIconName, Icon> = {
  toolbox: ToolboxIcon,
  elevator: ElevatorIcon,
  extinguisher: FireExtinguisherIcon,
  alarm: BellRingingIcon,
  camera: SecurityCameraIcon,
  barrier: BarricadeIcon,
  door: DoorIcon,
  defibrillator: HeartbeatIcon,
  power: LightningIcon,
  engine: EngineIcon,
  water: DropIcon,
  pool: SwimmingPoolIcon,
  fan: FanIcon,
  light: LightbulbIcon,
  barbell: BarbellIcon,
  treadmill: PersonSimpleRunIcon,
  chair: ChairIcon,
  umbrella: UmbrellaIcon,
  playground: HorseIcon,
  barbecue: CookingPotIcon,
  garden: FlowerIcon,
  bin: TrashIcon,
  screen: MonitorIcon,
  cart: ShoppingCartIcon,
};

/** The toolbox for a name this page is too old to know. */
export const getEquipmentIcon = (name: string) =>
  isEquipmentIcon(name) ? ICONS[name] : ToolboxIcon;
