import { useCopyToClipboard } from "@graffiti/lib/client-only/hooks/use-copy-to-clipboard";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import { useFlash } from "@graffiti/ui/primitives/use-flash";
import { ActionIcon, SimpleGrid, Stack } from "@mantine/core";
import { CheckIcon, CopyIcon } from "@phosphor-icons/react";
import { useState } from "react";

import classes from "./two-factor.module.css";

export type RecoveryCodeListProps = {
  recoveryCodes: Array<string>;
};

export const RecoveryCodeList = ({ recoveryCodes }: RecoveryCodeListProps) => {
  const [, copyToClipboard] = useCopyToClipboard();
  const copied = useFlash();

  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [hasCopyFailed, setHasCopyFailed] = useState(false);

  const onCopyRecoveryCodeClick = async (code: string) => {
    setHasCopyFailed(false);

    try {
      const result = await copyToClipboard(code);

      if (!result) {
        throw new Error("Unable to copy recovery code");
      }

      setCopiedCode(code);
      copied.flash();
    } catch {
      setHasCopyFailed(true);
    }
  };

  return (
    <Stack gap="xs">
      <SimpleGrid cols={2} spacing="md">
        {recoveryCodes.map((code) => {
          const isCopied = copied.isOn && copiedCode === code;

          return (
            <div key={code} className={classes.recoveryCode}>
              <span>{code}</span>

              <ActionIcon
                variant="subtle"
                color="gray"
                aria-label={isCopied ? "Recovery code copied" : "Copy recovery code"}
                className={classes.recoveryCodeCopy}
                onClick={() => void onCopyRecoveryCodeClick(code)}
              >
                {isCopied ? <CheckIcon size={20} /> : <CopyIcon size={20} />}
              </ActionIcon>
            </div>
          );
        })}
      </SimpleGrid>

      <ControlNote>
        {hasCopyFailed &&
          "We were unable to copy your recovery code to your clipboard. Please try again."}
      </ControlNote>
    </Stack>
  );
};
