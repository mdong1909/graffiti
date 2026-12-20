import { createPdfCanvas, pdfCanvasToDomCanvas } from '@graffiti/pdf-canvas';
import { Konva } from 'konva/lib/_CoreInternals';

Konva.Util['createCanvasElement'] = () => pdfCanvasToDomCanvas(createPdfCanvas(300, 300));

// Server-side images are built from bytes (see load-content-images and the signature renderer), never from a URL.
Konva.Util.createImageElement = () => {
  throw new Error('Images are created from bytes on the server');
};

// The scene is drawn once, explicitly. Batched redraws fire on a timer after the render returned, outside any error handling.
Konva.autoDrawEnabled = false;

Konva._renderBackend = '@graffiti/pdf-canvas';

export default Konva;
