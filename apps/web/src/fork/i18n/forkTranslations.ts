import { loadOptionalChunk } from "~/lib/chunkReloadGuard";

/** Adds the fork's own strings to an upstream catalog; other languages show them in English. */
export async function withForkTranslations(locale: string, catalog: unknown): Promise<unknown> {
  if (locale !== "ru") return catalog;
  const fork: { default: object } = await loadOptionalChunk(() => import("./ru.json"));
  return { ...(catalog as object), ...fork.default };
}
