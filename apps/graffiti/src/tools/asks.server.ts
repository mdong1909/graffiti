import type { defineAsks } from "./define-asks";
import { signatureAsks } from "./esignature/asks.server";

/** What the bell lists under Needs you. A tool that asks something of people adds its own here. */
export const TOOL_ASKS: ReadonlyArray<ReturnType<typeof defineAsks>> = [signatureAsks];
