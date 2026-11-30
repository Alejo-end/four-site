// Decodes a clip's sprite sheet into grey levels, off the main thread, so a
// sheet of a million pixels never holds up a scroll.
// in: { id, url }   out: { id, levels } (its buffer transferred) or { id, error }

const LEVEL = new Uint8Array(256);
for (let v = 0; v < 256; v++) LEVEL[v] = Math.min(15, Math.round(v / 17));

self.onmessage = async (e: MessageEvent<{ id: string; url: string }>) => {
  const { id, url } = e.data;
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    const bmp = await createImageBitmap(await r.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
    const c = new OffscreenCanvas(bmp.width, bmp.height);
    const g = c.getContext("2d", { willReadFrequently: true })!;
    g.drawImage(bmp, 0, 0);
    bmp.close();
    const px = g.getImageData(0, 0, c.width, c.height).data;
    const levels = new Uint8Array(c.width * c.height);
    for (let i = 0, j = 0; j < levels.length; i += 4, j++) levels[j] = LEVEL[px[i]];
    (self as unknown as Worker).postMessage({ id, levels }, [levels.buffer]);
  } catch (err) {
    (self as unknown as Worker).postMessage({ id, error: String(err) });
  }
};
