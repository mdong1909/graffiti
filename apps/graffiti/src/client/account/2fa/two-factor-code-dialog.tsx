import { Button } from "@graffiti/ui/primitives/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@graffiti/ui/primitives/dialog";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@graffiti/ui/primitives/form/form";
import { Input } from "@graffiti/ui/primitives/input";
import { PinInput, PinInputGroup, PinInputSlot } from "@graffiti/ui/primitives/pin-input";
import { Fieldset } from "@mantine/core";
import type React from "react";
import { useState } from "react";
import { useFormContext } from "react-hook-form";
import type { FieldValues, Path } from "react-hook-form";
import { z } from "zod";

import formClasses from "../../ui/form.module.css";

/**
 * Schema for forms that accept a two factor code. Compose with `.extend()` or `.merge()`.
 */
export const ZTwoFactorCodeFieldSchema = z.object({
  totpCode: z.string().trim().optional(),
  backupCode: z.string().trim().optional(),
});

export type TTwoFactorCodeFieldSchema = z.infer<typeof ZTwoFactorCodeFieldSchema>;

export const hasTwoFactorCode = (data: TTwoFactorCodeFieldSchema) =>
  !!data.totpCode || !!data.backupCode;

type TwoFactorMethod = "totp" | "backup";

export type TwoFactorCodeDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isSubmitting?: boolean;
  submitLabel: React.ReactNode;

  /**
   * Called when the user submits the code. Typically the parent form's submit handler.
   */
  onSubmit: () => void;
};

/**
 * Collects a TOTP or backup code on top of an existing form, mirroring the
 * sign in and disable 2FA dialogs.
 *
 * Must be rendered inside a `<Form>` whose values include `totpCode` and `backupCode`.
 */
export const TwoFactorCodeDialog = <T extends FieldValues & TTwoFactorCodeFieldSchema>({
  open,
  onOpenChange,
  isSubmitting,
  submitLabel,
  onSubmit,
}: TwoFactorCodeDialogProps) => {
  const form = useFormContext<T>();

  const [method, setMethod] = useState<TwoFactorMethod>("totp");

  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- T is constrained to include the two-factor fields; react-hook-form cannot resolve paths through a generic.
  const totpCodeName = "totpCode" as Path<T>;
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- T is constrained to include the two-factor fields; react-hook-form cannot resolve paths through a generic.
  const backupCodeName = "backupCode" as Path<T>;

  const onToggleMethod = () => {
    form.resetField(totpCodeName);
    form.resetField(backupCodeName);

    setMethod((current) => (current === "totp" ? "backup" : "totp"));
  };

  const handleOpenChange = (value: boolean) => {
    if (isSubmitting) {
      return;
    }

    if (!value) {
      form.resetField(totpCodeName);
      form.resetField(backupCodeName);
      setMethod("totp");
    }

    onOpenChange(value);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Two-Factor Authentication</DialogTitle>

          <DialogDescription>
            {method === "totp" ? (
              <>Enter the code from your authenticator app to continue.</>
            ) : (
              <>Enter one of your backup codes to continue.</>
            )}
          </DialogDescription>
        </DialogHeader>

        <Fieldset variant="unstyled" disabled={isSubmitting}>
          {method === "totp" && (
            <FormField
              control={form.control}
              name={totpCodeName}
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <PinInput {...field} value={field.value ?? ""} maxLength={6} autoFocus>
                      {Array(6)
                        .fill(null)
                        .map((_, i) => (
                          <PinInputGroup key={i}>
                            <PinInputSlot index={i} />
                          </PinInputGroup>
                        ))}
                    </PinInput>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}

          {method === "backup" && (
            <FormField
              control={form.control}
              name={backupCodeName}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Backup Code</FormLabel>
                  <FormControl>
                    <Input
                      type="text"
                      autoComplete="off"
                      autoFocus
                      {...field}
                      value={field.value ?? ""}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}

          <DialogFooter className={formClasses.spaceAbove}>
            <Button type="button" variant="secondary" onClick={onToggleMethod}>
              {method === "totp" ? <>Use Backup Code</> : <>Use Authenticator</>}
            </Button>

            <Button type="button" loading={isSubmitting} onClick={onSubmit}>
              {submitLabel}
            </Button>
          </DialogFooter>
        </Fieldset>
      </DialogContent>
    </Dialog>
  );
};
