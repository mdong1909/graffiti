import { tintText } from "@graffiti/shared/theme/color.ts";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import { ListHeader } from "@graffiti/ui/ListHeader";
import { PersonAvatar } from "@graffiti/ui/people/PersonAvatar";
import { ActionIcon, Paper, Tooltip } from "@mantine/core";
import {
  ArchiveIcon,
  BugIcon,
  CheckCircleIcon,
  ChecksIcon,
  CircleIcon,
  ClockIcon,
  HashIcon,
  LightbulbIcon,
  QuestionIcon,
  SquaresFourIcon,
  ThumbsUpIcon,
  TrayIcon,
  UsersIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useState } from "react";
import type { ReactNode } from "react";

import { Entry, Variant } from "../Reference.tsx";

/** The header of a list column, with its filters, chips, and search. */
export function ListHeaderEntry() {
  return (
    <Entry
      name="ListHeader"
      from="@graffiti/ui/ListHeader"
      purpose="The header of a list column (a SplitView’s listTop): its views on the left with their news counts, one filter button on the right, with search beside it on a phone, and a removable chip for everything applied. Whose, which kinds and sources, and the order go in the panel, which stays open while someone picks and is a sheet on phones."
      props={[
        ["views", "two to four, each with an icon, and a count only when it’s news"],
        ["filter", "its title, its choices, and onClear"],
        ["choices", "value as a list for any number, or a string with initial for exactly one"],
        [
          "search",
          "the app’s search page for this list’s things, linked on a phone, whose header has no search box",
        ],
        ["actions", "icon buttons for the whole list"],
      ]}
      insteadOf="a ToolHomeToolbar in a list column, which wraps to several rows there"
      wide
    >
      <Variant label="Three applied">
        <FeedbackDemo />
      </Variant>
      <Variant label="Nothing applied, with an action">
        <InboxDemo />
      </Variant>
      <Variant label="No filters, in a narrow column">
        <ChatDemo />
      </Variant>
    </Entry>
  );
}

function DemoColumn({ width, children }: { width: number; children: ReactNode }) {
  return (
    <Paper withBorder w={width} maw="100%" pb={48} style={{ overflow: "hidden" }}>
      {children}
    </Paper>
  );
}

function demoMark(Mark: Icon, color?: ToolColor) {
  return <Mark size={14} color={color ? tintText(color) : "currentColor"} />;
}

function FeedbackDemo() {
  const [view, setView] = useState<"open" | "closed">("open");
  const [sender, setSender] = useState("you");
  const [kinds, setKinds] = useState<Array<string>>(["bug"]);
  const [order, setOrder] = useState("votes");
  return (
    <DemoColumn width={400}>
      <ListHeader
        viewsLabel="Feedback"
        views={[
          {
            value: "open",
            label: "Open",
            icon: CircleIcon,
            count: 6,
            countLabel: "new",
            tone: "warning",
          },
          { value: "closed", label: "Closed", icon: CheckCircleIcon },
        ]}
        view={view}
        onView={setView}
        search={{ label: "Search feedback", href: "/search?in=feedback" }}
        filter={{
          title: "Filter feedback",
          onClear: () => {
            setSender("anyone");
            setKinds([]);
            setOrder("newest");
          },
          choices: [
            {
              title: "Sent by",
              value: sender,
              initial: "anyone",
              onChange: setSender,
              options: [
                { value: "anyone", label: "Anyone", mark: demoMark(UsersIcon) },
                {
                  value: "you",
                  label: "You",
                  chip: "Sent by you",
                  mark: <PersonAvatar person={{ id: null, name: "Namey McFakerson" }} size={16} />,
                  count: 3,
                },
              ],
            },
            {
              title: "Kind",
              value: kinds,
              onChange: setKinds,
              options: [
                {
                  value: "bug",
                  label: "Bug",
                  color: "red",
                  mark: demoMark(BugIcon, "red"),
                  count: 3,
                },
                {
                  value: "idea",
                  label: "Idea",
                  color: "yellow",
                  mark: demoMark(LightbulbIcon, "yellow"),
                  count: 4,
                },
                {
                  value: "question",
                  label: "Question",
                  color: "blue",
                  mark: demoMark(QuestionIcon, "blue"),
                  count: 1,
                },
              ],
            },
            {
              title: "Order",
              value: order,
              initial: "newest",
              onChange: setOrder,
              options: [
                { value: "newest", label: "Newest", mark: demoMark(ClockIcon) },
                { value: "votes", label: "Most votes", mark: demoMark(ThumbsUpIcon) },
              ],
            },
          ],
        }}
      />
    </DemoColumn>
  );
}

function InboxDemo() {
  const [view, setView] = useState<"inbox" | "archived">("inbox");
  const [tools, setTools] = useState<Array<string>>([]);
  return (
    <DemoColumn width={400}>
      <ListHeader
        viewsLabel="Notifications"
        views={[
          { value: "inbox", label: "Inbox", icon: TrayIcon, count: 3, countLabel: "unread" },
          { value: "archived", label: "Archived", icon: ArchiveIcon },
        ]}
        view={view}
        onView={setView}
        search={{ label: "Search the Inbox", href: "/search?in=inbox" }}
        filter={{
          title: "Filter the Inbox",
          onClear: () => setTools([]),
          choices: [
            {
              title: "Tool",
              value: tools,
              onChange: setTools,
              options: [
                {
                  value: "tickets",
                  label: "Tickets",
                  color: "blue",
                  mark: demoMark(BugIcon, "blue"),
                  count: 2,
                },
                {
                  value: "feedback",
                  label: "Feedback",
                  color: "orange",
                  mark: demoMark(LightbulbIcon, "orange"),
                  count: 1,
                },
              ],
            },
          ],
        }}
        actions={
          <Tooltip label="Mark all read">
            <ActionIcon variant="subtle" color="gray" aria-label="Mark all read">
              <ChecksIcon size={18} />
            </ActionIcon>
          </Tooltip>
        }
      />
    </DemoColumn>
  );
}

function ChatDemo() {
  const [view, setView] = useState<"all" | "spaces" | "people">("all");
  return (
    <DemoColumn width={280}>
      <ListHeader
        viewsLabel="Conversations"
        views={[
          { value: "all", label: "All", icon: SquaresFourIcon },
          { value: "spaces", label: "Spaces", icon: HashIcon },
          { value: "people", label: "People", icon: UsersIcon },
        ]}
        view={view}
        onView={setView}
        search={{ label: "Search messages", href: "/search?in=chat" }}
      />
    </DemoColumn>
  );
}
