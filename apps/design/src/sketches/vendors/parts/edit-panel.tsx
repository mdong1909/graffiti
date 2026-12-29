import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { FormSection } from "@graffiti/ui/FormSection";
import { OverlayFooter } from "@graffiti/ui/OverlayFooter";
import { SidePanelForm, SidePanelSubmit } from "@graffiti/ui/SidePanel";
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
import type { ReactNode } from "react";

import { ESTATE_CATEGORIES } from "../../files/parts/estate-categories";
import { findVendor, LIFTS_ID } from "./estate-vendors";
import { VENDOR_LOGOS } from "./vendor-logos";

import classes from "./edit-panel.module.css";

type EditFormProps = {
  /** Its contacts section. */
  contacts: ReactNode;
  /** What's under the fields. Left out when nothing is. */
  actions?: ReactNode;
  onClose?: () => void;
};

/** What's in the panel that changes a vendor. Nothing is saved here. */
export const EditForm = ({ contacts, actions, onClose = () => undefined }: EditFormProps) => (
  <SidePanelForm
    onSubmit={onClose}
    footer={
      <OverlayFooter>
        <Button variant="default" onClick={onClose}>
          Cancel
        </Button>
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
    {contacts}
    {actions}
  </SidePanelForm>
);

/** The panel on its own in the page, as wide as in the app, so what's around it can be compared. */
export const EditPanel = (props: EditFormProps) => (
  <Container size={712} w="100%" px="md" py="lg">
    <div className={classes.panel}>
      <div className={classes.header}>
        <Text fw={600}>Edit {VENDOR.name}</Text>
        <CloseButton aria-label="Close" />
      </div>
      <EditForm {...props} />
    </div>
  </Container>
);

const VENDOR = findVendor(LIFTS_ID);
