/**
 * Browser preview only: Skia's engine (canvaskit.wasm in /public) must be fetched before any
 * Skia screen draws, so every Skia screen is loaded after this. (On a phone, skia.ts is used.)
 */
let ready: Promise<void> | null = null;
export function loadSkia() {
  if (!ready)
    ready = import('@shopify/react-native-skia/lib/module/web').then(({ LoadSkiaWeb }) => LoadSkiaWeb({ locateFile: (f: string) => '/' + f })).then(() => undefined);
  return ready;
}
