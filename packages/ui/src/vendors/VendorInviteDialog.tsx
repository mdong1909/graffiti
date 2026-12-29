import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { ZContractorEmailSchema } from "@graffiti/shared/vendors/inputs.ts";
import type { VendorContact, VendorProject } from "@graffiti/shared/vendors/vendor.ts";
import { Button, Checkbox, Stack, Text, TextInput } from "@mantine/core";
import { UserPlusIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { Dialog } from "../Dialog.tsx";
import { FormSection } from "../FormSection.tsx";
import { LoadingButton } from "../LoadingButton.tsx";
import { Notice } from "../Notice.tsx";
import { formatIssueCount } from "./issue-count.ts";

type VendorInviteDialogProps = {
  vendorName: string;
  /** The ones with an email who aren't there yet. */
  contacts: ReadonlyArray<VendorContact>;
  /** The ones its people see already. */
  projects: ReadonlyArray<VendorProject>;
  /** The open ones it isn't on. */
  projectChoices: ReadonlyArray<VendorProject>;
  onInvite: (
    emails: ReadonlyArray<string>,
    projectIds: ReadonlyArray<string>,
  ) => Promise<PendingActionOutcome>;
  onClose: () => void;
};

export const VendorInviteDialog = ({
  vendorName,
  contacts,
  projects,
  projectChoices,
  onInvite,
  onClose,
}: VendorInviteDialogProps) => {
  const [picked, setPicked] = useState<ReadonlyArray<string>>([]);
  const [typed, setTyped] = useState("");
  const [projectIds, setProjectIds] = useState<ReadonlyArray<string>>([]);
  const issueCount = projectChoices
    .filter(({ id }) => projectIds.includes(id))
    .reduce((count, project) => count + project.issueCount, 0);

  const invite = usePendingAction(async () => {
    const emails = [...picked, ...(typed.trim() === "" ? [] : [typed])];

    if (emails.length === 0) {
      return "Pick someone, or type an email address.";
    }

    if (!emails.every((email) => ZContractorEmailSchema.safeParse(email).success)) {
      return "That isn’t an email address.";
    }

    const problem = await onInvite(emails, projectIds);

    if (!problem) {
      onClose();
    }

    return problem;
  });

  return (
    <Dialog
      opened
      onClose={onClose}
      icon={UserPlusIcon}
      title={`Invite people from ${vendorName}`}
      description="Each gets an email with a link that works for 7 days. They see only the issues in their projects or shared with them, and the files they upload."
      error={invite.error}
      footer={
        <>
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <LoadingButton type="submit" loading={invite.pending} loadingLabel="Inviting…">
            Invite
          </LoadingButton>
        </>
      }
      onSubmit={(event) => {
        event.preventDefault();
        invite.run();
      }}
    >
      {contacts.length > 0 && (
        <FormSection title="Contacts">
          <Checkbox.Group value={[...picked]} onChange={setPicked}>
            <Stack gap="sm">
              {contacts.map(({ id, name, email }) => (
                <Checkbox
                  key={id}
                  value={email}
                  label={name || email}
                  description={name === "" ? undefined : email}
                />
              ))}
            </Stack>
          </Checkbox.Group>
        </FormSection>
      )}
      <FormSection>
        <TextInput
          type="email"
          label={contacts.length > 0 ? "Someone else’s email" : "Email"}
          maxLength={254}
          value={typed}
          onChange={(event) => setTyped(event.currentTarget.value)}
        />
      </FormSection>
      {projects.length + projectChoices.length > 0 && (
        <FormSection title="Projects">
          {projects.length > 0 && (
            <Text size="sm" c="dimmed">
              {`They’ll see ${LIST.format(projects.map(({ name }) => name))}, as ${vendorName} is on ${projects.length === 1 ? "it" : "them"}.`}
            </Text>
          )}
          {projectChoices.length > 0 && (
            <Checkbox.Group value={[...projectIds]} onChange={setProjectIds}>
              <Stack gap="sm">
                {projectChoices.map((project) => (
                  <Checkbox
                    key={project.id}
                    value={project.id}
                    label={project.name}
                    description={formatIssueCount(project.issueCount)}
                  />
                ))}
              </Stack>
            </Checkbox.Group>
          )}
          {issueCount > 0 && (
            <Notice tone="warning">
              {`Everyone from ${vendorName} will see ${issueCount === 1 ? "the 1 issue" : `all ${issueCount} issues`} there, with every earlier comment and file.`}
            </Notice>
          )}
        </FormSection>
      )}
    </Dialog>
  );
};

const LIST = new Intl.ListFormat("en-US");
