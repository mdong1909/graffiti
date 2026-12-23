import { useCompany } from "@graffiti/ui/company";
import type { Company } from "@graffiti/ui/company";

import { BananaLogo } from "./logo/BananaLogo.tsx";
import { BananaMark } from "./logo/BananaMark.tsx";

/** A made-up company, for copy and demos that name one. */
export const DEMO_COMPANY: Company = {
  name: "Banana Inc",
  mark: BananaMark,
  logo: BananaLogo,
  color: "#f2b705",
};

/**
 * The company copy names, from the shell's `CompanyProvider`, or the made-up one where none is set.
 */
export function useGraffitiCompany(): Company {
  return useCompany() ?? DEMO_COMPANY;
}
