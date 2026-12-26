import { RecipientRole } from "@graffiti/shared/records/enums.ts";
import { AutomaticTag } from "@graffiti/ui/signing/FieldsPanel";
import { SignerDot, signerColorStyle } from "@graffiti/ui/signing/SignerDot";
import { UndoButtons } from "@graffiti/ui/signing/UndoButtons";
import { ActionIcon, Divider, Group, Menu, Paper, Text } from "@mantine/core";
import {
  CopySimpleIcon,
  MagnifyingGlassMinusIcon,
  MagnifyingGlassPlusIcon,
  ShapesIcon,
  TrashIcon,
  UserCircleIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { ComponentProps, CSSProperties, KeyboardEvent, PointerEvent } from "react";

import { PdfPage, usePageCount } from "../../files/parts/pdf-page";
import {
  DOCUMENT,
  FIELD_KINDS,
  getSignerColor,
  moveBox,
  NEW_FIELD_SIZE,
  resizeBox,
  signerLabel,
} from "./signing-draft";
import type { FieldBox, FieldType, Signer, SigningField } from "./signing-draft";
import { getKind } from "./use-signing-draft";
import type { SigningDraft } from "./use-signing-draft";

import classes from "./signing-pages.module.css";

type SigningPagesProps = {
  draft: SigningDraft;
};

/** The PDF with everyone's fields on it, to drop onto, move, resize and remove. */
export const SigningPages = ({ draft }: SigningPagesProps) => {
  const [zoom, setZoom] = useState(1);
  const pageCount = usePageCount(DOCUMENT.path) ?? 1;
  const isEditable = !draft.isSent;

  return (
    <div className={classes.viewer}>
      <div className={classes.scroller} data-placing={draft.placing !== null || undefined}>
        <div className={classes.pages} style={toStyle({ "--zoom": zoom })}>
          {Array.from({ length: pageCount }, (_, index) => index + 1).map((page) => (
            <div key={page}>
              <div
                className={classes.page}
                data-page-number={page}
                onPointerDown={() => draft.selectField(null)}
              >
                <PdfPage path={DOCUMENT.path} pageNumber={page} />
                {draft.fields
                  .filter((field) => field.page === page)
                  .map((field) =>
                    isEditable ? (
                      <EditableField key={field.id} field={field} draft={draft} />
                    ) : (
                      <SentField key={field.id} field={field} signers={draft.signers} />
                    ),
                  )}
              </div>
              <Text size="xs" c="dimmed" ta="center" my="xs">
                Page {page} of {pageCount}
              </Text>
            </div>
          ))}
        </div>
      </div>

      <Paper withBorder shadow="md" radius="lg" className={classes.bar}>
        <Group gap={2} wrap="nowrap">
          {isEditable && (
            <>
              <UndoButtons
                canUndo={draft.canUndo}
                canRedo={draft.canRedo}
                onUndo={draft.undo}
                onRedo={draft.redo}
              />
              <Divider orientation="vertical" my={4} mx={4} />
            </>
          )}
          <ActionIcon
            variant="subtle"
            color="gray"
            aria-label="Zoom out"
            disabled={zoom <= MIN_ZOOM}
            onClick={() => setZoom(zoom - ZOOM_STEP)}
          >
            <MagnifyingGlassMinusIcon size={18} />
          </ActionIcon>
          <Text size="xs" c="dimmed" w={40} ta="center">
            {Math.round(zoom * 100)}%
          </Text>
          <ActionIcon
            variant="subtle"
            color="gray"
            aria-label="Zoom in"
            disabled={zoom >= MAX_ZOOM}
            onClick={() => setZoom(zoom + ZOOM_STEP)}
          >
            <MagnifyingGlassPlusIcon size={18} />
          </ActionIcon>
        </Group>
      </Paper>

      {draft.placing && <PlacingField type={draft.placing} draft={draft} />}
    </div>
  );
};

type PlacingFieldProps = SigningPagesProps & {
  type: FieldType;
};

/**
 * Follows the pointer with the field about to be placed. Letting go over a page places it, so a drag
 * works; letting go on the button it came from keeps it, so a click and then a click on the page does too.
 */
const PlacingField = ({ type, draft }: PlacingFieldProps) => {
  const [point, setPoint] = useState<Point | null>(null);
  const isPickedUp = useRef(false);

  const onPointerUp = useEffectEvent((event: globalThis.PointerEvent) => {
    // Not the event's target: a touch keeps sending events to where it began.
    const under = document.elementFromPoint(event.clientX, event.clientY);
    const page = under?.closest("[data-page-number]");

    if (page) {
      const box = page.getBoundingClientRect();

      draft.placeField(
        type,
        Number(page.getAttribute("data-page-number")),
        ((event.clientX - box.left) / box.width) * 100,
        ((event.clientY - box.top) / box.height) * 100,
      );

      return;
    }

    if (under?.closest("[data-field-button]")) {
      isPickedUp.current = true;

      return;
    }

    draft.stopPlacing();
  });

  // The browser took the touch to scroll. A field already picked up waits for the next tap.
  const onPointerCancel = useEffectEvent(() => {
    if (!isPickedUp.current) {
      draft.stopPlacing();
    }
  });

  const onKeyDown = useEffectEvent((event: globalThis.KeyboardEvent) => {
    if (event.key === "Escape") {
      draft.stopPlacing();
    }
  });

  useEffect(() => {
    const onPointerMove = (event: globalThis.PointerEvent) =>
      setPoint({ x: event.clientX, y: event.clientY });

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerCancel);
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerCancel);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  if (!point) {
    return null;
  }

  const pageWidth = document.querySelector("[data-page-number]")?.clientWidth ?? 0;
  const { width, height } = NEW_FIELD_SIZE;

  return (
    <div
      className={classes.ghost}
      style={toStyle({
        ...colorOf(draft.activeSigner),
        "--ghost-x": `${point.x}px`,
        "--ghost-y": `${point.y}px`,
        width: (width / 100) * pageWidth,
        height: (height / 100) * pageWidth * PAGE_RATIO,
      })}
    >
      <FieldLabel type={type} />
    </div>
  );
};

const EditableField = ({ field, draft }: { field: SigningField; draft: SigningDraft }) => {
  const drag = useRef<Drag | null>(null);
  const { signers } = draft;
  const signer = signers.find(({ id }) => id === field.signerId);
  const isSelected = draft.selectedFieldId === field.id;

  const onPointerDown = (event: PointerEvent<HTMLElement>, change: typeof moveBox) => {
    const page = event.currentTarget.closest("[data-page-number]");

    // The page under it would clear the selection.
    event.stopPropagation();

    if (!page || event.button !== 0) {
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);
    draft.selectField(field.id);
    drag.current = {
      from: { x: event.clientX, y: event.clientY },
      box: field,
      page: page.getBoundingClientRect(),
      change,
      hasMoved: false,
    };
  };

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    if (!drag.current) {
      return;
    }

    const { from, box, page, change } = drag.current;

    draft.updateField(
      field.id,
      toBox(
        change(
          box,
          ((event.clientX - from.x) / page.width) * 100,
          ((event.clientY - from.y) / page.height) * 100,
        ),
      ),
      { isSameStep: drag.current.hasMoved },
    );
    drag.current.hasMoved = true;
  };

  const dragEnd = {
    onPointerMove,
    onPointerUp: () => {
      drag.current = null;
    },
    onPointerCancel: () => {
      drag.current = null;
    },
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      draft.removeField(field.id);

      return;
    }

    const nudge = NUDGES[event.key];

    if (nudge) {
      event.preventDefault();
      draft.updateField(field.id, toBox(moveBox(field, nudge.x, nudge.y)));
    }
  };

  return (
    <div
      className={classes.field}
      data-selected={isSelected || undefined}
      style={{ ...placeAt(field), ...colorOf(signer) }}
    >
      <button
        type="button"
        className={classes.grip}
        aria-label={`${getKind(field.type).name} for ${signer ? signerLabel(signer, signers) : "nobody"}`}
        onPointerDown={(event) => onPointerDown(event, moveBox)}
        {...dragEnd}
        onFocus={() => draft.selectField(field.id)}
        onKeyDown={onKeyDown}
      >
        <FieldLabel type={field.type} />
      </button>

      {isSelected && (
        <>
          <span
            className={classes.corner}
            onPointerDown={(event) => onPointerDown(event, resizeBox)}
            {...dragEnd}
          />
          <FieldActions field={field} draft={draft} />
        </>
      )}
    </div>
  );
};

const FieldActions = ({ field, draft }: { field: SigningField; draft: SigningDraft }) => (
  <Paper
    withBorder
    shadow="md"
    radius="md"
    className={classes.actions}
    onPointerDown={(event) => event.stopPropagation()}
  >
    <Menu>
      <Menu.Target>
        <FieldAction label="Change Recipient" icon={UserCircleIcon} />
      </Menu.Target>
      <Menu.Dropdown>
        {draft.signers
          .filter(({ role }) => role === RecipientRole.SIGNER)
          .map((signer) => (
            <Menu.Item
              key={signer.id}
              leftSection={<SignerDot color={getSignerColor(signer)} />}
              onClick={() => draft.updateField(field.id, { signerId: signer.id })}
            >
              {signerLabel(signer, draft.signers)}
            </Menu.Item>
          ))}
      </Menu.Dropdown>
    </Menu>
    <Menu>
      <Menu.Target>
        <FieldAction label="Change Field Type" icon={ShapesIcon} />
      </Menu.Target>
      <Menu.Dropdown>
        {FIELD_KINDS.map(({ type, name, icon: KindIcon, isAutomatic = false }) => (
          <Menu.Item
            key={type}
            leftSection={<KindIcon size={14} />}
            onClick={() => draft.updateField(field.id, { type })}
          >
            {name} {isAutomatic && <AutomaticTag />}
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
    <FieldAction
      label="Duplicate"
      icon={CopySimpleIcon}
      onClick={() => draft.duplicateField(field.id)}
    />
    <FieldAction label="Remove" icon={TrashIcon} onClick={() => draft.removeField(field.id)} />
  </Paper>
);

const FieldAction = ({
  label,
  icon: ActionGlyph,
  ...props
}: { label: string; icon: Icon } & ComponentProps<"button">) => (
  <ActionIcon variant="subtle" color="gray" title={label} aria-label={label} {...props}>
    <ActionGlyph size={14} />
  </ActionIcon>
);

/** A sent document shows where the fields are, with nothing to move. */
const SentField = ({ field, signers }: { field: SigningField; signers: ReadonlyArray<Signer> }) => {
  const signer = signers.find(({ id }) => id === field.signerId);

  return (
    <div className={classes.field} style={{ ...placeAt(field), ...colorOf(signer) }}>
      <div className={classes.sent}>
        <FieldLabel type={field.type} />
      </div>
    </div>
  );
};

const FieldLabel = ({ type }: { type: FieldType }) => {
  const { name, icon: KindIcon, isAutomatic = false } = getKind(type);
  const label = isAutomatic ? `${name} (auto)` : name;

  return (
    <span className={classes.label} data-type={type}>
      {type === "checkbox" ? <KindIcon className={classes.checkbox} /> : label}
    </span>
  );
};

const colorOf = (signer: Signer | null | undefined) => signerColorStyle(getSignerColor(signer));

const placeAt = ({ x, y, width, height }: FieldBox) => ({
  left: `${x}%`,
  top: `${y}%`,
  width: `${width}%`,
  height: `${height}%`,
});

const toBox = ({ x, y, width, height }: FieldBox): FieldBox => ({ x, y, width, height });

const toStyle = (style: CSSProperties & Record<`--${string}`, string | number>): CSSProperties =>
  style;

const PAGE_RATIO = 842 / 595;
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 2;
const ZOOM_STEP = 0.25;

const NUDGES: Partial<Record<string, Point>> = {
  ArrowLeft: { x: -0.5, y: 0 },
  ArrowRight: { x: 0.5, y: 0 },
  ArrowUp: { x: 0, y: -0.5 },
  ArrowDown: { x: 0, y: 0.5 },
};

type Point = { x: number; y: number };

type Drag = {
  from: Point;
  box: FieldBox;
  page: DOMRect;
  change: typeof moveBox;
  hasMoved: boolean;
};
