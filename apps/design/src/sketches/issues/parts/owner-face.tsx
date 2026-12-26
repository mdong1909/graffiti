import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { IssueOwnerMenu } from "@graffiti/ui/issues/IssueOwnerMenu";

import { PEOPLE, VIEWER } from "../../../estate/settings/people";

type OwnerFaceProps = {
  owner: string;
  size?: number;
};

export const OwnerFace = ({ owner, size = 28 }: OwnerFaceProps) => (
  <AccountAvatar name={owner} size={size} aria-label={owner} />
);

type OwnerMenuProps = {
  owner: string;
  onChange: (owner: string) => void;
};

export const OwnerMenu = ({ owner, onChange }: OwnerMenuProps) => (
  <IssueOwnerMenu
    hasShortcut
    owner={toPerson(owner)}
    people={PEOPLE.map(({ name }) => toPerson(name))}
    viewerId={VIEWER}
    onChange={onChange}
  />
);

/** Whoever the viewer can tag in an update. */
export const TAGGABLE = PEOPLE.filter(({ name }) => name !== VIEWER).map(({ name }) => ({
  id: name,
  name,
  face: <AccountAvatar name={name} size={28} />,
}));

const toPerson = (name: string) => ({
  id: name,
  name,
  face: <AccountAvatar name={name} size={20} />,
});
