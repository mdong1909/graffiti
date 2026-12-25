import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import type { MemberAccess } from "@graffiti/shared/constants/permissions.ts";
import { Button } from "@mantine/core";
import { Link, useRouter, useShared } from "@void/react";
import type { ReactNode } from "react";

import { EstateUploads, EstateUploadsNotice } from "~/tools/files/file-upload";
import { getToolForPath, getVisibleTools } from "~/tools/registry";

import { useSession } from "../auth/session";
import { VerifyEmailBanner } from "../auth/verify-email-banner";
import { TeamProvider } from "../team/team-provider";
import { AppBanner } from "./app-banner";
import { AppFrame } from "./app-frame";
import { GenericErrorLayout } from "./generic-error-layout";
import { shouldHideAppFrame } from "./layout-mode";
import { UpdatePrompt } from "./update-prompt";

import classes from "./authenticated-layout.module.css";

/**
 * Around every signed-in page: the pages in `(authenticated)` and the tools in `(tools)`.
 */
export const AuthenticatedLayout = ({ children }: { children: ReactNode }) => {
  const { banner } = useShared();

  const { user, team } = useSession();

  const { path } = useRouter();

  const access = team?.access ?? null;

  // The page's loader already sent anyone else away. This is for a membership that ended, or a role that changed, while
  // the page was open.
  if (!canSeePath(path, access)) {
    return (
      <GenericErrorLayout
        errorCode={404}
        primaryButton={
          <Button component={Link} href="/">
            Go home
          </Button>
        }
      />
    );
  }

  const verifyEmailBanner = !user.emailVerified && <VerifyEmailBanner email={user.email} />;

  if (shouldHideAppFrame(path)) {
    return (
      <TeamProvider team={team}>
        {/* The editor has its own place to drop a PDF. */}
        <EstateUploads takesDrops={false}>
          {verifyEmailBanner}

          <main>{children}</main>

          <div className={classes.editorNotices}>
            <UpdatePrompt />

            <EstateUploadsNotice />
          </div>
        </EstateUploads>
      </TeamProvider>
    );
  }

  return (
    <TeamProvider team={team}>
      <EstateUploads takesDrops={access !== null && hasPermission(access, "files.upload")}>
        <AppFrame
          access={access}
          banners={
            <>
              {verifyEmailBanner}

              {banner && <AppBanner banner={banner} />}

              <UpdatePrompt />

              <EstateUploadsNotice />
            </>
          }
        >
          {children}
        </AppFrame>
      </EstateUploads>
    </TeamProvider>
  );
};

const canSeePath = (path: string, access: MemberAccess | null) => {
  const tool = getToolForPath(path);

  return !tool || getVisibleTools(access).includes(tool);
};
