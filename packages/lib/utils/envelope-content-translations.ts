import { EnvelopeContentShapeType, EnvelopeContentType } from '../types/envelope-content-meta';

export const FRIENDLY_CONTENT_TYPE: Record<EnvelopeContentType, string> = {
  [EnvelopeContentType.TEXT]: 'Text',
  [EnvelopeContentType.LINE]: 'Line',
  [EnvelopeContentType.SHAPE]: 'Shape',
  [EnvelopeContentType.HIGHLIGHT]: 'Highlight',
  [EnvelopeContentType.IMAGE]: 'Image',
};

export const FRIENDLY_CONTENT_SHAPE_TYPE: Record<EnvelopeContentShapeType, string> = {
  [EnvelopeContentShapeType.RECTANGLE]: 'Rectangle',
};
