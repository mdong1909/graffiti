import { pageNonce } from "@graffiti/client/csp/nonce.ts";
import { companyBase, themeBaseCss } from "@graffiti/shared/theme/bases.ts";
import { createContext, use } from "react";
import type { ComponentType, ReactNode } from "react";

/** How an app draws its company's whole logo, sized by height. */
export interface CompanyLogoProps {
  /** In pixels; leave it out to size the logo with CSS. */
  height?: number | undefined;
  className?: string | undefined;
  /** Beside the company's name, or in a drawing, where naming it again adds nothing. */
  decorative?: boolean | undefined;
}

/**
 * The company an app is for, as its copy names it: "Your work at Acme", "All of
 * Acme". An internal tool sets its own in `defineApp` and puts it in `CompanyProvider`, so a
 * stand-in (a demo's fictional company) can replace it for a whole page. A product made for
 * anyone sets none, and its copy stays neutral.
 */
export interface Company {
  /** What copy calls it: "All of Acme", "Your work at Acme". */
  name: string;
  /** Its symbol alone, the header's cobrand beside the app's own mark. Decorative. */
  mark: ComponentType<{ className?: string | undefined }>;
  /** Its whole logo, where it stands for the company: the new tab page. */
  logo: ComponentType<CompanyLogoProps>;
  /**
   * Its brand color, `#rrggbb`: the accent of the company's own base in Appearance, kept as bright
   * as contrast allows. Without one, Appearance offers no company base.
   */
  color?: string | undefined;
}

const CompanyContext = createContext<Company | null>(null);

/** Names `company` to everything under it: put it around the app, above its header. */
export function CompanyProvider({ company, children }: { company: Company; children: ReactNode }) {
  return (
    <CompanyContext value={company}>
      {company.color && <CompanyBaseStyle name={company.name} color={company.color} />}
      {children}
    </CompanyContext>
  );
}

/**
 * The company's base in Appearance (`companyBase`), keyed on `data-graffiti-base="company"`, drawn
 * wherever the company is known so a page in it is right from the server's first paint. Inline
 * rather than `<style href precedence>`, which React keeps in the head once drawn, so it goes with
 * its company.
 */
function CompanyBaseStyle({ name, color }: { name: string; color: string }) {
  return <style nonce={pageNonce()}>{themeBaseCss([companyBase({ name, color })])}</style>;
}

/**
 * The app's company, from the `CompanyProvider` above, or `null` for an app that names none: copy
 * then says "Everyone" rather than "All of Acme", and nothing draws a cobrand or a logo.
 */
export function useCompany(): Company | null {
  return use(CompanyContext);
}
