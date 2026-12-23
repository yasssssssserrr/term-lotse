import { makeRelease, WANTED, type Release } from "./dictionary.ts";
import { decode } from "./text.ts";

/** Finds every release below the chosen folder; other files are not opened. */
export async function readReleases(files: Iterable<File>): Promise<{ releases: Release[]; problems: string[] }> {
  const folders = new Map<string, File[]>();
  for (const file of files) {
    if (!WANTED.includes(file.name.toLowerCase())) continue;
    const folder = file.webkitRelativePath.split("/").slice(0, -1).join("/");
    folders.set(folder, [...(folders.get(folder) ?? []), file]);
  }
  const releases: Release[] = [];
  const problems: string[] = [];
  for (const [folder, list] of folders) {
    const texts: Record<string, string> = {};
    const encodings = new Set<string>();
    for (const file of list) {
      const { text, encoding } = decode(new Uint8Array(await file.arrayBuffer()));
      texts[file.name.toLowerCase()] = text;
      encodings.add(encoding);
    }
    try {
      releases.push(makeRelease(folder, texts, [...encodings].sort().join(" / ")));
    } catch (e) {
      problems.push(e instanceof Error ? e.message : String(e));
    }
  }
  return { releases, problems };
}
