import { getBoundingClientRect } from "@graffiti/client/get-bounding-client-rect.ts";
import { PDF_VIEWER_PAGE_SELECTOR } from "@graffiti/shared/constants/pdf-viewer.ts";
import { isTemplateRecipientEmailPlaceholder } from "@graffiti/shared/constants/template.ts";
import { FieldType, SigningStatus } from "@graffiti/shared/records/enums.ts";
import type { Field, Recipient } from "@graffiti/shared/records/rows.ts";
import { extractInitials } from "@graffiti/shared/utils/recipient-formatter.ts";
import { TipPopover } from "@graffiti/ui/TipPopover";
import { Avatar, UnstyledButton } from "@mantine/core";
import {
  AddressBookIcon,
  CalendarDotsIcon,
  CaretDownIcon,
  CheckSquareIcon,
  DiscIcon,
  EnvelopeIcon,
  EyeSlashIcon,
  HashIcon,
  LockIcon,
  SignatureIcon,
  TextTIcon,
  UserIcon,
} from "@phosphor-icons/react";
import { useCallback, useEffect, useState } from "react";
import type { ElementType } from "react";

import { FRIENDLY_FIELD_TYPE } from "~/tools/esignature/editor/types";

import classes from "./envelope-recipient-field-tooltip.module.css";

interface EnvelopeRecipientFieldTooltipProps {
  field: Pick<
    Field,
    | "id"
    | "inserted"
    | "positionX"
    | "positionY"
    | "width"
    | "height"
    | "page"
    | "type"
    | "fieldMeta"
  > & {
    recipient: Pick<Recipient, "name" | "email" | "signingStatus">;
  };
  showFieldStatus?: boolean;
  showRecipientTooltip?: boolean;
  showRecipientColors?: boolean;
}

const FIELD_TYPE_ICONS: Record<FieldType, ElementType> = {
  [FieldType.SIGNATURE]: SignatureIcon,
  [FieldType.FREE_SIGNATURE]: SignatureIcon,
  [FieldType.INITIALS]: AddressBookIcon,
  [FieldType.TEXT]: TextTIcon,
  [FieldType.DATE]: CalendarDotsIcon,
  [FieldType.EMAIL]: EnvelopeIcon,
  [FieldType.NAME]: UserIcon,
  [FieldType.NUMBER]: HashIcon,
  [FieldType.RADIO]: DiscIcon,
  [FieldType.CHECKBOX]: CheckSquareIcon,
  [FieldType.DROPDOWN]: CaretDownIcon,
};

/**
 * Renders a tooltip for a given field.
 */
export function EnvelopeRecipientFieldTooltip({
  field,
  showFieldStatus = false,
  showRecipientTooltip = false,
  showRecipientColors = false,
}: EnvelopeRecipientFieldTooltipProps) {
  const FieldIcon = FIELD_TYPE_ICONS[field.type];

  const [hideField, setHideField] = useState<boolean>(!showRecipientTooltip);

  const [coords, setCoords] = useState({
    x: 0,
    y: 0,
    height: 0,
    width: 0,
  });

  const calculateCoords = useCallback(() => {
    const $page = document.querySelector<HTMLElement>(
      `${PDF_VIEWER_PAGE_SELECTOR}[data-page-number="${field.page}"]`,
    );

    if (!$page) {
      return;
    }

    const { height, width } = getBoundingClientRect($page);

    const fieldHeight = (Number(field.height) / 100) * height;
    const fieldWidth = (Number(field.width) / 100) * width;

    const fieldX = (Number(field.positionX) / 100) * width + Number(fieldWidth);
    const fieldY = (Number(field.positionY) / 100) * height;

    setCoords({
      x: fieldX,
      y: fieldY,
      height: fieldHeight,
      width: fieldWidth,
    });
  }, [field.height, field.page, field.positionX, field.positionY, field.width]);

  useEffect(() => {
    const onResize = () => {
      calculateCoords();
    };

    window.addEventListener("resize", onResize);

    return () => {
      window.removeEventListener("resize", onResize);
    };
  }, [calculateCoords]);

  useEffect(() => {
    const $page = document.querySelector<HTMLElement>(
      `${PDF_VIEWER_PAGE_SELECTOR}[data-page-number="${field.page}"]`,
    );

    if (!$page) {
      return;
    }

    // Observing reports the page's size once straight away, which places the tooltip on mount.
    const observer = new ResizeObserver(() => {
      calculateCoords();
    });

    observer.observe($page);

    return () => {
      observer.disconnect();
    };
  }, [calculateCoords, field.page]);

  if (hideField) {
    return null;
  }

  return (
    <div
      id="field-recipient-tooltip"
      className={classes.root}
      style={{
        top: `${coords.y}px`,
        left: `${coords.x}px`,
      }}
    >
      <TipPopover
        variant="card"
        content={
          <>
            <div className={classes.header}>
              <FieldIcon size={16} className={classes.fieldIcon} />

              <p className={classes.fieldName}>{FRIENDLY_FIELD_TYPE[field.type]} field</p>

              {showFieldStatus && (
                <div className={classes.status}>
                  {field?.fieldMeta?.readOnly ? (
                    <>
                      <LockIcon size={12} weight="bold" className={classes.dimmed} />
                      <span className={classes.dimmed}>Read Only</span>
                    </>
                  ) : field.recipient.signingStatus === SigningStatus.SIGNED ? (
                    <>
                      <span className={classes.dot} data-status="signed" />
                      <span className={classes.statusText} data-status="signed">
                        Signed
                      </span>
                    </>
                  ) : (
                    <>
                      <span className={classes.dot} data-status="pending" />
                      <span className={classes.statusText} data-status="pending">
                        Pending
                      </span>
                    </>
                  )}
                </div>
              )}
            </div>

            <div className={classes.footer}>
              <div className={classes.recipient}>
                <p className={classes.recipientName}>
                  {field.recipient.name || field.recipient.email}
                </p>

                {!isTemplateRecipientEmailPlaceholder(field.recipient.email) &&
                  field.recipient.name && (
                    <p className={classes.recipientEmail}>{field.recipient.email}</p>
                  )}
              </div>

              <button
                type="button"
                className={classes.hideButton}
                onClick={() => setHideField(true)}
                title="Hide field"
              >
                <EyeSlashIcon size={14} />
              </button>
            </div>
          </>
        }
      >
        <UnstyledButton
          aria-label={`About ${field.recipient.name || field.recipient.email}’s field`}
        >
          <Avatar className={classes.avatar} classNames={{ placeholder: classes.avatarFallback }}>
            {extractInitials(field.recipient.name || field.recipient.email)}
          </Avatar>
        </UnstyledButton>
      </TipPopover>
    </div>
  );
}
