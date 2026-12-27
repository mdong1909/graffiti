import { CopyButton } from "@graffiti/ui/CopyButton";
import {
  ActionIcon,
  Button,
  Container,
  Group,
  NativeSelect,
  SegmentedControl,
  Text,
  Textarea,
  Title,
  UnstyledButton,
} from "@mantine/core";
import { useLocalStorage, useMediaQuery } from "@mantine/hooks";
import {
  ArrowsHorizontalIcon,
  CaretLeftIcon,
  CaretRightIcon,
  ColumnsIcon,
  ChatTextIcon,
  DownloadSimpleIcon,
  DesktopIcon,
  DeviceMobileIcon,
  FrameCornersIcon,
  MagnifyingGlassPlusIcon,
  MagnifyingGlassMinusIcon,
} from "@phosphor-icons/react";
import { useState } from "react";
import type { CSSProperties } from "react";

import { formatFlowComments, getFlowPictureSrc } from "../../flows/user-flow";
import type { FlowDevice, FlowComments } from "../../flows/user-flow";
import type { SketchInfo } from "../sketch";

import classes from "./changes.module.css";

export const sketch: SketchInfo = {
  title: "Tender changes",
  summary: "Slide between the original and revised tender screens.",
  tradeOff:
    "Each comparison represents a distinct change. Dates and sample data vary between runs.",
  status: "mirror",
  hasOwnShell: true,
  order: 20,
};

export const Sketch = () => {
  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState<FlowDevice>();
  const narrow = useMediaQuery("(max-width: 48em)");
  const device = chosen ?? (narrow ? "phone" : "desktop");
  const change = changes[index];
  const [comments, setComments] = useLocalStorage<FlowComments>({
    key: "flow-comments-tender-changes",
    defaultValue: {},
  });
  const [isWriting, setIsWriting] = useState(false);
  const count = changes.filter(({ after }) => comments[after]?.trim()).length;
  const feedback = formatFlowComments(reviewFlow, comments);
  const [full, setFull] = useState(false);
  const go = (next: number) => setIndex((next + changes.length) % changes.length);

  return (
    <Container size={1210} className={classes.page}>
      <Group justify="space-between" className={classes.header}>
        <Group gap="xs">
          <span className={classes.mark}>
            <ColumnsIcon size={20} weight="fill" />
          </span>
          <Title order={1} size="h3">
            Tender changes
          </Title>
        </Group>
        <SegmentedControl<FlowDevice>
          aria-label="Screenshot size"
          size="sm"
          value={device}
          onChange={setChosen}
          data={[
            {
              value: "desktop",
              label: (
                <Group gap={6} wrap="nowrap">
                  <DesktopIcon size={16} />
                  Desktop
                </Group>
              ),
            },
            {
              value: "phone",
              label: (
                <Group gap={6} wrap="nowrap">
                  <DeviceMobileIcon size={16} />
                  Phone
                </Group>
              ),
            },
          ]}
        />
      </Group>
      <div className={classes.layout}>
        <nav className={classes.index} aria-label="Changed screens">
          {["Creator", "Tenderer"].map((role) => (
            <div key={role}>
              <Text className={classes.eyebrow}>{role}</Text>
              {changes.map(
                (item, i) =>
                  item.role === role && (
                    <UnstyledButton
                      key={item.after}
                      className={classes.item}
                      aria-current={index === i ? "step" : undefined}
                      onClick={() => go(i)}
                    >
                      <span>{number(i)}</span>
                      {item.title}
                      {comments[item.after]?.trim() && (
                        <ChatTextIcon size={16} weight="fill" aria-label="Has comment" />
                      )}
                    </UnstyledButton>
                  ),
              )}
            </div>
          ))}
        </nav>
        <section className={classes.review}>
          <NativeSelect
            className={classes.mobileIndex}
            aria-label="Changed screen"
            value={String(index)}
            onChange={(event) => go(Number(event.currentTarget.value))}
            data={changes.map((item, i) => ({
              value: String(i),
              label: `${number(i)} · ${item.role} / ${item.title}${comments[item.after]?.trim() ? " · Commented" : ""}`,
            }))}
          />
          <Group justify="space-between" wrap="nowrap" gap="xs">
            <div aria-live="polite">
              <Text className={classes.eyebrow}>
                {change.role} · {number(index)} / {changes.length}
              </Text>
              <Title order={2} size="h3">
                {change.title}
              </Title>
            </div>
            <Group gap={6} wrap="nowrap">
              <ActionIcon
                variant="default"
                size="lg"
                aria-label="Previous change"
                onClick={() => go(index - 1)}
              >
                <CaretLeftIcon size={18} />
              </ActionIcon>
              <ActionIcon
                variant="default"
                size="lg"
                aria-label="Next change"
                onClick={() => go(index + 1)}
              >
                <CaretRightIcon size={18} />
              </ActionIcon>
            </Group>
          </Group>
          <Text size="sm" className={classes.explanation}>
            {change.detail}
          </Text>
          <Group gap="xs" mb="xs" justify="space-between">
            <Button
              size="compact-sm"
              variant="default"
              aria-expanded={isWriting}
              leftSection={<ChatTextIcon size={14} />}
              onClick={() => setIsWriting(!isWriting)}
            >
              {isWriting
                ? "Hide comment"
                : comments[change.after]?.trim()
                  ? "Edit comment"
                  : "Add comment"}
            </Button>
            {feedback && (
              <Group gap="xs">
                <Text size="xs" c="dimmed">
                  {count} {count === 1 ? "comment" : "comments"}
                </Text>
                <CopyButton size="xs" withText label="Copy all" value={feedback} />
                <Button
                  component="a"
                  size="compact-sm"
                  variant="default"
                  leftSection={<DownloadSimpleIcon size={14} />}
                  href={`data:text/plain;charset=utf-8,${encodeURIComponent(feedback)}`}
                  download="tender-comments.txt"
                >
                  Download
                </Button>
              </Group>
            )}
          </Group>
          {isWriting && (
            <Textarea
              mb="sm"
              label={`Comment on ${change.title}`}
              description="Saved in this browser only. Copy or download your comments before the review ends."
              placeholder="What would you change?"
              autosize
              minRows={2}
              maxRows={7}
              value={comments[change.after] ?? ""}
              onChange={(event) => {
                const value = event.currentTarget.value;
                setComments((current) => ({ ...current, [change.after]: value }));
              }}
            />
          )}
          <Comparison
            key={change.after}
            change={change}
            device={device}
            full={full}
            toggle={() => setFull(!full)}
          />
        </section>
      </div>
    </Container>
  );
};

const Comparison = ({
  change,
  device,
  full,
  toggle,
}: {
  change: (typeof changes)[number];
  device: FlowDevice;
  full: boolean;
  toggle: () => void;
}) => {
  const [large, setLarge] = useState(false);
  const [split, setSplit] = useState(50);
  const position: CSSProperties & { "--split": string } = { "--split": `${split}%` };
  const focused = device === "desktop" && !full;
  return (
    <div className={classes.stage}>
      <Group justify="space-between" wrap="nowrap" gap={4} className={classes.tools}>
        <Group gap={2} wrap="nowrap">
          <Button
            size="compact-sm"
            variant={split === 100 ? "filled" : "subtle"}
            onClick={() => setSplit(100)}
          >
            Before
          </Button>
          <Button
            size="compact-sm"
            variant={split > 0 && split < 100 ? "filled" : "subtle"}
            onClick={() => setSplit(50)}
          >
            Split
          </Button>
          <Button
            size="compact-sm"
            variant={split === 0 ? "filled" : "subtle"}
            onClick={() => setSplit(0)}
          >
            After
          </Button>
        </Group>
        <Group wrap="nowrap" gap={4}>
          {device === "desktop" && (
            <Button
              size="compact-sm"
              variant="default"
              leftSection={
                focused ? <FrameCornersIcon size={14} /> : <MagnifyingGlassPlusIcon size={14} />
              }
              onClick={toggle}
            >
              {focused ? "Full view" : "Focus"}
            </Button>
          )}
          <ActionIcon
            variant="default"
            aria-label={large ? "Fit comparison" : "Enlarge comparison"}
            onClick={() => setLarge(!large)}
          >
            {large ? <MagnifyingGlassMinusIcon size={18} /> : <MagnifyingGlassPlusIcon size={18} />}
          </ActionIcon>
        </Group>
      </Group>
      <div data-large={large} className={classes.canvas} data-mode={focused ? "focus" : device}>
        <div className={classes.frame} style={position}>
          <img
            alt={`After — ${change.title}`}
            src={getFlowPictureSrc("tender", change.after, device)}
            data-center={
              change.role === "Tenderer" || ["resend", "restore-access"].includes(change.after)
            }
          />
          <img
            alt={`Before — ${change.title}`}
            src={getFlowPictureSrc("tender-before", change.before, device)}
            data-center={change.role === "Tenderer"}
            className={classes.before}
          />
          <div className={classes.divider} hidden={split === 0 || split === 100}>
            <span>
              <ArrowsHorizontalIcon size={18} weight="bold" />
            </span>
          </div>
          <input
            aria-label="Reveal original screen"
            aria-valuetext={`${split}% before, ${100 - split}% after`}
            type="range"
            min={0}
            max={100}
            value={split}
            onChange={(event) => setSplit(event.currentTarget.valueAsNumber)}
          />
        </div>
      </div>
      <Text size="xs" ta="center" c="dimmed" py="xs">
        Drag to compare · Before on the left, after on the right
      </Text>
    </div>
  );
};

const number = (index: number) => String(index + 1).padStart(2, "0");

const changes = [
  {
    role: "Creator",
    title: "Review before opening",
    before: "new-tender-filled",
    after: "review-tender",
    detail:
      "Opening used to email everyone immediately. Now you can check the scope, deadline and addresses, then go back to edit.",
  },
  {
    role: "Creator",
    title: "Write the brief",
    before: "new-tender",
    after: "new-tender",
    detail:
      "The form suggests what vendors need to price the work and explains when invitations go out.",
  },
  {
    role: "Creator",
    title: "Vendor status",
    before: "tender-sealed",
    after: "tender-sealed",
    detail:
      "The summary shows how many vendors have bid. Vendors who already bid no longer have a Resend button.",
  },
  {
    role: "Creator",
    title: "Restore vendor access",
    before: "tender-sealed",
    after: "restore-access",
    detail:
      "If a bidder loses their link, open their row menu and choose Restore vendor access. Confirm the original email address before replacing the link.",
  },
  {
    role: "Creator",
    title: "Resend an invitation",
    before: "tender-sealed",
    after: "resend",
    detail:
      "Resend used to invalidate the old link immediately. The new confirmation shows the recipient and explains what happens to an existing bid.",
  },
  {
    role: "Tenderer",
    title: "Choose PDFs",
    before: "bid-page",
    after: "bid-page",
    detail:
      "Choose up to 70 MB of PDFs at once. They combine into one document on your device before you send it.",
  },
  {
    role: "Tenderer",
    title: "Check the company",
    before: "bid-uen",
    after: "bid-uen",
    detail:
      "Paste a UEN with spaces or lowercase letters. The form cleans it up, checks ACRA and shows the company before you send anything.",
  },
  {
    role: "Tenderer",
    title: "Fix a rejected file",
    before: "bid-refused",
    after: "bid-refused",
    detail:
      "The original message appears as soon as you choose an unsupported file, before any upload.",
  },
  {
    role: "Tenderer",
    title: "Check before sending",
    before: "bid-sent",
    after: "bid-review",
    detail:
      "Check the merge order and preview the combined PDF. Send bid submits the PDF and UEN together.",
  },
  {
    role: "Tenderer",
    title: "Verify receipt",
    before: "bid-sent",
    after: "bid-sent",
    detail:
      "The receipt shows the submitted company and UEN. A small Replace bid link opens the file picker.",
  },
  {
    role: "Tenderer",
    title: "Replace a bid",
    before: "bid-sent",
    after: "bid-replace",
    detail:
      "Review the saved UEN or correct it with the new PDF. Only Replace bid changes what’s on file.",
  },
];

const reviewFlow = {
  title: "Tender changes",
  slug: "tender-changes",
  stages: ["Creator", "Tenderer"].map((role) => ({
    title: role,
    description: "",
    screens: changes.flatMap((item, index) =>
      item.role === role
        ? [{ file: item.after, label: `${role} · ${number(index)} ${item.title}` }]
        : [],
    ),
  })),
};
