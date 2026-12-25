import { formatPhoneText } from "@graffiti/shared/phone.ts";
import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { Badge } from "@graffiti/ui/Badge";
import { PageFact } from "@graffiti/ui/PageFact";
import { EmailFact } from "@graffiti/ui/people/EmailFact";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { CalendarBlankIcon, WhatsappLogoIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { EntityPage } from "../layouts/EntityPage.tsx";
import type { EntityPageAction } from "../layouts/EntityPageActions.tsx";

type PersonProfileProps = {
  name: string;
  /** Their picture. Without one they get their initials. */
  src?: string | undefined;
  role: string;
  isAdmin: boolean;
  email: string;
  /** As it's stored. Null when there is none, or the viewer may not read it. */
  whatsappNumber: string | null;
  /** In ms since the epoch. */
  joinedAt: number;
  actions: ReadonlyArray<EntityPageAction>;
  /** The page's sections: what they have and what they did. */
  children: ReactNode;
};

/** Someone's page: who they are and how to reach them at the side, and their sections beside it. */
export const PersonProfile = ({
  name,
  src,
  role,
  isAdmin,
  email,
  whatsappNumber,
  joinedAt,
  actions,
  children,
}: PersonProfileProps) => {
  const { timeZone } = useTimeClock();

  return (
    <EntityPage
      mark={<AccountAvatar name={name} src={src} size={80} />}
      title={name}
      badge={
        <>
          <Badge>{role}</Badge>
          {isAdmin && <Badge tone="info">Admin</Badge>}
        </>
      }
      facts={[
        [
          {
            label: "Joined",
            value: (
              <PageFact icon={CalendarBlankIcon}>{formatDate(joinedAt, { timeZone })}</PageFact>
            ),
          },
        ],
        [
          { label: "Email", value: <EmailFact email={email} /> },
          whatsappNumber !== null && {
            label: "WhatsApp",
            value: <PageFact icon={WhatsappLogoIcon}>{formatPhoneText(whatsappNumber)}</PageFact>,
          },
        ],
      ]}
      actions={actions}
    >
      {children}
    </EntityPage>
  );
};
