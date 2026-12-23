import { TipPopover } from "@graffiti/ui/TipPopover";
import { UnstyledButton } from "@mantine/core";
import { CheckIcon, CopyIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";
import { DateTime } from "luxon";
import { useMemo, useState } from "react";

import classes from "./local-time.module.css";

export type LocalTimeProps = {
  date: Date | string;
  className?: string;
};

export const LocalTime = ({ date, className }: LocalTimeProps) => {
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const dt = useMemo(() => DateTime.fromJSDate(new Date(date)), [date]);

  const relative = dt.toRelative() ?? "";
  const local = dt.toFormat("yyyy-MM-dd HH:mm:ss ZZZZ");
  const utc = dt.toUTC().toFormat("yyyy-MM-dd HH:mm:ss") + " UTC";
  const unix = Math.floor(dt.toSeconds()).toString();

  const onCopy = async (label: string, value: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedField(label);
    setTimeout(() => setCopiedField(null), 1500);
  };

  return (
    <TipPopover
      variant="card"
      content={
        <div className={classes.rows}>
          <TimeRow
            label="Local"
            value={local}
            isCopied={copiedField === "Local"}
            onCopy={() => void onCopy("Local", local)}
          />
          <TimeRow
            label="UTC"
            value={utc}
            isCopied={copiedField === "UTC"}
            onCopy={() => void onCopy("UTC", utc)}
          />
          <TimeRow
            label="Unix"
            value={unix}
            isCopied={copiedField === "Unix"}
            onCopy={() => void onCopy("Unix", unix)}
          />
        </div>
      }
    >
      <UnstyledButton className={clsx(classes.trigger, className)}>{relative}</UnstyledButton>
    </TipPopover>
  );
};

type TimeRowProps = {
  label: string;
  value: string;
  isCopied: boolean;
  onCopy: () => void;
};

const TimeRow = ({ label, value, isCopied, onCopy }: TimeRowProps) => (
  <div className={classes.row}>
    <div>
      <span className={classes.label}>{label}: </span>
      <span className={classes.value}>{value}</span>
    </div>

    <button type="button" className={classes.copy} onClick={onCopy}>
      {isCopied ? <CheckIcon size={12} weight="bold" /> : <CopyIcon size={12} weight="bold" />}
    </button>
  </div>
);
