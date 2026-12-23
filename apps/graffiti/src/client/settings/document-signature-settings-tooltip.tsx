import { HelpTip } from "@graffiti/ui/HelpTip";
import { InfoIcon } from "@phosphor-icons/react";

import tooltipClasses from "./settings-tooltip.module.css";

export const DocumentSignatureSettingsTooltip = () => {
  return (
    <HelpTip label="About signature types" icon={InfoIcon} size={16}>
      <div className={tooltipClasses.tooltip}>
        <h2>
          <strong>Signature types</strong>
        </h2>

        <p>The types of signatures that recipients are allowed to use when signing the document.</p>

        <ul className={tooltipClasses.list}>
          <li>
            <strong>Drawn</strong>
            {" - "}
            A signature that is drawn using a mouse or stylus.
          </li>
          <li>
            <strong>Typed</strong>
            {" - "}
            A signature that is typed using a keyboard.
          </li>
          <li>
            <strong>Uploaded</strong>
            {" - "}
            A signature that is uploaded from a file.
          </li>
        </ul>
      </div>
    </HelpTip>
  );
};
