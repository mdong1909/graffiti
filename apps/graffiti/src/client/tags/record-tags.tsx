import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { RecordTagPicker } from "@graffiti/ui/RecordTagPicker";
import { Skeleton, Text } from "@mantine/core";
import { useEffect, useState } from "react";
import { useFateClient, view } from "react-fate";
import { z } from "zod";

import type { RecordTags as TagRecord } from "../../server/fate/server";
import type { TagTarget, TagChoice } from "../../shared/record-tags";
import { unwrapMutation } from "../fate/unwrap-mutation";

const ZResponse = z.object({
  canEdit: z.boolean(),
  choices: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      source: z.string().nullable(),
      decision: z.boolean().nullable(),
    }),
  ),
});
const TagView = view<TagRecord>()({
  id: true,
  choices: true,
  canEdit: true,
});

export const RecordTags = ({ kind, recordId }: TagTarget) => {
  const fate = useFateClient();
  const [tags, setTags] = useState<{ choices: ReadonlyArray<TagChoice>; canEdit: boolean }>();
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    const load = async () => {
      const { recordTags } = await fate.request(
        { recordTags: { args: { kind, recordId }, view: TagView } },
        { mode: "network-only" },
      );
      if (!recordTags) {
        if (active) {
          setProblem("Tags unavailable.");
        }
        return;
      }
      const { data } = await fate.readView(TagView, recordTags);
      if (active) {
        setTags(data);
      }
    };
    load().catch(() => {
      if (active) {
        setProblem("Couldn’t load tags.");
      }
    });
    return () => {
      active = false;
    };
  }, [fate, kind, recordId]);
  const change = async (categoryId: string, applied: boolean | null) => {
    setBusy(true);
    setProblem("");
    try {
      const result = await unwrapMutation(
        fate.mutations.recordTags.change({
          input: { kind, recordId, categoryId, applied },
          view: TagView,
        }),
      );
      setTags(ZResponse.parse(result));
    } catch (error) {
      setProblem(AppError.parseError(error).userMessage ?? "Couldn’t save the tag. Try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      {tags ? (
        <RecordTagPicker
          choices={tags.choices}
          busy={busy}
          onChange={tags.canEdit ? (id, applied) => void change(id, applied) : undefined}
        />
      ) : (
        !problem && <Skeleton height={20} width={120} />
      )}
      {problem && (
        <Text size="sm" c="red" role="alert">
          {problem}
        </Text>
      )}
    </>
  );
};
