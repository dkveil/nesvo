import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';

const PROJECT_BROWSER_KEY = 'workflow_project_browser';

const settingSchema = z
  .strictObject({
    enabled: z.boolean(),
    revision: z.number().int().nonnegative(),
  })
  .catch({ enabled: false, revision: 0 });

export const PROJECT_BROWSER_REFUSAL =
  'Browser access must be declared in a step and workflow from your own workflows folder. Move them to the Global workflows folder, or turn on the "workflow-project-browser" setting on this computer to allow project workflows.';

export class WorkflowStepSettings {
  constructor(private readonly database: DatabaseSync) {}

  private read() {
    const row = this.database
      .prepare('SELECT value FROM metadata WHERE key = ?')
      .get(PROJECT_BROWSER_KEY);
    try {
      return settingSchema.parse(JSON.parse(String(row?.value ?? 'null')));
    } catch {
      return settingSchema.parse(null);
    }
  }

  projectBrowser(): boolean {
    return this.read().enabled;
  }

  projectBrowserRevision(): number {
    return this.read().revision;
  }

  setProjectBrowser(enabled: boolean): void {
    const { revision } = this.read();
    this.database
      .prepare(
        'INSERT INTO metadata (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      )
      .run(
        PROJECT_BROWSER_KEY,
        JSON.stringify({ enabled, revision: revision + 1 }),
      );
  }
}
