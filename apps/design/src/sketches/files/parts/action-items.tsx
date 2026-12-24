import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { Badge } from "@graffiti/ui/Badge";
import type { BadgeTone } from "@graffiti/ui/Badge";
import { Section } from "@graffiti/ui/Section";
import { Stack, Text, UnstyledButton } from "@mantine/core";
import { CircleIcon } from "@phosphor-icons/react";
import { useState } from "react";
import type { ReactNode } from "react";

import { ACTION_KINDS, getActionKind, getDaysLeft } from "./estate-files";
import type { ActionKind, EstateFile } from "./estate-files";
import { FileMenu } from "./file-actions";
import type { FileAction } from "./file-actions";
import { FileTiles, FirstPage } from "./file-tile";
import { formatDay } from "./filed-contracts";

import classes from "./action-items.module.css";

/** One row, a group for each kind, a list of things to do, or a pile for each kind. */
export type ActionItemsLayout = "row" | "kinds" | "tasks" | "piles";

type ActionItemsProps = {
  layout: ActionItemsLayout;
  /** Only files that need something, in the order they show. */
  files: ReadonlyArray<EstateFile>;
  /** A file as a bare page, with this under its name. */
  renderTile: (file: EstateFile, about: ReactNode) => ReactNode;
  onOpen: (id: string) => void;
  onAction: (action: FileAction, file: EstateFile) => void;
};

/** The files that need something from you, over all the others. */
export const ActionItems = ({ layout, files, renderTile, onOpen, onAction }: ActionItemsProps) => {
  const [openKind, setOpenKind] = useState<ActionKind | null>(null);

  const groups = ACTION_KINDS.map((kind) => ({
    kind,
    files: files.filter((file) => getActionKind(file) === kind),
  })).filter((group) => group.files.length > 0);

  if (layout === "kinds") {
    return (
      <div className={classes.kinds}>
        {groups.map((group) => (
          <Section key={group.kind} title={KINDS[group.kind].title}>
            <div className={classes.group}>
              {group.files.map((file) => renderTile(file, <Detail file={file} />))}
            </div>
          </Section>
        ))}
      </div>
    );
  }

  if (layout === "tasks") {
    return (
      <Section title="Action items" count={files.length}>
        <ul className={classes.tasks}>
          {files.map((file) => (
            <TaskRow
              key={file.id}
              file={file}
              onOpen={() => onOpen(file.id)}
              onAction={(action) => onAction(action, file)}
            />
          ))}
        </ul>
      </Section>
    );
  }

  if (layout === "piles") {
    const opened = groups.find(({ kind, files: held }) => kind === openKind && held.length > 1);

    return (
      <Stack component="section" aria-label="Action items" gap="md">
        <div className={classes.piles}>
          {groups.map(({ kind, files: held }) => {
            const [first] = held;
            const isPile = held.length > 1;

            return (
              <UnstyledButton
                key={kind}
                className={classes.pile}
                data-opens-file={isPile ? undefined : true}
                aria-expanded={isPile ? opened?.kind === kind : undefined}
                onClick={() => {
                  if (!isPile && first) {
                    onOpen(first.id);

                    return;
                  }

                  setOpenKind(openKind === kind ? null : kind);
                }}
              >
                <span className={classes.sheets} aria-hidden="true">
                  {held.slice(0, 3).map((file) => (
                    <span key={file.id} className={classes.sheet}>
                      <FirstPage file={file} />
                    </span>
                  ))}
                </span>
                <span className={classes.label}>
                  <Text component="span" size="sm" fw={500} truncate>
                    {KINDS[kind].title}
                  </Text>
                  <Text component="span" size="xs" c="dimmed" lineClamp={2}>
                    {isPile ? `${held.length} files` : first?.name}
                  </Text>
                </span>
              </UnstyledButton>
            );
          })}
        </div>
        {opened && (
          <FileTiles size="bare">
            {opened.files.map((file) => renderTile(file, <Detail file={file} />))}
          </FileTiles>
        )}
      </Stack>
    );
  }

  return (
    <Section title="Action items">
      <FileTiles size="bare">
        {files.map((file) =>
          renderTile(file, <KindBadge kind={getActionKind(file) ?? "sign"} file={file} />),
        )}
      </FileTiles>
    </Section>
  );
};

const TaskRow = ({
  file,
  onOpen,
  onAction,
}: {
  file: EstateFile;
  onOpen: () => void;
  onAction: (action: FileAction) => void;
}) => (
  <li data-opens-file className={classes.task}>
    <CircleIcon size={18} className={classes.circle} />
    <span className={classes.thumbnail} aria-hidden="true">
      <FirstPage file={file} />
    </span>
    <div className={classes.about}>
      <UnstyledButton className={classes.open} onClick={onOpen}>
        {KINDS[getActionKind(file) ?? "sign"].verb} {file.name}
      </UnstyledButton>
      <Text size="xs" c="dimmed" truncate>
        {getReason(file)}
      </Text>
    </div>
    <Text
      size="xs"
      className={classes.when}
      data-deadline={getActionKind(file) === "ending" || undefined}
    >
      {getWhen(file)}
    </Text>
    <span className={classes.menu}>
      <FileMenu file={file} size="sm" onAction={onAction} />
    </span>
  </li>
);

/** Why it's on the list, in a few words. */
const getReason = (file: EstateFile) => {
  const refuser = file.signing?.signers.find(({ state }) => state === "refused");

  switch (getActionKind(file)) {
    case "refused":
      return `${refuser?.name ?? "Someone"} refused: ${file.signing?.reason ?? "no reason given"}`;
    case "ending":
      return `Ends ${formatDay(file.endsOn)}`;
    case "draft":
      return "Nobody has been asked to sign yet";
    default:
      return `From ${file.vendor ?? file.addedBy}`;
  }
};

const KindBadge = ({ kind, file }: { kind: ActionKind; file: EstateFile }) => (
  <div>
    <Badge tone={KINDS[kind].tone} size="xs">
      {kind === "ending" ? getDaysLeftLabel(file) : KINDS[kind].badge}
    </Badge>
  </div>
);

/** When it began to need something, where a heading already says what. */
const Detail = ({ file }: { file: EstateFile }) => (
  <Text size="xs" c="dimmed" truncate>
    {getWhen(file)}
  </Text>
);

const getWhen = (file: EstateFile) =>
  getActionKind(file) === "ending"
    ? getDaysLeftLabel(file)
    : `Added ${formatShortDay(file.addedOn)}`;

const formatShortDay = (day: string) =>
  formatDate(new Date(day), { month: "short", day: "numeric", timeZone: "UTC" });

const getDaysLeftLabel = (file: EstateFile) => {
  const days = getDaysLeft(file);

  if (days === 0) {
    return "Ends today";
  }

  return days === 1 ? "1 day left" : `${days} days left`;
};

const KINDS: Record<
  ActionKind,
  {
    title: string;
    badge: string;
    tone: BadgeTone;
    /** What to do, before the file's name. */
    verb: string;
  }
> = {
  sign: { title: "To sign", badge: "To sign", tone: "warning", verb: "Sign" },
  refused: {
    title: "Refused",
    badge: "Refused",
    tone: "danger",
    verb: "Revise",
  },
  ending: { title: "Ending soon", badge: "Ending soon", tone: "info", verb: "Renew" },
  draft: {
    title: "Drafts",
    badge: "Draft",
    tone: "neutral",
    verb: "Finish",
  },
};
