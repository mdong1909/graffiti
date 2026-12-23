import {
  BookOpenTextIcon,
  BrainIcon,
  ClockIcon,
  CubeIcon,
  DatabaseIcon,
  GlobeIcon,
  HandshakeIcon,
  HardDrivesIcon,
  LightningIcon,
  PackageIcon,
  PlugsConnectedIcon,
  RobotIcon,
  ShippingContainerIcon,
  SquaresFourIcon,
  TerminalWindowIcon,
  TrayArrowDownIcon,
  TreeStructureIcon,
  WrenchIcon,
} from "@phosphor-icons/react";
import type { Icon, IconProps } from "@phosphor-icons/react";
import { createElement } from "react";

import { serviceIconKey } from "./serviceIconKey.ts";
import type { ServiceIconKey } from "./serviceIconKey.ts";

const ICONS: Record<ServiceIconKey, Icon> = {
  api: PlugsConnectedIcon,
  system: TreeStructureIcon,
  domain: SquaresFourIcon,
  resource: DatabaseIcon,
  worker: LightningIcon,
  service: HardDrivesIcon,
  website: GlobeIcon,
  package: PackageIcon,
  database: DatabaseIcon,
  ingest: TrayArrowDownIcon,
  container: ShippingContainerIcon,
  model: BrainIcon,
  mcp: RobotIcon,
  tool: WrenchIcon,
  cli: TerminalWindowIcon,
  docs: BookOpenTextIcon,
  vendor: HandshakeIcon,
  schedule: ClockIcon,
  component: CubeIcon,
};

/** What decides a catalog entity's icon. */
export type ServiceIconSource = {
  kind: string;
  type?: string | null | undefined;
  tags?: ReadonlyArray<string> | null | undefined;
};

/**
 * A catalog entity's icon, from its kind, its type, and its tags (`serviceIconKey`): a globe for
 * a website, a bolt for a Worker, a package for a library, and a cube when nothing says more.
 */
export function ServiceIcon({ service, ...props }: { service: ServiceIconSource } & IconProps) {
  return createElement(ICONS[serviceIconKey(service)], props);
}
