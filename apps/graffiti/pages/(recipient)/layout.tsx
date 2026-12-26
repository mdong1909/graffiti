import { useHead, useRouter } from "@void/react";
import type { ReactNode } from "react";

import { useOptionalSession } from "~/client/auth/session";

import { AppBar } from "../../src/client/layouts/app-bar";
import { shouldHideRecipientHeader } from "../../src/client/layouts/layout-mode";
import { NotificationsProvider } from "../../src/client/notifications/notifications-provider";

import classes from "../../src/tools/esignature/signing/recipient-layout.module.css";

/**
 * A layout for scenarios where the user is a recipient of a given resource and we do not care
 * whether they are authenticated or not, such as signing.
 */
export default function RecipientLayout({ children }: { children: ReactNode }) {
  const { sessionData } = useOptionalSession();

  const { path } = useRouter();

  useHead({
    title: "Sign Document",
    meta: [{ name: "robots", content: "noindex, nofollow, noarchive, nosnippet, noimageindex" }],
  });

  const hideHeader = shouldHideRecipientHeader(path);

  const isSignedIn = Boolean(sessionData?.user);

  return (
    <NotificationsProvider isSignedIn={isSignedIn}>
      <div className={classes.root}>
        {!hideHeader && isSignedIn && <AppBar />}

        <main className={classes.main} data-padded={!hideHeader || undefined}>
          {children}
        </main>
      </div>
    </NotificationsProvider>
  );
}
