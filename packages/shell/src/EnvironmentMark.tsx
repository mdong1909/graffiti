import { useDemoMode } from "@graffiti/client/demo/client.ts";
import { BugBeetleIcon, PlayIcon } from "@phosphor-icons/react";
import { fbs } from "fbtee";

import classes from "./EnvironmentMark.module.css";

/** Where an app runs, when it isn't production. */
export type AppEnvironment = "demo" | "development";

/** Where this page's app runs, or null in production. A demo run started locally is a demo. */
export function useAppEnvironment(): AppEnvironment | null {
  if (useDemoMode()) {
    return "demo";
  }
  return import.meta.env.DEV ? "development" : null;
}

/** What `environment` means for whoever is looking, for the tip on the app's mark. */
export function environmentTip(environment: AppEnvironment): string {
  return environment === "demo"
    ? fbs("Demo mode", "Tip on the app's mark in the header while the app runs as a demo")
    : fbs(
        "Development",
        "Tip on the app's mark in the header while the app runs on a development server",
      );
}

/**
 * A small mark on a corner of the app's own, saying the app isn't production: a plum play mark for
 * a demo, an orange bug for development. It sits on the element named `--graffiti-logomark` by
 * `anchor-name`, whatever its size, inside the nearest positioned element around both.
 * `AppHeader` draws it on every app's mark.
 */
export function EnvironmentMark({ environment }: { environment: AppEnvironment }) {
  return (
    <span className={classes.mark} data-environment={environment} aria-hidden="true">
      {environment === "demo" ? (
        <PlayIcon size={7} weight="fill" />
      ) : (
        <BugBeetleIcon size={9} weight="fill" />
      )}
    </span>
  );
}
