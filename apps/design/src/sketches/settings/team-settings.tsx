import { CategoriesSection } from "@graffiti/ui/files/CategoriesSection";
import { FormRow } from "@graffiti/ui/FormRow";
import { FormBar } from "@graffiti/ui/forms/FormBar";
import { Section } from "@graffiti/ui/Section";
import { SettingsRow } from "@graffiti/ui/SettingsRow";
import { Avatar, Button } from "@mantine/core";
import { TagIcon, UserPlusIcon, UsersIcon } from "@phosphor-icons/react";
import { Fragment, useState } from "react";

import type { MemberChanges } from "../../estate/settings/member-list";
import { applyMemberChanges, MemberList } from "../../estate/settings/member-list";
import { PEOPLE } from "../../estate/settings/people";
import { isWideSetting, SettingControl } from "../../estate/settings/setting-control";
import type { Setting, SettingValue } from "../../estate/settings/settings";
import {
  getInitialValues,
  isSameValue,
  TEAM_AREAS,
  TEAM_NAME,
} from "../../estate/settings/settings";
import { SettingsPage } from "../../estate/settings/settings-page";
import { ESTATE_CATEGORIES } from "../files/parts/estate-categories";
import type { SketchInfo } from "../sketch";

export const sketch: SketchInfo = {
  title: "Estate settings",
  summary:
    "Gravity’s page with every control ready to use, and one bar that saves them all, members included. A member’s row opens to manage their account.",
  tradeOff:
    "Changing several is quick, but nothing says who changed what, and leaving can lose your edits.",
  status: "approved",
  order: 1,
};

export const Sketch = () => {
  const [saved, setSaved] = useState(INITIAL);
  const [values, setValues] = useState(INITIAL);
  const [people, setPeople] = useState(PEOPLE);
  const [memberChanges, setMemberChanges] = useState<MemberChanges>({});

  const changedCount =
    SETTINGS.filter(({ key }) => !isSameValue(values[key] ?? null, saved[key] ?? null)).length +
    Object.keys(memberChanges).length;

  const onUndo = () => {
    setValues(saved);
    setMemberChanges({});
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        setSaved(values);
        setPeople(applyMemberChanges(people, memberChanges));
        setMemberChanges({});
      }}
    >
      <SettingsPage
        title={`${TEAM_NAME} settings`}
        scope="team"
        sections={[
          ...TEAM_AREAS.flatMap((area) => (area.id === "general" ? [area, MEMBERS_LINK] : [area])),
          CATEGORIES_LINK,
        ]}
      >
        {TEAM_AREAS.map((area) => (
          <Fragment key={area.id}>
            <Section
              id={area.id}
              title={area.label}
              icon={area.icon}
              description={area.description}
              card
            >
              {area.id === "general" && <TeamPicture />}
              {area.settings.map((setting) => (
                <OpenSetting
                  key={setting.key}
                  setting={setting}
                  value={values[setting.key] ?? setting.initial}
                  onChange={(value) => setValues({ ...values, [setting.key]: value })}
                />
              ))}
            </Section>
            {area.id === "general" && (
              <Section
                id="members"
                title="Members"
                icon={UsersIcon}
                description="Everyone with an account, past members included. Open one to manage it."
                action={
                  <Button variant="default" size="xs" leftSection={<UserPlusIcon size={14} />}>
                    Invite
                  </Button>
                }
              >
                <MemberList people={people} changes={memberChanges} onChange={setMemberChanges} />
              </Section>
            )}
          </Fragment>
        ))}
        <Categories />
        {changedCount > 0 && (
          <FormBar
            status={changedCount === 1 ? "1 unsaved change" : `${changedCount} unsaved changes`}
          >
            <Button variant="default" size="xs" onClick={onUndo}>
              Undo
            </Button>
            <Button type="submit" size="xs">
              Save changes
            </Button>
          </FormBar>
        )}
      </SettingsPage>
    </form>
  );
};

/** Each saves on its own, apart from the page's bar. */
const Categories = () => {
  const [categories, setCategories] = useState(ESTATE_CATEGORIES);

  return (
    <CategoriesSection
      categories={categories}
      onCreate={async (draft) => {
        setCategories((every) =>
          [...every, { id: crypto.randomUUID(), ...draft }].toSorted((a, b) =>
            a.name.localeCompare(b.name),
          ),
        );
      }}
      onUpdate={async (id, draft) =>
        setCategories((every) => every.map((each) => (each.id === id ? { id, ...draft } : each)))
      }
    />
  );
};

const MEMBERS_LINK = { id: "members", label: "Members", icon: UsersIcon };

const CATEGORIES_LINK = { id: "categories", label: "Categories", icon: TagIcon };

const TeamPicture = () => (
  <SettingsRow
    label="Picture"
    value={<Avatar name={TEAM_NAME} color="initials" size={32} />}
    actions={
      <Button variant="default" size="xs">
        Upload
      </Button>
    }
  />
);

type OpenSettingProps = {
  setting: Setting;
  value: SettingValue;
  onChange: (value: SettingValue) => void;
};

const OpenSetting = ({ setting, value, onChange }: OpenSettingProps) => {
  const control = <SettingControl setting={setting} value={value} onChange={onChange} />;

  return isWideSetting(setting) ? (
    <SettingsRow
      label={setting.label}
      description={setting.description}
      value={control}
      panel={false}
    />
  ) : (
    <FormRow label={setting.label} description={setting.description}>
      {control}
    </FormRow>
  );
};

const SETTINGS = TEAM_AREAS.flatMap(({ settings }) => settings);

const INITIAL = getInitialValues(SETTINGS);
