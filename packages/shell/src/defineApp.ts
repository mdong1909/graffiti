import type { SiteBannerLinks } from "@graffiti/shared/admin/banner/banner.ts";
import type { Company } from "@graffiti/ui/company";
import type { LinkProps } from "@void/react";

/**
 * What an app tells the shell about itself. It grows as the shell's pieces move into the package:
 * the sidebar's nav list, its mark, and which features it turns on.
 */
export interface AppConfig {
  /** A short, stable id: storage keys and the like. */
  id: string;
  /** What people call it: "Graffiti". */
  name: string;
  /** Who to tell when something keeps failing, as it reads after "let": "the Graffiti team". */
  contact: string;
  /**
   * The path of its homepage, which the header's mark links to: `"/"` unless it's elsewhere, as
   * for an app that opens on another page.
   */
  home?: LinkProps["href"] | undefined;
  /**
   * The company an internal tool is for: its `name` in copy ("All of Cloudflare"), its `mark` in
   * the header's cobrand, and its `logo` on the new tab page. Put it in `CompanyProvider`
   * (`@graffiti/ui/company`) around the app; a demo can put a fictional one there instead. A
   * product made for anyone leaves it out, and its copy stays neutral.
   */
  company?: Company | undefined;
  /**
   * Where the site banner's links may go besides the app's own pages (`siteBannerLinks`), the same
   * links it passes to `defineSettings`. Left out, they go only to the app's own pages.
   */
  banner?: SiteBannerLinks | undefined;
}

/** An app's config with what the shell works out from it. */
export type DefinedApp<T extends AppConfig> = T & {
  /**
   * A cookie's name, prefixed with the app's `id` so two apps on one domain never share one:
   * `app.cookie("clock")` is `"bastion-clock"`.
   */
  cookie: (name: string) => string;
};

/** Type-checks an app's config in its `app.ts`. */
export function defineApp<T extends AppConfig>(config: T): DefinedApp<T> {
  return { ...config, cookie: (name) => `${config.id}-${name}` };
}
