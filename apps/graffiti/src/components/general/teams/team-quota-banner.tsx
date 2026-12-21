import { INTERNAL_CLAIM_ID } from '@graffiti/lib/types/subscription';
import { cn } from '@graffiti/ui/lib/utils';
import { Alert, AlertDescription } from '@graffiti/ui/primitives/alert';
import { Button } from '@graffiti/ui/primitives/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@graffiti/ui/primitives/dialog';
import { AlertTriangle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useFateClient } from 'react-fate';
import { TeamQuotaFlagsView, teamQuotaFlagsRequest } from '~/client/team/views';
import { useOptionalCurrentTeam } from '~/providers/team';

export const TeamQuotaBanner = () => {
  const [isOpen, setIsOpen] = useState(false);

  const team = useOptionalCurrentTeam();

  const quotaFlags = useTeamQuotaFlags(team?.url);

  const isAnyQuotaExceeded = Boolean(
    quotaFlags?.isDocumentQuotaExceeded || quotaFlags?.isEmailQuotaExceeded || quotaFlags?.isApiQuotaExceeded,
  );

  const isAnyQuotaNearing = Boolean(
    quotaFlags?.isDocumentQuotaNearing || quotaFlags?.isEmailQuotaNearing || quotaFlags?.isApiQuotaNearing,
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
      <div
        className={cn({
          'bg-yellow-200 text-yellow-900 dark:bg-yellow-400': !isAnyQuotaExceeded,
          'bg-destructive text-destructive-foreground': isAnyQuotaExceeded,
        })}
      >
        <div className="mx-auto flex max-w-screen-xl items-center justify-center gap-x-4 px-4 py-2 font-medium text-sm">
          <div className="flex items-center">
            <AlertTriangle className="mr-2.5 h-5 w-5" />

            {isAnyQuotaExceeded ? (
              <>Your team has exceeded a fair use limit</>
            ) : (
              <>Your team is approaching a fair use limit</>
            )}
          </div>

          <Button
            variant="outline"
            className={cn({
              'text-yellow-900 hover:bg-yellow-100 dark:hover:bg-yellow-500': !isAnyQuotaExceeded,
              'text-destructive-foreground hover:bg-destructive hover:text-white': isAnyQuotaExceeded,
            })}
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

          <Alert variant="neutral">
            <AlertDescription>
              <ul className="list-inside list-disc text-sm">
                {quotaFlags.isDocumentQuotaExceeded && (
                  <li className="list-disc">Document creation has been temporarily paused</li>
                )}
                {quotaFlags.isEmailQuotaExceeded && (
                  <li className="list-disc">Email sending has been temporarily paused</li>
                )}
                {quotaFlags.isApiQuotaExceeded && (
                  <li className="list-disc">API requests have been temporarily paused</li>
                )}
                {quotaFlags.isDocumentQuotaNearing && (
                  <li className="list-disc">Document usage is approaching fair use limits</li>
                )}
                {quotaFlags.isEmailQuotaNearing && (
                  <li className="list-disc">Email usage is approaching fair use limits</li>
                )}
                {quotaFlags.isApiQuotaNearing && (
                  <li className="list-disc">API usage is approaching fair use limits</li>
                )}
              </ul>
            </AlertDescription>
          </Alert>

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

  const [quotaFlags, setQuotaFlags] = useState<QuotaFlags | null>(null);

  useEffect(() => {
    setQuotaFlags(null);

    if (!teamUrl) {
      return;
    }

    let isCancelled = false;

    const load = async () => {
      try {
        const { team } = await fate.request(teamQuotaFlagsRequest(teamUrl), {
          mode: 'network-only',
        });

        if (!team) {
          return;
        }

        const { data } = await fate.readView(TeamQuotaFlagsView, team);

        if (!isCancelled) {
          setQuotaFlags(data.quotaFlags);
        }
      } catch {
        return;
      }
    };

    void load();

    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void load();
      }
    }, QUOTA_FLAGS_POLL_INTERVAL);

    return () => {
      isCancelled = true;
      clearInterval(interval);
    };
  }, [fate, teamUrl]);

  return quotaFlags;
};
