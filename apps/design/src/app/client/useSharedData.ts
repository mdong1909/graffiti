// @ts-nocheck -- it reads records, and there is no server to type them yet

import { useSharedData as useAppSharedData } from "@graffiti/shell/errors/index.ts";
// @ts-nocheck -- it reads records, and there is no server to type them yet
import type { SharedContext } from "@void/react";
import type { ContextType } from "react";
import type { CloudContextVariables } from "void";

type Shared = CloudContextVariables["shared"];

/** `middleware/01.current-user.ts` sets every page's shared data, always with `auth`. */
function isShared(value: NonNullable<ContextType<typeof SharedContext>>): value is Shared {
  return "auth" in value;
}

/** Graffiti's shared data, or null on `_error` and `_not-found` (see `@graffiti/shell/errors/index.ts`). */
export function useSharedData(): Shared | null {
  return useAppSharedData(isShared);
}
