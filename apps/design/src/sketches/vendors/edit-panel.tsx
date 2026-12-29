import type { VendorContact } from "@graffiti/shared/vendors/vendor.ts";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { FormSection } from "@graffiti/ui/FormSection";
import { OverlayFooter } from "@graffiti/ui/OverlayFooter";
import { SidePanelForm, SidePanelSubmit } from "@graffiti/ui/SidePanel";
import { VendorActionRows } from "@graffiti/ui/vendors/VendorActionRows";
import { VendorContactsField } from "@graffiti/ui/vendors/VendorContactsField";
import {
  Button,
  CloseButton,
  Container,
  Group,
  MultiSelect,
  Stack,
  Text,
  TextInput,
} from "@mantine/core";
import { useState } from "react";

import { ESTATE_CATEGORIES } from "../files/parts/estate-categories";
import type { SketchInfo } from "../sketch";
import { findVendor, LIFTS_ID, LIFTS_PROJECTS, OTHER_PROJECTS } from "./parts/estate-vendors";
import { VENDOR_LOGOS } from "./parts/vendor-logos";
import { VENDOR_PEOPLE_ACTIONS, VENDOR_PROJECT_ACTIONS } from "./parts/vendor-people-actions";

import classes from "./edit-panel.module.css";

export const sketch: SketchInfo = {
  title: "In the app",
  summary:
    "Contacts are rows to read, and the pencil opens one’s fields in its place. Under the fields is everything that can be done to the vendor, each with a line on what it does. One that can’t be done yet stays there and says why.",
  tradeOff:
    "Changing or removing a contact takes one more click, and inviting, projects and ending access are both here and on the vendor’s page.",
  status: "mirror",
  alternativesFor: "The edit panel",
  order: 30,
};

/** The panel on its own in the page, as wide as in the app. Its contacts change until the page is reloaded. */
export const Sketch = () => {
  const [contacts, setContacts] = useState<ReadonlyArray<VendorContact>>(VENDOR.contacts);

  return (
    <Container size={712} w="100%" px="md" py="lg">
      <div className={classes.panel}>
        <div className={classes.header}>
          <Text fw={600}>Edit {VENDOR.name}</Text>
          <CloseButton aria-label="Close" />
        </div>
        <SidePanelForm
          onSubmit={() => undefined}
          footer={
            <OverlayFooter>
              <Button variant="default">Cancel</Button>
              <SidePanelSubmit>Save</SidePanelSubmit>
            </OverlayFooter>
          }
        >
          <FormSection title="Logo">
            <Group gap="sm">
              <AccountAvatar name={VENDOR.name} src={VENDOR_LOGOS[VENDOR.id]} size={48} />
              <Button variant="subtle" color="gray" size="xs">
                Remove
              </Button>
              <Button variant="default" size="xs">
                Upload
              </Button>
            </Group>
          </FormSection>
          <FormSection>
            <Stack gap="md">
              <TextInput label="Name" withAsterisk defaultValue={VENDOR.name} />
              <TextInput
                label="UEN"
                description="Its registration number with ACRA, if you know it"
                defaultValue={VENDOR.uen ?? ""}
              />
              <MultiSelect
                label="Tags"
                searchable
                defaultValue={VENDOR.categories.map(({ id }) => id)}
                data={ESTATE_CATEGORIES.map(({ id, name }) => ({ value: id, label: name }))}
              />
            </Stack>
          </FormSection>
          <FormSection title="Contacts">
            <VendorContactsField contacts={contacts} onChange={setContacts} max={500} />
          </FormSection>
          <FormSection title="Actions" divider>
            <VendorActionRows
              vendor={VENDOR}
              hasChanges={contacts !== VENDOR.contacts}
              onInvite={VENDOR_PEOPLE_ACTIONS.onInvite}
              onEndAccess={async () => await Promise.resolve(undefined)}
              projects={{
                onCount: LIFTS_PROJECTS.length,
                choices: OTHER_PROJECTS,
                canAdd: true,
                maxName: 100,
                onAdd: VENDOR_PROJECT_ACTIONS.onAdd,
                onCreate: VENDOR_PROJECT_ACTIONS.onCreate,
              }}
              merge={{ hasOthers: true, onOpen: () => undefined }}
              onPutBack={async () => await Promise.resolve(undefined)}
              onDelete={async () => await Promise.resolve(undefined)}
            />
          </FormSection>
        </SidePanelForm>
      </div>
    </Container>
  );
};

const VENDOR = findVendor(LIFTS_ID);
