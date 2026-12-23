import { Badge } from "@graffiti/ui/Badge";
import { Dialog } from "@graffiti/ui/Dialog";
import { Disclosure } from "@graffiti/ui/Disclosure";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { SkeletonRows } from "@graffiti/ui/loading/Skeletons";
import { Notice } from "@graffiti/ui/Notice";
import { SplitView } from "@graffiti/ui/SplitView";
import {
  Box,
  Button,
  Checkbox,
  Group,
  NavLink,
  Paper,
  Stack,
  Text,
  TextInput,
  Title,
  UnstyledButton,
} from "@mantine/core";
import { useHotkeys } from "@mantine/hooks";
import {
  ArrowLeftIcon,
  ArrowsLeftRightIcon,
  ImageIcon,
  MagnifyingGlassIcon,
} from "@phosphor-icons/react";
import { Fragment, useEffect, useRef, useState } from "react";
import { z } from "zod";

import type { SketchInfo } from "../sketch";

import classes from "./pdf-editing-tests.module.css";

export const sketch: SketchInfo = {
  title: "PDF editing tests",
  summary:
    "Temporary: what each PDF editing test is for, with its pictures in Documenso beside the same moment in graffiti.",
  tradeOff:
    "The pictures are from one run on December 23, 2026, so they don't follow later changes. Placing fields from placeholders has been removed since.",
  status: "draft",
  order: 9,
};

export const Sketch = () => {
  const [tests, setTests] = useState<Array<PdfTest> | null>(null);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const response = await fetch(`${FILES}/tests.json`);

        setTests(ZPdfTestsSchema.parse(await response.json()));
      } catch {
        setHasError(true);
      }
    };

    void load();
  }, []);

  if (hasError) {
    return (
      <Box p="md">
        <Notice tone="danger">The tests didn't load. Reload the page to try again.</Notice>
      </Box>
    );
  }

  if (!tests) {
    return (
      <Box p="md">
        <SkeletonRows count={8} />
      </Box>
    );
  }

  return <Tests tests={tests} />;
};

const Tests = ({ tests }: { tests: Array<PdfTest> }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [isOnlyUnmatched, setIsOnlyUnmatched] = useState(false);

  const currentItem = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    currentItem.current?.scrollIntoView({ block: "nearest" });
  }, [currentIndex]);

  const shown = tests
    .map((test, index) => ({ test, index }))
    .filter(({ test }) => {
      const isUnmatched = !test.documenso || !test.graffiti;

      return (isUnmatched || !isOnlyUnmatched) && matchesQuery(test, query);
    });

  const current = tests[currentIndex];

  const open = (index: number) => {
    setCurrentIndex(index);
    setIsOpen(true);
  };

  const step = (by: number) => {
    const next = shown[shown.findIndex(({ index }) => index === currentIndex) + by];

    if (next) {
      open(next.index);
    }
  };

  useHotkeys([
    ["ArrowLeft", () => step(-1)],
    ["ArrowRight", () => step(1)],
  ]);

  return (
    <SplitView
      listLabel="PDF editing tests"
      listWidth={320}
      open={isOpen}
      listTop={
        <Stack gap="xs" p="sm">
          <Text size="xs" c="dimmed">
            {tests.filter((test) => test.documenso && test.graffiti).length} in both,{" "}
            {tests.filter((test) => !test.graffiti).length} only in Documenso,{" "}
            {tests.filter((test) => !test.documenso).length} only in graffiti. The left and right
            arrow keys move between tests.
          </Text>
          <TextInput
            type="search"
            aria-label="Filter tests"
            placeholder="Filter tests"
            leftSection={<MagnifyingGlassIcon size={16} />}
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
          />
          <Checkbox
            size="xs"
            label="Only tests that aren't in both"
            checked={isOnlyUnmatched}
            onChange={(event) => setIsOnlyUnmatched(event.currentTarget.checked)}
          />
        </Stack>
      }
      list={
        <Box px="xs">
          <Box px={4}>
            <Disclosure label="Words used here">
              <Facts facts={WORDS} />
            </Disclosure>
          </Box>
          {shown.length === 0 && <EmptyNote>No tests match</EmptyNote>}
          {shown.map(({ test, index }, position) => (
            <Fragment key={index}>
              {test.file !== shown[position - 1]?.test.file && (
                <Text className={classes.file} size="xs" fw={600} c="dimmed">
                  {test.file}
                </Text>
              )}
              <NavLink
                component="button"
                type="button"
                className={classes.test}
                py={6}
                ref={index === currentIndex ? currentItem : undefined}
                label={test.title}
                description={describeCoverage(test)}
                active={index === currentIndex}
                aria-current={index === currentIndex || undefined}
                onClick={() => open(index)}
              />
            </Fragment>
          ))}
        </Box>
      }
      pane={
        current && <TestDetail key={currentIndex} test={current} onBack={() => setIsOpen(false)} />
      }
    />
  );
};

const TestDetail = ({ test, onBack }: { test: PdfTest; onBack: () => void }) => {
  const [zoomed, setZoomed] = useState<Zoomed | null>(null);

  const isRenamed = test.documenso && test.graffiti && test.documenso.title !== test.graffiti.title;

  return (
    <article className={classes.detail}>
      <Button
        className={classes.back}
        variant="subtle"
        size="compact-sm"
        leftSection={<ArrowLeftIcon size={14} />}
        onClick={onBack}
      >
        All tests
      </Button>

      <div>
        <Title order={2} size="h3">
          {test.title}
        </Title>
        <Text c="dimmed">{test.fileSummary}</Text>
        {isRenamed && (
          <Text size="sm" c="dimmed">
            In Documenso: “{test.documenso?.title}”
          </Text>
        )}
      </div>

      <Paper withBorder radius="lg" p="md" maw={760}>
        <Text fw={500} mb="sm">
          {test.aim}
        </Text>
        <Facts
          facts={[
            ["What it does", test.steps],
            ["Passes when", test.passesWhen],
            ...(test.note ? [["Good to know", test.note] as const] : []),
          ]}
        />
      </Paper>

      <div>
        <div className={`${classes.pair} ${classes.heads}`}>
          {SIDES.map(({ side, name }) => (
            <Group key={side} gap="xs">
              <Text fw={600}>{name}</Text>
              <Badge tone={test[side] ? "positive" : "neutral"}>
                {test[side] ? "Passed" : "No matching test"}
              </Badge>
            </Group>
          ))}
        </div>

        {test.moments.length === 0 && (
          <EmptyNote icon={ImageIcon} bordered>
            This test only checks stored data or a server response, so it has no pictures.
          </EmptyNote>
        )}

        <Stack gap="lg">
          {test.moments.map((moment, index) => (
            <section key={index}>
              <Text size="sm" fw={500} mb={6}>
                {moment.label}
              </Text>
              <div className={classes.pair}>
                {SIDES.map(({ side, name }) => (
                  <Picture
                    key={side}
                    picture={moment[side]}
                    label={`${name}: ${moment.label}`}
                    missing={test[side] ? "No matching moment" : `Not in ${name}`}
                    onZoom={() => setZoomed({ moment, side })}
                  />
                ))}
              </div>
            </section>
          ))}
        </Stack>
      </div>

      <ZoomDialog zoomed={zoomed} onChange={setZoomed} />
    </article>
  );
};

type PictureProps = {
  picture: Picture | null;
  label: string;
  missing: string;
  onZoom: () => void;
};

const Picture = ({ picture, label, missing, onZoom }: PictureProps) => {
  if (!picture) {
    return (
      <Text className={classes.missing} size="sm" c="dimmed">
        {missing}
      </Text>
    );
  }

  return (
    <UnstyledButton className={classes.picture} onClick={onZoom}>
      <img
        src={`${FILES}/${picture.file}`}
        width={picture.width}
        height={picture.height}
        alt={label}
        loading="lazy"
      />
    </UnstyledButton>
  );
};

type ZoomDialogProps = {
  zoomed: Zoomed | null;
  onChange: (zoomed: Zoomed | null) => void;
};

/** One picture filling the window. Switching sides in place shows what moved between the two. */
const ZoomDialog = ({ zoomed, onChange }: ZoomDialogProps) => {
  const picture = zoomed?.moment[zoomed.side];
  const otherSide = zoomed?.side === "documenso" ? "graffiti" : "documenso";
  const canSwitch = Boolean(zoomed?.moment[otherSide]);

  const switchSide = () => {
    if (zoomed && canSwitch) {
      onChange({ moment: zoomed.moment, side: otherSide });
    }
  };

  return (
    <Dialog
      opened={zoomed !== null}
      onClose={() => onChange(null)}
      icon={ImageIcon}
      size="full"
      title={SIDES.find(({ side }) => side === zoomed?.side)?.name}
      description={zoomed?.moment.label}
      actions={
        <Button
          size="compact-sm"
          variant="default"
          leftSection={<ArrowsLeftRightIcon size={14} />}
          disabled={!canSwitch}
          onClick={switchSide}
          data-autofocus
        >
          Switch side
        </Button>
      }
    >
      {picture && (
        <UnstyledButton className={classes.zoomed} onClick={switchSide} aria-label="Switch side">
          <img
            src={`${FILES}/${picture.file}`}
            width={picture.width}
            height={picture.height}
            alt={zoomed?.moment.label}
          />
        </UnstyledButton>
      )}
    </Dialog>
  );
};

const Facts = ({ facts }: { facts: ReadonlyArray<readonly [name: string, text: string]> }) => (
  <Text component="dl" size="sm" className={classes.facts}>
    {facts.map(([name, text]) => (
      <Fragment key={name}>
        <dt>{name}</dt>
        <dd>{text}</dd>
      </Fragment>
    ))}
  </Text>
);

const matchesQuery = (test: PdfTest, query: string) =>
  [test.file, test.fileSummary, test.title, test.aim, test.steps, test.passesWhen, test.note]
    .join(" ")
    .toLowerCase()
    .includes(query.trim().toLowerCase());

const describeCoverage = (test: PdfTest) => {
  if (!test.graffiti) {
    return "Only in Documenso";
  }

  if (!test.documenso) {
    return "Only in graffiti";
  }

  return test.moments.length === 0 ? "No pictures" : undefined;
};

/** The pictures and what's known about each test, in `public` so they stay out of every page's bundle. */
const FILES = "/pdf-editing-tests";

const SIDES = [
  { side: "documenso", name: "Documenso" },
  { side: "graffiti", name: "graffiti" },
] as const;

const WORDS = [
  ["Envelope", "A document you send, with its files and the people who sign it."],
  ["Field", "A box the signer fills in, such as a signature or a date."],
  [
    "Content",
    "Something you add to the page yourself: text, a line, a shape, a highlight or an image. Signers can't change it.",
  ],
  ["Toolbar", "The small bar of buttons under a selected item. Test names call it the action bar."],
  [
    "Draft, sent, completed",
    "Not sent yet, waiting for signatures, and signed by everyone. Sent is also called pending.",
  ],
  ["Sealed", "The final PDF has been made."],
] as const;

const ZPictureSchema = z.object({
  file: z.string(),
  width: z.number(),
  height: z.number(),
});

const ZTestRunSchema = z.object({
  title: z.string(),
});

const ZMomentSchema = z.object({
  label: z.string(),
  documenso: ZPictureSchema.nullable(),
  graffiti: ZPictureSchema.nullable(),
});

const ZPdfTestsSchema = z.array(
  z.object({
    file: z.string(),
    fileSummary: z.string(),
    title: z.string(),
    aim: z.string(),
    steps: z.string(),
    passesWhen: z.string(),
    note: z.string().nullable(),
    documenso: ZTestRunSchema.nullable(),
    graffiti: ZTestRunSchema.nullable(),
    moments: z.array(ZMomentSchema),
  }),
);

type PdfTest = z.infer<typeof ZPdfTestsSchema>[number];

type Picture = z.infer<typeof ZPictureSchema>;

type Zoomed = {
  moment: z.infer<typeof ZMomentSchema>;
  side: (typeof SIDES)[number]["side"];
};
