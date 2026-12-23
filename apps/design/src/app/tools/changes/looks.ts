import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import { simpleIcon } from "@graffiti/ui/simpleIcon";
import { CodeIcon, FlagIcon, GearSixIcon, GlobeIcon, TicketIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { siKubernetes, siTerraform } from "simple-icons";

import type { AnyKind } from "./timeline.ts";

/** How each kind of change is marked and named, in rows and in the Kinds menu. */
export type KindLook = { icon: Icon; color: ToolColor; label: string; group: string };

export const KIND_LOOKS: Record<AnyKind, KindLook> = {
  code: { icon: CodeIcon, color: "grape", label: "Code", group: "Releases" },
  config: { icon: GearSixIcon, color: "blue", label: "Configuration", group: "Releases" },
  gate: { icon: FlagIcon, color: "orange", label: "Salt gates", group: "Releases" },
  request: { icon: TicketIcon, color: "cyan", label: "Change requests", group: "Other changes" },
  terraform: {
    icon: simpleIcon(siTerraform),
    color: "violet",
    label: "Terraform",
    group: "Other changes",
  },
  kubernetes: {
    icon: simpleIcon(siKubernetes),
    color: "indigo",
    label: "Kubernetes",
    group: "Other changes",
  },
  dns: { icon: GlobeIcon, color: "teal", label: "DNS", group: "Other changes" },
};
