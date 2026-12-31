import { planTagMerge } from "@graffiti/shared/tags/administration.ts";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { CopyButton } from "@graffiti/ui/CopyButton";
import { MapSection } from "@graffiti/ui/estate-map/MapSection";
import { CategoriesSection } from "@graffiti/ui/files/CategoriesSection";
import { FormRow } from "@graffiti/ui/FormRow";
import { FormBar } from "@graffiti/ui/forms/FormBar";
import { Section } from "@graffiti/ui/Section";
import { SettingsRow } from "@graffiti/ui/SettingsRow";
import { Button } from "@mantine/core";
import {
  MapTrifoldIcon,
  SparkleIcon,
  TagIcon,
  UserPlusIcon,
  UsersIcon,
} from "@phosphor-icons/react";
import { Fragment, useState } from "react";

import {
  addCategory,
  changeCategory,
  ESTATE_CATEGORIES,
} from "../../sketches/files/parts/estate-categories";
import { KESTREL_GARDENS } from "../../sketches/map/parts/kestrel-gardens";
import { EstateAiAccess } from "./estate-ai-access";
import { FILES_EMAIL } from "./files-email";
import type { MemberChanges } from "./member-list";
import { applyMemberChanges, MemberList } from "./member-list";
import { PEOPLE } from "./people";
import { isWideSetting, SettingControl } from "./setting-control";
import type { Setting, SettingsArea, SettingValue } from "./settings";
import { getInitialValues, isSameValue, TEAM_NAME } from "./settings";
import { SettingsPage } from "./settings-page";

type TeamSettingsProps = {
  areas: ReadonlyArray<SettingsArea>;
};

/** The estate's settings, with one bar that saves them all. */
export const TeamSettings = ({ areas }: TeamSettingsProps) => {
  const settings = areas.flatMap((area) => area.settings);
  const [saved, setSaved] = useState(() => getInitialValues(settings));
  const [values, setValues] = useState(saved);
  const [people, setPeople] = useState(PEOPLE);
  const [memberChanges, setMemberChanges] = useState<MemberChanges>({});

  const changedCount =
    settings.filter(({ key }) => !isSameValue(values[key] ?? null, saved[key] ?? null)).length +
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
          ...areas.flatMap((area) => (area.id === "general" ? [area, MEMBERS_LINK] : [area])),
          AI_ACCESS_LINK,
          MAP_LINK,
          CATEGORIES_LINK,
        ]}
      >
        {areas.map((area) => (
          <Fragment key={area.id}>
            <Section
              id={area.id}
              title={area.label}
              icon={area.icon}
              description={area.description}
              card
            >
              {area.id === "general" && <TeamPicture />}
              {area.id === "email" && <FilesByEmail />}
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
        <EstateAiAccess />
        <EstateMapSection />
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
      overview={{
        usage: categories.map(({ id }, i) => ({ id, total: i + 1 })),
        reviewed: 10,
        compared: 6,
        agreed: 5,
      }}
      onRestore={async ({ id, aliases }) =>
        setCategories((every) => every.map((tag) => (tag.id === id ? { ...tag, aliases } : tag)))
      }
      onMerge={async ({ from, to }) => {
        const source = categories.find((tag) => tag.id === from);
        const target = categories.find((tag) => tag.id === to);
        if (source && target) {
          const { aliases, filingRules } = planTagMerge(source, target, categories);
          setCategories((every) =>
            every.flatMap((tag) =>
              tag.id === from ? [] : [tag.id === to ? { ...tag, aliases, filingRules } : tag],
            ),
          );
        }
      }}
      categories={categories}
      onCreate={async (name) => {
        setCategories((every) => addCategory(every, name));
      }}
      onUpdate={async (id, draft) => setCategories((every) => changeCategory(every, id, draft))}
    />
  );
};

/** So does the map. */
const EstateMapSection = () => {
  const [estate, setEstate] = useState(KESTREL_GARDENS);

  return <MapSection estate={estate} onImport={async (file) => setEstate(file)} />;
};

const MEMBERS_LINK = { id: "members", label: "Members", icon: UsersIcon };

const AI_ACCESS_LINK = { id: "ai-access", label: "AI access", icon: SparkleIcon };

const MAP_LINK = { id: "map", label: "Map", icon: MapTrifoldIcon };

const CATEGORIES_LINK = { id: "categories", label: "Tags", icon: TagIcon };

const TeamPicture = () => (
  <SettingsRow
    label="Picture"
    value={<AccountAvatar name={TEAM_NAME} size={32} />}
    actions={
      <Button variant="default" size="xs">
        Upload
      </Button>
    }
  />
);

/** Whoever sets up the estate gives it its address, so nobody changes it here. */
const FilesByEmail = () => (
  <SettingsRow
    label="Files by email"
    description="Any member can forward an email here from the address they sign in with. Its PDFs and photos are added to Files."
    value={FILES_EMAIL}
    actions={<CopyButton value={FILES_EMAIL} label="Copy address" />}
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
    <SettingsRow label={setting.label} description={setting.description} value={control} />
  ) : (
    <FormRow label={setting.label} description={setting.description}>
      {control}
    </FormRow>
  );
};
