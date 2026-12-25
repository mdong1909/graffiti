import { createContext } from "react";

/**
 * Whom a `StepRow` that's `waiting` waits on, by name, when that isn't the viewer: put it around the
 * steps of someone else's work. `null` for the viewer, and anywhere it isn't given.
 */
export const StepWaitsOn = createContext<string | null>(null);
