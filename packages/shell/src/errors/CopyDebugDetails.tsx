import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Tooltip } from "@mantine/core";
import { Check, Copy } from "@phosphor-icons/react";
import { useEffect, useState } from "react";

/**
 * Copies an error's debug details, which may need a fetch first, and says so for a moment. `xs`
 * on a page's error screen, `compact-xs` on a section's.
 */
export function CopyDebugDetails({
  text,
  size = "xs",
}: {
  text: () => Promise<string>;
  size?: "xs" | "compact-xs" | undefined;
}) {
  const [copied, setCopied] = useState(false);
  const copy = usePendingAction(
    async () => {
      await navigator.clipboard.writeText(await text());
      setCopied(true);
    },
    { failure: "Couldn’t copy. Select the details and copy them yourself." },
  );
  useEffect(() => {
    if (!copied) {
      return;
    }
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  const iconSize = size === "xs" ? 14 : 12;
  return (
    <Tooltip label={copy.error} disabled={!copy.error}>
      <LoadingButton
        size={size}
        variant={size === "xs" ? "default" : "subtle"}
        {...(size !== "xs" && { color: "gray" })}
        onClick={() => copy.run()}
        loading={copy.pending}
        loadingLabel="Copying…"
        leftSection={
          copied ? <Check size={iconSize} weight="bold" /> : <Copy size={iconSize} weight="bold" />
        }
      >
        {copied ? "Copied" : "Copy debug details"}
      </LoadingButton>
    </Tooltip>
  );
}
