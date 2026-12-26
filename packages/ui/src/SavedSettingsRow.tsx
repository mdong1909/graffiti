import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import { Button, Fieldset, Group, Stack } from "@mantine/core";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

import { ControlNote } from "./ControlNote.tsx";
import { LoadingButton } from "./LoadingButton.tsx";
import { SettingsRow } from "./SettingsRow.tsx";

type SavedSettingsRowProps<Value extends string | boolean | ReadonlyArray<string>> = {
  label: string;
  description?: ReactNode;
  value: Value;
  /** The value as the page says it: "Allowed", "No banner". */
  format?: (value: Value) => ReactNode;
  /** What Reset puts back. Leave it out for a value with no default, like a name. */
  standard?: Value;
  /** Who changed it and when. Shown while it differs from `standard`, which is named after it. */
  changed?: ReactNode;
  /** The control that changes it, labelled with the setting's name. */
  renderControl: (control: { value: Value; onChange: (value: Value) => void }) => ReactNode;
  /** Saves it and refreshes `value`. Answers with a message when it can't. */
  onSave: (value: Value) => Promise<PendingActionOutcome>;
  "data-testid"?: string;
};

/**
 * A `SettingsRow` that is changed and saved on its own: it says its value and who last changed it, and Change opens
 * its control under it. For a page of settings saved together, put their controls in the form and end it with a
 * `FormBar`. Not for use inside another form.
 */
export const SavedSettingsRow = <Value extends string | boolean | ReadonlyArray<string>>({
  label,
  description,
  value,
  format = String,
  standard,
  changed,
  renderControl,
  onSave,
  "data-testid": testId,
}: SavedSettingsRowProps<Value>) => {
  const [draft, setDraft] = useState<Value | null>(null);
  const form = useRef<HTMLFormElement>(null);

  const save = usePendingAction(async (next: Value) => {
    const problem = await onSave(next);

    if (!problem) {
      setDraft(null);
    }

    return problem;
  });

  const isEditing = draft !== null;
  const isChanged = standard !== undefined && !isSameValue(value, standard);

  // The button that was focused is gone once the editor opens.
  useEffect(() => {
    if (isEditing) {
      form.current?.querySelector<HTMLElement>("input, textarea")?.focus();
    }
  }, [isEditing]);

  const onOpen = () => {
    save.clearError();
    setDraft(value);
  };

  const error = save.error && <ControlNote>{save.error}</ControlNote>;

  return (
    <SettingsRow
      label={label}
      description={description}
      value={format(value)}
      tone={isChanged ? "info" : undefined}
      caption={
        isChanged && (
          <>
            {changed && <span>{changed}</span>}
            <span>Default: {format(standard)}.</span>
          </>
        )
      }
      actions={
        !isEditing && (
          <>
            {isChanged && (
              <LoadingButton
                variant="subtle"
                color="gray"
                size="xs"
                loading={save.pending}
                loadingLabel="Resetting…"
                aria-label={`Reset ${label}`}
                onClick={() => save.run(standard)}
              >
                Reset
              </LoadingButton>
            )}
            <Button
              variant="default"
              size="xs"
              disabled={save.pending}
              aria-label={`Change ${label}`}
              onClick={onOpen}
            >
              Change
            </Button>
          </>
        )
      }
      detail={
        isEditing ? (
          <form
            ref={form}
            onSubmit={(event) => {
              event.preventDefault();
              save.run(draft);
            }}
          >
            <Fieldset variant="unstyled" disabled={save.pending}>
              <Stack gap="md">
                {renderControl({
                  value: draft,
                  onChange: setDraft,
                })}
                <Group gap={8} justify="flex-end">
                  {error}
                  <Button
                    variant="default"
                    size="xs"
                    onClick={() => {
                      save.clearError();
                      setDraft(null);
                    }}
                  >
                    Cancel
                  </Button>
                  <LoadingButton
                    type="submit"
                    size="xs"
                    loading={save.pending}
                    loadingLabel="Saving…"
                    disabled={isSameValue(draft, value)}
                  >
                    Save
                  </LoadingButton>
                </Group>
              </Stack>
            </Fieldset>
          </form>
        ) : (
          error
        )
      }
      data-testid={testId}
    />
  );
};

const isSameValue = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
