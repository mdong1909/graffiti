import { StatusDotOn } from "@graffiti/ui/StatusDot";
import { ThemeIcon, Tooltip } from "@mantine/core";

import { SERVICE_LOOKS } from "../../../client/ConnectAccess.tsx";
import { ACCESS_SERVICES, PROMPTED_SERVICE_IDS } from "../../../shared/access-services.ts";

import classes from "./drawings.module.css";

/**
 * Every service people connect, as its mark: with a dot once connected, faded until then, and
 * its name and state on hover.
 */
export function ServiceMarks({ connected }: { connected: ReadonlySet<string> }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {PROMPTED_SERVICE_IDS.map((id) => {
        const look = SERVICE_LOOKS[id];
        const on = connected.has(id);
        return (
          <Tooltip
            key={id}
            label={`${ACCESS_SERVICES[id].label}: ${on ? "connected" : "not connected"}`}
          >
            <span>
              <StatusDotOn color="positive" avatar={30} hidden={!on}>
                <ThemeIcon
                  variant="light"
                  color={look.color}
                  size={30}
                  className={on ? undefined : classes.serviceOff}
                >
                  <look.icon size={16} />
                </ThemeIcon>
              </StatusDotOn>
            </span>
          </Tooltip>
        );
      })}
    </div>
  );
}
