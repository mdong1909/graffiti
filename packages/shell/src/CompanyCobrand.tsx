import { useCompany } from "@graffiti/ui/company";
import type { Company } from "@graffiti/ui/company";
import { VisuallyHidden } from "@mantine/core";

import { SpeedyCloud } from "./SpeedyCloud.tsx";

import classes from "./CompanyCobrand.module.css";

/**
 * "× the company's mark" after the app's own, to say whose app this is. It shows in the homepage
 * header, drawn by `AppHeader`, and an app's public landing page header, drawn with
 * `CompanyCobrand`; nowhere else. On a landing page the company `leads`, its mark and the × before
 * the app's own. The mark is the company's as given, 18px tall, never redrawn or
 * recolored, with 8px of clear space on each side.
 *
 * Screen readers hear "for <company>" from it, so it goes beside the app's home link, not inside
 * it: a link's `aria-label` replaces what's inside, which is why `AppHeader`'s label names the
 * company itself. Without a company, from `company` or `CompanyProvider`, it draws nothing.
 */
export function CompanyCobrand({
  company: given,
  leads = false,
  className,
}: {
  /** The company to pair with, when it isn't the one in `CompanyProvider`. */
  company?: Company | undefined;
  /** The company comes first, "Acme × Widgets", as a landing page draws it. */
  leads?: boolean | undefined;
  className?: string | undefined;
}) {
  const provided = useCompany();
  const company = given ?? provided;
  if (!company) {
    return null;
  }
  const cross = (
    <span className={classes.cross} aria-hidden="true">
      ×
    </span>
  );
  return (
    <span className={className ? `${classes.cobrand} ${className}` : classes.cobrand}>
      {!leads && cross}
      <SpeedyCloud mark={company.mark} className={classes.mark} />
      <VisuallyHidden>{leads ? company.name : `for ${company.name}`}</VisuallyHidden>
      {leads && cross}
    </span>
  );
}
