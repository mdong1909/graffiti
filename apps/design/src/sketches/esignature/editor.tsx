import { RecipientRole } from "@graffiti/shared/records/enums.ts";
import { Badge } from "@graffiti/ui/Badge";
import { DocumentFrame } from "@graffiti/ui/signing/DocumentFrame";
import { DocumentName } from "@graffiti/ui/signing/DocumentName";
import { FieldButtons, FieldsPanel } from "@graffiti/ui/signing/FieldsPanel";
import { SignerMenu } from "@graffiti/ui/signing/SignerMenu";
import { UnsavedStatus } from "@graffiti/ui/UnsavedStatus";
import { useState, useSyncExternalStore } from "react";

import type { SketchInfo } from "../sketch";
import { ManageSignersDialog } from "./parts/manage-signers-dialog";
import { RequestSignatures } from "./parts/request-signatures";
import {
  DOCUMENT,
  FILLED_BY_SIGNER,
  FILLED_AUTOMATICALLY,
  getSignerColor,
  signerLabel,
} from "./parts/signing-draft";
import { SigningPages } from "./parts/signing-pages";
import { useSigningDraft } from "./parts/use-signing-draft";
import type { SigningDraft } from "./parts/use-signing-draft";

export const sketch: SketchInfo = {
  title: "In the app",
  summary:
    "One page: the PDF, with a panel beside it, or under it on a phone. Pick who the fields are for, then drag them onto the page, or click one and then the page. Manage signers is the last choice in that menu, and there people can be dragged into another order, or together into a group that signs in any order. Request signatures says what's still missing. Creating links shows each signer's, to copy before leaving. The name is renamed in place, by the pencil after it. Undo and redo are in the toolbar under the pages, and on ⌘Z and ⌘Y. Changes save by themselves; one that can’t be saved is kept and tried again, and says so by the name. Go offline to see it.",
  tradeOff:
    "Only one signer shows at a time, so you open the menu to see who else there is, and adding someone takes a dialog.",
  hasOwnShell: true,
  status: "mirror",
  order: 1,
};

export const Sketch = () => {
  const draft = useSigningDraft();
  const [name, setName] = useState(DOCUMENT.title);
  const isOnline = useSyncExternalStore(subscribeToConnection, readIsOnline, () => true);

  return (
    <DocumentFrame
      backHref="/tools/files"
      backLabel="Back to file"
      title={<DocumentName name={name} isEditable={!draft.isSent} onRename={setName} />}
      status={
        isOnline || draft.isSent ? (
          <Badge tone={draft.isSent ? "info" : "warning"}>
            {draft.isSent ? "Pending" : "Draft"}
          </Badge>
        ) : (
          <UnsavedStatus
            why="Check your connection. It’s kept here and tried again by itself, so keep this page open."
            onTryAgain={() => {}}
          />
        )
      }
    >
      <SigningPages draft={draft} />
      {!draft.isSent && <Panel draft={draft} />}
    </DocumentFrame>
  );
};

const subscribeToConnection = (onChange: () => void) => {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);

  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
};

const readIsOnline = () => navigator.onLine;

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
        <FieldButtons
          title="Filled in automatically"
          kinds={FILLED_AUTOMATICALLY}
          {...fieldButtons}
        />
      </FieldsPanel>
      <ManageSignersDialog opened={isManaging} onClose={() => setIsManaging(false)} draft={draft} />
    </>
  );
};
