import type { VendorContact } from "@graffiti/shared/vendors/vendor.ts";
import { Anchor, Stack } from "@mantine/core";

import { AccountAvatar } from "../AccountAvatar.tsx";
import { ListRow } from "../ListRow.tsx";

/** Someone to reach at a vendor, with links that write to them and call them. */
export const VendorContactRow = ({
  contact: { name, role, email, phone },
}: {
  contact: VendorContact;
}) => {
  const title = name || email || phone;

  return (
    <ListRow
      mark={<AccountAvatar name={title} size={28} />}
      title={title}
      summary={role || undefined}
      end={
        <Stack gap={0} align="flex-end">
          {email !== "" && (
            <Anchor href={`mailto:${email}`} size="sm">
              {email}
            </Anchor>
          )}
          {phone !== "" && (
            <Anchor href={`tel:${phone.replaceAll(/[^\d+]/g, "")}`} size="sm">
              {phone}
            </Anchor>
          )}
        </Stack>
      }
    />
  );
};
