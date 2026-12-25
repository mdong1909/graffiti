import { RecipientRole } from "@graffiti/shared/records/enums.ts";
import { Badge } from "@graffiti/ui/Badge";
import { DocumentFrame } from "@graffiti/ui/signing/DocumentFrame";
import { FieldButtons, FieldsPanel } from "@graffiti/ui/signing/FieldsPanel";
import { SignerMenu } from "@graffiti/ui/signing/SignerMenu";
import { ActionIcon, Text, Tooltip } from "@mantine/core";
import { PencilSimpleIcon } from "@phosphor-icons/react";
import { useState } from "react";

import type { SketchInfo } from "../sketch";
import { ManageSignersDialog } from "./parts/manage-signers-dialog";
import { RequestSignatures } from "./parts/request-signatures";
import {
  DOCUMENT,
  FILLED_BY_SIGNER,
  FILLED_FOR_SIGNER,
  getSignerColor,
  signerLabel,
} from "./parts/signing-draft";
import { SigningPages } from "./parts/signing-pages";
import { useSigningDraft } from "./parts/use-signing-draft";
import type { SigningDraft } from "./parts/use-signing-draft";

export const sketch: SketchInfo = {
  title: "In the app",
  summary:
    "One page: the PDF, with a panel beside it, or under it on a phone. Pick who the fields are for, then drag them onto the page, or click one and then the page. Manage signers is the last choice in that menu, and there people can be dragged into another order, or together into a group that signs in any order. Request signatures says what's still missing. Edit PDF does nothing in this copy.",
  tradeOff:
    "Only one signer shows at a time, so you open the menu to see who else there is, and adding someone takes a dialog.",
  hasOwnShell: true,
  status: "mirror",
  order: 1,
};

export const Sketch = () => {
  const draft = useSigningDraft();

  return (
    <DocumentFrame
      backHref="/tools/files"
      backLabel="Back to file"
      title={
        <Text fw={600} size="sm" truncate component="h1">
          {DOCUMENT.title}
        </Text>
      }
      status={
        <Badge tone={draft.isSent ? "info" : "warning"}>{draft.isSent ? "Pending" : "Draft"}</Badge>
      }
      actions={
        !draft.isSent && (
          <Tooltip label="Edit PDF">
            <ActionIcon variant="subtle" color="gray" aria-label="Edit PDF">
              <PencilSimpleIcon size={18} />
            </ActionIcon>
          </Tooltip>
        )
      }
    >
      <SigningPages draft={draft} />
      {!draft.isSent && <Panel draft={draft} />}
    </DocumentFrame>
  );
};

const Panel = ({ draft }: { draft: SigningDraft }) => {
  const [isManaging, setIsManaging] = useState(false);
  const { signers, activeSigner } = draft;

  const fieldButtons = {
    color: getSignerColor(activeSigner),
    picked: draft.placing,
    isDisabled: activeSigner === null,
    onPick: draft.startPlacing,
    onPlace: draft.placeInView,
  };

  return (
    <>
      <FieldsPanel
        signer={
          <SignerMenu
            signers={signers
              .filter(({ role }) => role === RecipientRole.SIGNER)
              .map((signer) => ({
                id: signer.id,
                label: signerLabel(signer, signers),
                color: getSignerColor(signer),
              }))}
            activeId={activeSigner?.id ?? null}
            onChoose={(id) => draft.chooseSigner(String(id))}
            onManage={() => setIsManaging(true)}
          />
        }
        footer={<RequestSignatures draft={draft} />}
      >
        <FieldButtons title="Drag onto the document" kinds={FILLED_BY_SIGNER} {...fieldButtons} />
        <FieldButtons title="Filled in for them" kinds={FILLED_FOR_SIGNER} {...fieldButtons} />
      </FieldsPanel>
      <ManageSignersDialog opened={isManaging} onClose={() => setIsManaging(false)} draft={draft} />
    </>
  );
};
