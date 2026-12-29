import { Anchor, Box, Group, SimpleGrid, Text } from "@mantine/core";

import { AccountAvatar } from "../AccountAvatar.tsx";
import { AppLink } from "../AppLink.tsx";
import { Badge } from "../Badge.tsx";

import rowClasses from "../people/LinkedRow.module.css";

type VendorGridProps = {
  vendors: ReadonlyArray<{
    id: string;
    name: string;
    href: string;
    /** Its initials are drawn without one. */
    logoUrl: string | undefined;
    /** Under its name, in a few words. Empty for nothing. */
    summary: string;
    /** It may be the same company as another one. */
    isDuplicate: boolean;
  }>;
};

/** Vendors to open, as a team’s members are listed: logo, name and a line about each, with a mark on one that may be listed twice. */
export const VendorGrid = ({ vendors }: VendorGridProps) => (
  <SimpleGrid cols={{ base: 1, xs: 2, lg: 3 }} spacing="lg" verticalSpacing="lg">
    {vendors.map(({ id, name, href, logoUrl, summary, isDuplicate }) => (
      <Group key={id} gap="sm" wrap="nowrap" className={rowClasses.row}>
        <AccountAvatar name={name} src={logoUrl} size={36} />
        <Box miw={0} lh={1.3}>
          <Anchor
            component={AppLink}
            href={href}
            className={rowClasses.name}
            c="var(--mantine-color-text)"
            size="sm"
            fw={500}
            underline="never"
          >
            {name}
          </Anchor>
          {summary !== "" && (
            <Text size="xs" mt={3} c="dimmed" truncate title={summary}>
              {summary}
            </Text>
          )}
        </Box>
        {isDuplicate && (
          <Badge tone="warning" size="xs">
            Duplicate?
          </Badge>
        )}
      </Group>
    ))}
  </SimpleGrid>
);
