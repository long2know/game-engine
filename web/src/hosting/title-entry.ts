export function titleAssetBase(entryUrl: string | URL = document.baseURI): URL {
  return new URL('./', entryUrl);
}
