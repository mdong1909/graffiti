import { RecipientRole } from "@graffiti/shared/records/enums.ts";
import {
  EMPTY_UNDO_HISTORY,
  recordChange,
  redoChange,
  rewriteHistory,
  undoChange,
} from "@graffiti/shared/utils/undo-history.ts";
import type { UndoHistory } from "@graffiti/shared/utils/undo-history.ts";
import { useState } from "react";

import {
  centerBox,
  describeMissing,
  FIELD_KINDS,
  NEW_FIELD_SIZE,
  moveBox,
  nextColorIndex,
  STARTING_FIELDS,
  STARTING_SIGNER_ID,
  STARTING_SIGNERS,
} from "./signing-draft";
import type { FieldBox, FieldType, Signer, SigningField } from "./signing-draft";

/** A made-up document being prepared: who signs it, their fields, and the one being placed. */
export const useSigningDraft = () => {
  const [signers, setSigners] = useState<ReadonlyArray<Signer>>(STARTING_SIGNERS);
  const [fields, setFields] = useState<ReadonlyArray<SigningField>>(STARTING_FIELDS);
  const [history, setHistory] =
    useState<UndoHistory<ReadonlyArray<SigningField>>>(EMPTY_UNDO_HISTORY);
  const [chosenSignerId, setChosenSignerId] = useState(STARTING_SIGNER_ID);
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null);
  const [placing, setPlacing] = useState<FieldType | null>(null);
  // Off in the app until it is ticked. On here, so the groups can be tried straight away.
  const [isInOrder, setIsInOrder] = useState(true);
  const [isSent, setIsSent] = useState(false);

  const signing = signers.filter(({ role }) => role === RecipientRole.SIGNER);
  const activeSigner = signing.find(({ id }) => id === chosenSignerId) ?? signing[0] ?? null;

  const saveSigners = (next: ReadonlyArray<Signer>) => {
    const signingIds = new Set(
      next.flatMap(({ id, role }) => (role === RecipientRole.SIGNER ? [id] : [])),
    );

    setSigners(next);
    const keep = (current: ReadonlyArray<SigningField>) =>
      current.filter(({ signerId }) => signingIds.has(signerId));

    setFields(keep(fields));
    setHistory(rewriteHistory(history, keep(fields), keep));
  };

  const recordStep = () => setHistory((current) => recordChange(current, fields));

  const goTo = (step: ReturnType<typeof undoChange<ReadonlyArray<SigningField>>>) => {
    if (step) {
      setHistory(step.history);
      setFields(step.value);
    }
  };

  const addField = (field: Omit<SigningField, "id">) => {
    const id = crypto.randomUUID();

    recordStep();
    setFields([...fields, { ...field, id }]);
    setSelectedFieldId(id);
  };

  const placeField = (type: FieldType, page: number, x: number, y: number) => {
    setPlacing(null);

    if (activeSigner) {
      addField({
        ...centerBox(NEW_FIELD_SIZE, x, y),
        type,
        signerId: activeSigner.id,
        page,
      });
    }
  };

  return {
    signers,
    fields,
    activeSigner,
    selectedFieldId,
    placing,
    isInOrder,
    isSent,
    missing: describeMissing(signers, fields),
    chooseSigner: (id: string) => setChosenSignerId(id),
    selectField: setSelectedFieldId,
    startPlacing: (type: FieldType) => {
      setSelectedFieldId(null);
      setPlacing(type);
    },
    stopPlacing: () => setPlacing(null),
    placeField,
    /** From the keyboard: the middle of what's showing. */
    placeInView: (type: FieldType) => {
      const { page, x, y } = findMiddleInView();

      placeField(type, page, x, y);
    },
    duplicateField: (id: string) => {
      const field = fields.find((candidate) => candidate.id === id);

      if (field) {
        addField({ ...field, ...moveBox(field, 3, 3) });
      }
    },
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    undo: () => goTo(undoChange(history, fields)),
    redo: () => goTo(redoChange(history, fields)),
    /** Each move of one drag after the first is the `isSameStep` to undo. */
    updateField: (
      id: string,
      changes: Partial<FieldBox & Pick<SigningField, "signerId" | "type">>,
      { isSameStep = false } = {},
    ) => {
      if (!isSameStep) {
        recordStep();
      }

      setFields((current) =>
        current.map((field) => (field.id === id ? { ...field, ...changes } : field)),
      );
    },
    removeField: (id: string) => {
      recordStep();
      setFields((current) => current.filter((field) => field.id !== id));
      setSelectedFieldId(null);
    },
    saveSigners,
    setIsInOrder,
    send: () => {
      setSelectedFieldId(null);
      setIsSent(true);
    },
  };
};

export const createSigner = (signers: ReadonlyArray<Signer>): Signer => ({
  id: crypto.randomUUID(),
  name: "",
  email: "",
  role: RecipientRole.SIGNER,
  colorIndex: nextColorIndex(signers),
});

export const getKind = (type: FieldType) =>
  FIELD_KINDS.find((kind) => kind.type === type) ?? FIELD_KINDS[0];

const findMiddleInView = () => {
  const middle = window.innerHeight / 2;
  const pages = [...document.querySelectorAll("[data-page-number]")];
  const page = pages.find((element) => element.getBoundingClientRect().bottom > middle) ?? pages[0];

  if (!page) {
    return { page: 1, x: 50, y: 50 };
  }

  const box = page.getBoundingClientRect();

  return {
    page: Number(page.getAttribute("data-page-number")),
    x: 50,
    y: ((middle - box.top) / box.height) * 100,
  };
};

export type SigningDraft = ReturnType<typeof useSigningDraft>;
