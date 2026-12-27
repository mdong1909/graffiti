import type { Vendor } from "@graffiti/shared/vendors/vendor.ts";
import { ToolHomePage } from "@graffiti/shell/layouts/ToolHomePage.tsx";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { Badge } from "@graffiti/ui/Badge";
import { ListRow } from "@graffiti/ui/ListRow";
import { RowList } from "@graffiti/ui/RowList";
import { Section } from "@graffiti/ui/Section";
import { Sections } from "@graffiti/ui/Sections";
import { ActionIcon, Button, Group } from "@mantine/core";
import { EnvelopeSimpleIcon, PhoneIcon, PlusIcon } from "@phosphor-icons/react";

import type { SketchInfo } from "../sketch";
import { ESTATE_VENDORS, VENDOR_HREF } from "./parts/estate-vendors";

export const sketch: SketchInfo = {
  title: "By kind of work",
  summary:
    "A directory: the vendors under what they do, each with who to ask for and buttons that call or write to them. A mark says when something of theirs is open.",
  tradeOff:
    "One that does two kinds of work is listed under both. Nothing here compares their history, or says that one may be listed twice.",
  status: "proposed",
  alternativesFor: "The list",
  order: 30,
};

export const Sketch = () => (
  <ToolHomePage
    tool={{ name: () => "Vendors" }}
    actions={<Button leftSection={<PlusIcon size={16} />}>Add</Button>}
  >
    <Sections>
      {listByWork(ESTATE_VENDORS).map(({ title, vendors }) => (
        <Section key={title} title={title}>
          <RowList bordered>
            {vendors.map((vendor) => (
              <DirectoryRow key={vendor.id} vendor={vendor} />
            ))}
          </RowList>
        </Section>
      ))}
    </Sections>
  </ToolHomePage>
);

const DirectoryRow = ({ vendor: { name, contacts, history } }: { vendor: Vendor }) => {
  const [contact] = contacts;
  const openCount = history.filter(({ isOpen }) => isOpen).length;

  return (
    <ListRow
      href={VENDOR_HREF}
      mark={<AccountAvatar name={name} size={28} />}
      title={name}
      summary={contact && [contact.name, contact.role].filter(Boolean).join(", ")}
      status={
        openCount > 0 ? (
          <Badge tone="info" size="xs">
            {`${openCount} open`}
          </Badge>
        ) : undefined
      }
      end={
        contact && (
          <Group gap={4} wrap="nowrap">
            {contact.phone !== "" && (
              <ActionIcon
                component="a"
                href={`tel:${contact.phone.replaceAll(" ", "")}`}
                variant="default"
                aria-label={`Call ${name}`}
              >
                <PhoneIcon size={18} />
              </ActionIcon>
            )}
            {contact.email !== "" && (
              <ActionIcon
                component="a"
                href={`mailto:${contact.email}`}
                variant="default"
                aria-label={`Email ${name}`}
              >
                <EnvelopeSimpleIcon size={18} />
              </ActionIcon>
            )}
          </Group>
        )
      }
    />
  );
};

const listByWork = (vendors: ReadonlyArray<Vendor>) => {
  const titles = [
    ...new Set(vendors.flatMap(({ categories }) => categories.map(({ name }) => name))),
  ].sort();

  return [
    ...titles.map((title) => ({
      title,
      vendors: vendors.filter(({ categories }) => categories.some(({ name }) => name === title)),
    })),
    { title: "No category yet", vendors: vendors.filter(({ categories }) => !categories.length) },
  ].filter((group) => group.vendors.length > 0);
};
