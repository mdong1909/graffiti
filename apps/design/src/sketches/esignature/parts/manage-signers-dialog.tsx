import { RecipientRole } from "@graffiti/shared/records/enums.ts";
import { parseOneOf } from "@graffiti/shared/utils/one-of.ts";
import { normalizeGroupedSigningOrders } from "@graffiti/shared/utils/recipient-groups.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { RecipientRoleSelect } from "@graffiti/ui/signing/RecipientRoleSelect";
import { SignerList } from "@graffiti/ui/signing/SignerList";
import { SignerRow } from "@graffiti/ui/signing/SignerRow";
import { Button, Checkbox, Group, Stack, TextInput } from "@mantine/core";
import { PlusIcon, UsersIcon } from "@phosphor-icons/react";

import type { Signer } from "./signing-draft";
import { createSigner } from "./use-signing-draft";
import type { SigningDraft } from "./use-signing-draft";

type ManageSignersDialogProps = {
  opened: boolean;
  onClose: () => void;
  draft: SigningDraft;
};

/** The app also suggests people while typing. */
export const ManageSignersDialog = ({ opened, onClose, draft }: ManageSignersDialogProps) => {
  const { signers, saveSigners, isInOrder, setIsInOrder } = draft;

  const rows = signers.map(({ id, ...signer }) => ({ ...signer, formId: id }));

  const save = (next: typeof rows) =>
    saveSigners(
      normalizeGroupedSigningOrders(next).map(({ formId, ...signer }) => ({
        ...signer,
        id: formId,
      })),
    );

  const update = (formId: string, changes: Partial<Signer>) =>
    save(rows.map((row) => (row.formId === formId ? { ...row, ...changes } : row)));

  const add = (changes: Partial<Signer> = {}) => {
    const { id, ...signer } = createSigner(signers);

    save([...rows, { ...signer, ...changes, formId: id }]);
  };

  return (
    <Dialog
      opened={opened}
      onClose={onClose}
      size="lg"
      icon={UsersIcon}
      title="Manage signers"
      description="Who signs, and who only gets a copy once it’s signed."
      note="Removing a signer removes their fields."
      onSubmit={(event) => {
        event.preventDefault();
        onClose();
      }}
      footer={<Button type="submit">Done</Button>}
    >
      <FormSection>
        <Stack gap="sm">
          <SignerList
            signers={rows}
            isInOrder={isInOrder}
            onMove={(move) => save(move(rows))}
            renderSigner={({ formId, email, name, role }, drag) => {
              const index = rows.findIndex((row) => row.formId === formId);

              return (
                <SignerRow
                  handleProps={drag?.handleProps}
                  email={
                    <TextInput
                      type="email"
                      aria-label="Email"
                      placeholder="Email"
                      value={email}
                      disabled={drag?.isDragging}
                      onChange={(event) => update(formId, { email: event.currentTarget.value })}
                    />
                  }
                  name={
                    <TextInput
                      aria-label="Name"
                      placeholder={`Recipient ${index + 1}`}
                      value={name}
                      disabled={drag?.isDragging}
                      onChange={(event) => update(formId, { name: event.currentTarget.value })}
                    />
                  }
                  role={
                    <RecipientRoleSelect
                      value={role}
                      onValueChange={(value) =>
                        update(formId, { role: parseOneOf(Object.values(RecipientRole), value) })
                      }
                    />
                  }
                  removeLabel={`Remove signer ${index + 1}`}
                  isRemoveDisabled={rows.length === 1}
                  onRemove={() => save(rows.filter((row) => row.formId !== formId))}
                />
              );
            }}
          />

          <Group justify="space-between" gap="sm">
            <Group gap="xs">
              <Button
                variant="default"
                size="xs"
                leftSection={<PlusIcon size={14} />}
                onClick={() => add()}
              >
                Add signer
              </Button>
              <Button
                variant="default"
                size="xs"
                disabled={signers.some(({ email }) => email === MYSELF.email)}
                onClick={() => add(MYSELF)}
              >
                Add myself
              </Button>
            </Group>
            <Checkbox
              label="Sign in this order"
              checked={isInOrder}
              onChange={(event) => setIsInOrder(event.currentTarget.checked)}
            />
          </Group>
        </Stack>
      </FormSection>
    </Dialog>
  );
};

const MYSELF = { name: "Mo Mockup", email: "mo@example.com" };
