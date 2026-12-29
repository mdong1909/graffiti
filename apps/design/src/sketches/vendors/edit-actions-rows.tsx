import { ConfirmModal } from "@graffiti/ui/ConfirmModal";
import { FormSection } from "@graffiti/ui/FormSection";
import { Section } from "@graffiti/ui/Section";
import { SettingsRow } from "@graffiti/ui/SettingsRow";
import { Button } from "@mantine/core";
import { useState } from "react";

import type { SketchInfo } from "../sketch";
import { ContactFieldsList } from "./parts/contact-fields-list";
import { EditPanel } from "./parts/edit-panel";

export const sketch: SketchInfo = {
  title: "All in the panel",
  summary:
    "Everything the app can do to a vendor today, under the fields, each with a line on what it does. One that can’t be done yet stays there and says why. Only the actions that take something away are red.",
  tradeOff:
    "The panel is longer, and inviting and projects are both here and on the page. Unsaved changes have to be saved before most of these.",
  status: "proposed",
  alternativesFor: "Edit panel: actions",
  order: 41,
};

export const Sketch = () => <EditPanel contacts={<ContactFieldsList />} actions={<Actions />} />;

const Actions = () => {
  const [isEnding, setIsEnding] = useState(false);

  return (
    <FormSection title="Actions" divider>
      <Section card>
        <SettingsRow
          label="Invite people"
          description="They get an email with a link to use the app."
          actions={
            <Button variant="default" size="xs">
              Invite…
            </Button>
          }
        />
        <SettingsRow
          label="Add to a project"
          description="Its people see every issue in it."
          actions={
            <Button variant="default" size="xs">
              Add…
            </Button>
          }
        />
        <SettingsRow
          label="Merge with another vendor"
          description="For a company that’s listed twice."
          actions={
            <Button variant="default" size="xs">
              Merge…
            </Button>
          }
        />
        <SettingsRow
          tone="danger"
          label="End everyone’s access"
          description="Signs out 1 person and takes it off 2 projects."
          actions={
            <Button variant="light" color="red" size="xs" onClick={() => setIsEnding(true)}>
              End access…
            </Button>
          }
        />
        <SettingsRow
          tone="danger"
          label="Delete"
          description="Contracts, issues and files link to it, so it can’t be deleted."
          actions={
            <Button variant="default" size="xs" disabled>
              Delete…
            </Button>
          }
        />
      </Section>
      <ConfirmModal
        opened={isEnding}
        onClose={() => setIsEnding(false)}
        title="End access for Up and Down Lifts Example?"
        action="End access"
        loadingLabel="Ending…"
        onConfirm={async () => await Promise.resolve(undefined)}
      >
        Everyone from it is signed out at once, and it comes off every project. What they wrote and
        uploaded stays.
      </ConfirmModal>
    </FormSection>
  );
};
