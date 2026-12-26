import { useIsMounted } from "@graffiti/client/hooks/use-is-mounted.ts";
import { ONE_DAY, ONE_SECOND } from "@graffiti/shared/constants/time.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Button, Text } from "@mantine/core";
import { EnvelopeSimpleIcon, WarningIcon } from "@phosphor-icons/react";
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
              variant="subtle"
              color="gray"
              className={classes.button}
              disabled={isButtonDisabled}
              onClick={() => setIsOpen(true)}
              size="xs"
            >
              {isButtonDisabled ? <>Verification Email Sent</> : <>Verify Now</>}
            </Button>
          </div>
        </div>
      </div>

      <Dialog
        opened={isOpen}
        onClose={() => setIsOpen(false)}
        size="xs"
        icon={EnvelopeSimpleIcon}
        title="Verify your email address"
        error={sendError}
        footer={
          <LoadingButton
            disabled={isButtonDisabled}
            loading={isPending}
            loadingLabel="Sending…"
            onClick={onResendConfirmationEmail}
          >
            Resend Confirmation Email
          </LoadingButton>
        }
      >
        <FormSection>
          <Text size="sm">
            We've sent a confirmation email to <strong>{email}</strong>. Please check your inbox and
            click the link in the email to verify your account.
          </Text>
        </FormSection>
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
