import type { AdminBanner, SiteBannerRules } from "@graffiti/shared/admin/banner/banner.ts";
import { AppLink } from "@graffiti/ui/AppLink";
import { Notice } from "@graffiti/ui/Notice";
import { ArrowRightIcon } from "@phosphor-icons/react";

import classes from "./SiteBanner.module.css";

/**
 * The admin banner across the top of every page: `Notice`'s banner form in the banner's tone, the
 * message with its links, an optional link after it, and a close button when it's dismissible.
 * The app's paths open through the router and other URLs in a new tab (`AppLink`). Put it in
 * `AppFrame`'s `top`, through `ShownSiteBanner`, which decides whether it shows.
 */
export function SiteBanner({
  rules,
  banner,
  onDismiss,
}: {
  rules: SiteBannerRules;
  banner: AdminBanner;
  onDismiss?: (() => void) | undefined;
}) {
  return (
    <Notice
      banner
      tone={banner.tone}
      className={classes.banner}
      dismissLabel="Dismiss banner"
      onDismiss={banner.dismissible ? onDismiss : undefined}
      action={
        banner.link &&
        rules.hrefProblem(banner.link.href) === null && (
          <AppLink href={banner.link.href}>
            {banner.link.label}
            <ArrowRightIcon size={12} weight="bold" aria-hidden />
          </AppLink>
        )
      }
    >
      {rules.parseMessage(banner.message).map((segment, index) =>
        segment.href === undefined ? (
          <span key={index}>{segment.text}</span>
        ) : (
          <AppLink key={index} href={segment.href} className={classes.inlineLink}>
            {segment.text}
          </AppLink>
        ),
      )}
    </Notice>
  );
}
