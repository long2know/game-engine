export function activeTitle(): string | undefined {
  return document.querySelector<HTMLMetaElement>('meta[name="title-slug"]')?.content;
}

export function titleAssetBase(entryUrl: string | URL = document.baseURI): URL {
  return new URL('./', entryUrl);
}
