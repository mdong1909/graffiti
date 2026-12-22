import { CheckIcon, CopyIcon } from "@phosphor-icons/react";
import { DateTime } from "luxon";
import { useCallback, useMemo, useRef, useState } from "react";

import { cn } from "../../lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "../../primitives/popover";

import classes from "./local-time.module.css";

const HOVER_DELAY_MS = 500;

export type LocalTimeProps = {
  date: Date | string;
  className?: string;
};

export const LocalTime = ({ date, className }: LocalTimeProps) => {
  const [open, setOpen] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const hoverTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMouseOver = useRef(false);

  const dt = useMemo(() => DateTime.fromJSDate(new Date(date)), [date]);

  const relative = dt.toRelative() ?? "";
  const local = dt.toFormat("yyyy-MM-dd HH:mm:ss ZZZZ");
  const utc = dt.toUTC().toFormat("yyyy-MM-dd HH:mm:ss") + " UTC";
  const unix = Math.floor(dt.toSeconds()).toString();

  const onMouseEnter = useCallback(() => {
    isMouseOver.current = true;

    hoverTimeout.current = setTimeout(() => {
      if (isMouseOver.current) {
        setOpen(true);
      }
    }, HOVER_DELAY_MS);
  }, []);

  const onMouseLeave = useCallback(() => {
    isMouseOver.current = false;

    if (hoverTimeout.current) {
      clearTimeout(hoverTimeout.current);
      hoverTimeout.current = null;
    }

    setTimeout(() => {
      if (!isMouseOver.current) {
        setOpen(false);
      }
    }, 200);
  }, []);

  const onCopy = async (label: string, value: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedField(label);
    setTimeout(() => setCopiedField(null), 1500);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        className={cn(classes.trigger, className)}
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
      >
        {relative}
      </PopoverTrigger>

      <PopoverContent
        className={classes.content}
        align="start"
        onMouseEnter={() => {
          isMouseOver.current = true;
        }}
        onMouseLeave={onMouseLeave}
      >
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
      </PopoverContent>
    </Popover>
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
