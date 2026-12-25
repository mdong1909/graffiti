import { StatusPage } from "@graffiti/shell/layouts/StatusPage.tsx";
import { Button } from "@mantine/core";
import { ShieldSlashIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";

import { useOptionalSession } from "~/client/auth/session";

/**
 * Intentionally shows no title or sender since the content itself may be the abuse.
 */
export const DocumentSigningSenderDisabledPage = () => {
  const { sessionData } = useOptionalSession();
  const user = sessionData?.user;

  return (
    <StatusPage
      icon={ShieldSlashIcon}
      color="red"
      title="Sender Account Disabled"
      actions={
        user && (
          <Button size="xs" component={Link} href="/">
            Return Home
          </Button>
        )
      }
    >
      <p>
        This document is no longer available to sign because the account that sent it has been
        disabled, likely due to spam or abuse.
      </p>
      <p>If you believe this is a mistake, please contact the sender directly.</p>
    </StatusPage>
  );
};
