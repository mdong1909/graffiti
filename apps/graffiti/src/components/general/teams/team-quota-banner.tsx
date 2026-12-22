import { INTERNAL_CLAIM_ID } from "@graffiti/lib/types/subscription";
import { Button } from "@graffiti/ui/primitives/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@graffiti/ui/primitives/dialog";
import { Notice } from "@graffiti/ui/primitives/notice";
import { WarningIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { useFateClient } from "react-fate";

import { TeamQuotaFlagsView, teamQuotaFlagsRequest } from "~/client/team/views";
import { useOptionalCurrentTeam } from "~/providers/team";

import classes from "./team-quota-banner.module.css";

export const TeamQuotaBanner = () => {
  const [isOpen, setIsOpen] = useState(false);

  const team = useOptionalCurrentTeam();

  const quotaFlags = useTeamQuotaFlags(team?.url);

  const isAnyQuotaExceeded = Boolean(
    quotaFlags?.isDocumentQuotaExceeded ||
    quotaFlags?.isEmailQuotaExceeded ||
    quotaFlags?.isApiQuotaExceeded,
  );

  const isAnyQuotaNearing = Boolean(
    quotaFlags?.isDocumentQuotaNearing ||
    quotaFlags?.isEmailQuotaNearing ||
    quotaFlags?.isApiQuotaNearing,
  );

  // Every member of the team sees the banner when a quota is exhausted or
  // nearing its limit. When both states apply, "exceeded" wins for the banner copy
  // and the dialog lists both exceeded and nearing items.
  // Note: Skipping free plan banner for now because their quota can incorrectly show as exceeded.
  if (
    !team ||
    !quotaFlags ||
    (!isAnyQuotaExceeded && !isAnyQuotaNearing) ||
    team.teamClaim.originalSubscriptionClaimId === INTERNAL_CLAIM_ID.FREE
  ) {
    return null;
  }

  return (
    <>
      <div className={isAnyQuotaExceeded ? classes.exceeded : classes.banner}>
        <div className={classes.inner}>
          <div className={classes.message}>
            <WarningIcon size={20} className={classes.icon} />

            {isAnyQuotaExceeded ? (
              <>Your team has exceeded a fair use limit</>
            ) : (
              <>Your team is approaching a fair use limit</>
            )}
          </div>

          <Button
            variant="outline"
            className={classes.button}
            onClick={() => setIsOpen(true)}
            size="sm"
          >
            Learn more
          </Button>
        </div>
      </div>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {isAnyQuotaExceeded ? <>Fair use limit exceeded</> : <>Approaching fair use limit</>}
            </DialogTitle>

            <DialogDescription>
              {isAnyQuotaExceeded ? (
                <>Your team has exceeded a fair use limit.</>
              ) : (
                <>Your team is approaching a fair use limit.</>
              )}
            </DialogDescription>
          </DialogHeader>

          <Notice tone="neutral">
            <ul className={classes.list}>
              {quotaFlags.isDocumentQuotaExceeded && (
                <li>Document creation has been temporarily paused</li>
              )}
              {quotaFlags.isEmailQuotaExceeded && (
                <li>Email sending has been temporarily paused</li>
              )}
              {quotaFlags.isApiQuotaExceeded && <li>API requests have been temporarily paused</li>}
              {quotaFlags.isDocumentQuotaNearing && (
                <li>Document usage is approaching fair use limits</li>
              )}
              {quotaFlags.isEmailQuotaNearing && (
                <li>Email usage is approaching fair use limits</li>
              )}
              {quotaFlags.isApiQuotaNearing && <li>API usage is approaching fair use limits</li>}
            </ul>
          </Notice>

          <DialogFooter>
            <DialogClose asChild>
              <Button variant="secondary">Close</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

const QUOTA_FLAGS_POLL_INTERVAL = 1000 * 60;

type QuotaFlags = {
  isDocumentQuotaExceeded: boolean;
  isEmailQuotaExceeded: boolean;
  isApiQuotaExceeded: boolean;
  isDocumentQuotaNearing: boolean;
  isEmailQuotaNearing: boolean;
  isApiQuotaNearing: boolean;
};

/**
 * The team's quota flags, read in the browser and again every minute while the tab is visible. A failed
 * read keeps the last flags.
 */
const useTeamQuotaFlags = (teamUrl: string | undefined) => {
  const fate = useFateClient();

  const [loaded, setLoaded] = useState<{ teamUrl: string; quotaFlags: QuotaFlags | null } | null>(
    null,
  );

  useEffect(() => {
    if (!teamUrl) {
      return;
    }

    let isCancelled = false;

    const load = async () => {
      try {
        const { team } = await fate.request(teamQuotaFlagsRequest(teamUrl), {
          mode: "network-only",
        });

        if (!team) {
          return;
        }

        const { data } = await fate.readView(TeamQuotaFlagsView, team);

        if (!isCancelled) {
          setLoaded({
            teamUrl,
            quotaFlags: data.quotaFlags,
          });
        }
      } catch {
        return;
      }
    };

    void load();

    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        void load();
      }
    }, QUOTA_FLAGS_POLL_INTERVAL);

    return () => {
      isCancelled = true;
      clearInterval(interval);
    };
  }, [fate, teamUrl]);

  return loaded !== null && loaded.teamUrl === teamUrl ? loaded.quotaFlags : null;
};
