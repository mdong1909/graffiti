// @ts-nocheck -- it reads records, and there is no server to type them yet

import { view } from "react-fate";
import type { useView } from "react-fate";

import type { OnCall } from "../../records.ts";
import { PersonAvatarView, PersonNameView } from "../identity/views.ts";

/** Someone on call, as every on-call mark, link and row draws them. */
export const OnCallView = view<OnCall>()({
  id: true,
  ref: true,
  component: true,
  name: true,
  email: true,
  until: true,
  schedule: true,
  person: { ...PersonAvatarView, ...PersonNameView, id: true },
});

/** A list of who's on call; read it with `useListView`. */
export const OnCallListField = { items: { node: OnCallView } };

/** Someone on call, as `OnCallView` reads them. */
export type OnCallData = NonNullable<ReturnType<typeof useView<typeof OnCallView>>>;
