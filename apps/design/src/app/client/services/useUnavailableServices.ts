// @ts-nocheck -- it reads records, and there is no server to type them yet

import type { ServiceId } from "../../shared/services/index.generated.ts";
import { useSharedData } from "../useSharedData.ts";

const NONE: ReadonlyArray<ServiceId> = [];

/**
 * The services Graffiti can't use here, from the page's shared data (`servicesUnavailableHere`).
 * Leave them out wherever a service would be offered or mentioned: only Integrations and `/admin`
 * say they exist and why they're missing.
 */
export function useUnavailableServices(): ReadonlyArray<ServiceId> {
  return useSharedData()?.unavailableServices ?? NONE;
}
