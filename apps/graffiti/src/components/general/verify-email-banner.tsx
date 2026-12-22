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

export const VerifyEmailBanner = ({ email }: VerifyEmailBannerProps) => {
  const [isOpen, setIsOpen] = useState(false);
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
    // Check localStorage to see if we've recently automatically displayed the dialog
    // if it was within the past 24 hours, don't show it again
    // otherwise, show it again and update the localStorage timestamp
    const emailVerificationDialogLastShown = localStorage.getItem(
      "emailVerificationDialogLastShown",
    );

    if (emailVerificationDialogLastShown) {
      const lastShownTimestamp = Number.parseInt(emailVerificationDialogLastShown);

      if (Date.now() - lastShownTimestamp < ONE_DAY) {
        return;
      }
    }

    setIsOpen(true);

    localStorage.setItem("emailVerificationDialogLastShown", Date.now().toString());
  }, []);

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
