import { PICTURES, type PictureName } from "./pictures";

// The page and a worker have different globals, and TypeScript only knows the page's here.
const scope = self as unknown as {
  onmessage: (event: MessageEvent<PictureName>) => void;
  postMessage(message: Uint8Array, transfer: Transferable[]): void;
};

scope.onmessage = ({ data: name }) => {
  const pixels = PICTURES[name].draw();
  scope.postMessage(pixels, [pixels.buffer]);
};
