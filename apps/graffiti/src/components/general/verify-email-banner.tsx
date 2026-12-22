import { useIsMounted } from "@graffiti/lib/client-only/hooks/use-is-mounted";
import { ONE_DAY, ONE_SECOND } from "@graffiti/lib/constants/time";
import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@graffiti/ui/primitives/dialog";
import { Stack } from "@mantine/core";
import { WarningIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { auth } from "void/client";

import classes from "./verify-email-banner.module.css";

export type VerifyEmailBannerProps = {
  email: string;
};

const RESEND_CONFIRMATION_EMAIL_TIMEOUT = 20 * ONE_SECOND;

const LAST_SHOWN_STORAGE_KEY = "emailVerificationDialogLastShown";

export const VerifyEmailBanner = ({ email }: VerifyEmailBannerProps) => {
  const isMounted = useIsMounted();

  const [isAutoOpenDue] = useState(
    () => typeof window !== "undefined" && isAutoOpenDueAt(Date.now()),
  );
  const [openChoice, setIsOpen] = useState<boolean | null>(null);

  // Held back until hydrated, so the server and the first client render agree.
  const isOpen = openChoice ?? (isMounted && isAutoOpenDue);
  const [isPending, setIsPending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const [isButtonDisabled, setIsButtonDisabled] = useState(false);

  const onResendConfirmationEmail = async () => {
    if (isPending) {
      return;
    }

    setIsPending(true);
    setSendError(null);

    try {
      setIsButtonDisabled(true);
      await auth.sendVerificationEmail({ email, callbackURL: "/" });

      setIsOpen(false);
      setTimeout(() => setIsButtonDisabled(false), RESEND_CONFIRMATION_EMAIL_TIMEOUT);
    } catch {
      setIsButtonDisabled(false);

      setSendError("Something went wrong while sending the confirmation email.");
    }

    setIsPending(false);
  };

  useEffect(() => {
    if (isAutoOpenDue) {
      localStorage.setItem(LAST_SHOWN_STORAGE_KEY, Date.now().toString());
    }
  }, [isAutoOpenDue]);

  return (
    <>
      <div className={classes.banner}>
        <div className={classes.inner}>
          <div className={classes.message}>
            <WarningIcon size={20} className={classes.icon} />
            Verify your email address to unlock all features.
          </div>

          <div>
            <Button
              variant="ghost"
              className={classes.button}
              disabled={isButtonDisabled}
              onClick={() => setIsOpen(true)}
              size="sm"
            >
              {isButtonDisabled ? <>Verification Email Sent</> : <>Verify Now</>}
            </Button>
          </div>
        </div>
      </div>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent>
          <DialogTitle>Verify your email address</DialogTitle>

          <DialogDescription>
            We've sent a confirmation email to <strong>{email}</strong>. Please check your inbox and
            click the link in the email to verify your account.
          </DialogDescription>

          <Stack gap={6} align="flex-start">
            <Button
              disabled={isButtonDisabled}
              loading={isPending}
              onClick={onResendConfirmationEmail}
            >
              {isPending ? <>Sending...</> : <>Resend Confirmation Email</>}
            </Button>

            <ControlNote>{sendError}</ControlNote>
          </Stack>
        </DialogContent>
      </Dialog>
    </>
  );
};

// The dialog opens by itself at most once a day.
const isAutoOpenDueAt = (now: number) => {
  const lastShown = localStorage.getItem(LAST_SHOWN_STORAGE_KEY);

  if (!lastShown) {
    return true;
  }

  return now - Number.parseInt(lastShown) >= ONE_DAY;
};
