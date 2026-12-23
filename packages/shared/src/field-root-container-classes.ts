// Styled in `packages/ui/src/styles/theme.css`.
const FIELD_ROOT_CONTAINER_SHARED_CLASS_NAME = "field--FieldRootContainer field-card-container";

export const FIELD_ROOT_CONTAINER_PROBE_CLASS_NAME = `field--FieldRootContainerProbe ${FIELD_ROOT_CONTAINER_SHARED_CLASS_NAME}`;

/**
 * What `.field--FieldRootContainer`'s background in `theme.css` computes to. A probed background equal to this means
 * no custom field CSS is in effect, so the two must be kept in sync.
 */
export const FIELD_ROOT_CONTAINER_DEFAULT_BACKGROUND = "rgba(255, 255, 255, 0.9)";

/**
 * Selector for the element the probe is appended into when reading computed
 * field styles. It must be an ancestor of where real fields render so the probe
 * inherits the same CSS cascade (custom embed CSS is commonly scoped under
 * `.embed--Root` / `.embed--DocumentContainer`).
 */
export const FIELD_PROBE_ANCHOR_SELECTOR = ".embed--DocumentContainer";
