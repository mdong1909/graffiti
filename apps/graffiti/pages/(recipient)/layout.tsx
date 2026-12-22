import { useOptionalSession } from "@graffiti/ui/providers/session";
import { useHead, useRouter } from "@void/react";
import type { ReactNode } from "react";

import { Header as AuthenticatedHeader } from "../../src/client/layouts/app-header";
import { shouldHideRecipientHeader } from "../../src/client/layouts/layout-mode";

import classes from "../../src/tools/esignature/signing/recipient-layout.module.css";

/**
 * A layout for scenarios where the user is a recipient of a given resource and we do not care
 * whether they are authenticated or not, such as direct template access or signing.
 */
export default function RecipientLayout({ children }: { children: ReactNode }) {
  const { sessionData } = useOptionalSession();

  const { path } = useRouter();

  useHead({
    title: "Sign Document",
    meta: [{ name: "robots", content: "noindex, nofollow, noarchive, nosnippet, noimageindex" }],
  });

  const hideHeader = shouldHideRecipientHeader(path);

  return (
    <div className={classes.root}>
      {!hideHeader && sessionData?.user && <AuthenticatedHeader />}

      <main className={classes.main} data-padded={!hideHeader || undefined}>
        {children}
      </main>
    </div>
  );
}
