import type { TRecipientColor } from "@graffiti/shared/recipient-colors.ts";
import type { Field } from "@graffiti/shared/records/rows.ts";
import { VisuallyHidden } from "@mantine/core";
import { CaretDownIcon, CaretUpIcon, LinkIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";
import { motion } from "framer-motion";

import { getRecipientColorStyles } from "~/tools/esignature/viewer/recipient-color-classes";

import classes from "~/tools/esignature/viewer/field.module.css";

const BAR_OFFSET_PX = 4;

/**
 * Marks the bar so clicks inside it can be told apart from clicks elsewhere on the page.
 */
export const FIELD_GROUP_BAR_DATA_ATTRIBUTE = "data-field-group-bar";

export type EnvelopeFieldGroupBarProps = {
  field: Pick<Field, "id" | "positionX" | "positionY" | "width">;
  /**
   * One based position of the field within its group.
   */
  position: number;
  /**
   * Number of fields in the group.
   */
  count: number;
  color: TRecipientColor;
  onPrevious: () => void;
  onNext: () => void;
  /**
   * Called when the pointer enters or leaves the bar, so the owner can keep it open
   * while it is being used.
   */
  onHoverChange?: (isHovering: boolean) => void;
  className?: string;
};

/**
 * A floating bar anchored above a grouped field, showing its position within the
 * group and arrows to move between the group's fields.
 *
 * Render inside the field's page box, and inside an `AnimatePresence` so it fades out
 * when removed.
 */
export const EnvelopeFieldGroupBar = ({
  field,
  position,
  count,
  color,
  onPrevious,
  onNext,
  onHoverChange,
  className,
}: EnvelopeFieldGroupBarProps) => {
  const ringColor = getRecipientColorStyles(color).baseRing;

  return (
    <div
      className={clsx(classes.groupBarAnchor, className)}
      style={{
        left: `${Number(field.positionX)}%`,
        top: `${Number(field.positionY)}%`,
        width: `${Number(field.width)}%`,
        height: 0,
      }}
    >
      <motion.div
        data-testid="field-group-bar"
        data-field-id={field.id}
        {...{ [FIELD_GROUP_BAR_DATA_ATTRIBUTE]: "" }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1, transition: { duration: 0 } }}
        exit={{ opacity: 0, transition: { duration: 0.15 } }}
        className={classes.groupBar}
        style={{ bottom: `${BAR_OFFSET_PX}px` }}
        onMouseEnter={() => onHoverChange?.(true)}
        onMouseLeave={() => onHoverChange?.(false)}
      >
        <LinkIcon
          className={classes.groupBarIcon}
          size={16}
          style={{ color: ringColor }}
          aria-hidden="true"
        />

        <span>Grouped field</span>

        <span className={classes.groupBarCount}>
          {position} of {count}
        </span>

        <button
          type="button"
          data-testid="field-group-bar-previous"
          className={classes.groupBarButton}
          onClick={onPrevious}
        >
          <CaretUpIcon size={16} />
          <VisuallyHidden>Previous field in group</VisuallyHidden>
        </button>

        <button
          type="button"
          data-testid="field-group-bar-next"
          className={classes.groupBarButton}
          onClick={onNext}
        >
          <CaretDownIcon size={16} />
          <VisuallyHidden>Next field in group</VisuallyHidden>
        </button>
      </motion.div>
    </div>
  );
};
