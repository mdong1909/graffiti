import { hasSomePermission, UPLOAD_FILES } from "@graffiti/shared/constants/permissions.ts";
import type { MemberAccess } from "@graffiti/shared/constants/permissions.ts";
import { Button } from "@mantine/core";
import { Link, useRouter, useShared } from "@void/react";
import { useEffect } from "react";
import type { ReactNode } from "react";

import { EstateUploads, EstateUploadsNotice } from "~/tools/files/file-upload";
import { forgetPictures } from "~/tools/files/kept-pictures";
import { getHomePath, getToolForPath, getVisibleTools } from "~/tools/registry";

import { useOptionalSession, useSession } from "../auth/session";
import { SessionEnded } from "../auth/session-ended";
import { VerifyEmailBanner } from "../auth/verify-email-banner";
import { NotificationsProvider } from "../notifications/notifications-provider";
import { TeamProvider } from "../team/team-provider";
import { toHref } from "../url/href";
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
  const { sessionData } = useOptionalSession();

  return sessionData ? <SignedInLayout>{children}</SignedInLayout> : <SessionEnded />;
};

const SignedInLayout = ({ children }: { children: ReactNode }) => {
  const { banner } = useShared();

  const { user, team } = useSession();

  const { path } = useRouter();

  const access = team?.access ?? null;

  useEffect(() => forgetPictures, [user.id, team?.id]);

  // A client navigation doesn't run the page's loader, and a membership can end or a role change while a page is open.
  if (!canSeePath(path, access)) {
    return <ClosedPage homePath={getHomePath(access)} />;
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
      <EstateUploads takesDrops={access !== null && hasSomePermission(access, UPLOAD_FILES)}>
        <NotificationsProvider>
          <AppFrame
            team={team}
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
        </NotificationsProvider>
      </EstateUploads>
    </TeamProvider>
  );
};

/** Asks the server where the person may go instead, as the page's loader answers when it is opened by its address. */
const ClosedPage = ({ homePath }: { homePath: string }) => {
  const router = useRouter();

  useEffect(() => {
    void router.refresh();
    // oxlint-disable-next-line react/exhaustive-deps -- once, or a server that disagrees would be asked for ever
  }, []);

  return (
    <GenericErrorLayout
      errorCode={404}
      primaryButton={
        <Button component={Link} href={toHref(homePath)}>
          Go home
        </Button>
      }
    />
  );
};

const canSeePath = (path: string, access: MemberAccess | null) => {
  const tool = getToolForPath(path);

  return !tool || getVisibleTools(access).includes(tool);
};
