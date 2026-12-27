import type { VendorContact } from "@graffiti/shared/vendors/vendor.ts";
import { Anchor, Stack, Text } from "@mantine/core";

import classes from "./VendorContacts.module.css";

/** Who to reach at a vendor, for its page's side column, with links that call them and write to them. */
export const VendorContacts = ({ contacts }: { contacts: ReadonlyArray<VendorContact> }) => (
  <Stack gap="sm">
    {contacts.map(({ id, name, role, email, phone }) => (
      <div key={id} className={classes.contact}>
        {name !== "" && (
          <Text size="sm" fw={500}>
            {name}
          </Text>
        )}
        {role !== "" && (
          <Text size="xs" c="dimmed">
            {role}
          </Text>
        )}
        {phone !== "" && (
          <Anchor href={`tel:${phone.replaceAll(/[^\d+]/g, "")}`} size="sm" display="block">
            {phone}
          </Anchor>
        )}
        {email !== "" && (
          <Anchor href={`mailto:${email}`} size="sm" display="block">
            {email}
          </Anchor>
        )}
      </div>
    ))}
  </Stack>
);
