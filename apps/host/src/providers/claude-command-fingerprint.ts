import { lstat, readdir, realpath } from 'node:fs/promises';
import { basename, join } from 'node:path';

type Source = { path: string; depth: number; skillRoot?: boolean };

export async function claudeCommandFingerprint(
  roots: readonly string[],
  signal: AbortSignal,
): Promise<string | null> {
  const entries: unknown[] = [];
  const sources: Source[] = roots.map(path => ({
    path,
    depth: 0,
    skillRoot: basename(path) === 'skills',
  }));
  const visit = async ({ path, depth, skillRoot }: Source) => {
    signal.throwIfAborted();
    if (depth > 12) throw new Error('Command tree exceeds cache limits.');
    const info = await lstat(path).catch((error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') return null;
      throw error;
    });
    if (!info) return { signature: [path], children: [] };
    const signature = [path, info.size, info.mtimeMs, info.ctimeMs];
    let children: Source[] = [];
    if (info.isSymbolicLink()) {
      children = [{ path: await realpath(path), depth: depth + 1, skillRoot }];
    } else if (info.isDirectory()) {
      const names = await readdir(path, { withFileTypes: true });
      children = names
        .filter(entry =>
          skillRoot
            ? entry.isDirectory() || entry.isSymbolicLink()
            : entry.isDirectory() ||
              entry.isSymbolicLink() ||
              entry.name.endsWith('.md'),
        )
        .sort((a, b) => a.name.localeCompare(b.name))
        .map(({ name }) => ({
          path: join(path, name, ...(skillRoot ? ['SKILL.md'] : [])),
          depth: depth + 1,
        }));
    }
    return { signature, children };
  };

  try {
    for (let cursor = 0; cursor < sources.length;) {
      if (sources.length > 4000) return null;
      const batch = await Promise.all(
        sources.slice(cursor, cursor + 32).map(visit),
      );
      cursor += batch.length;
      for (const { signature, children } of batch) {
        entries.push(signature);
        sources.push(...children);
      }
    }
    return JSON.stringify(entries);
  } catch {
    signal.throwIfAborted();
    return null;
  }
}
