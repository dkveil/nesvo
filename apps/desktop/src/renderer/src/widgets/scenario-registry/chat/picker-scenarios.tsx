import {
  claudeCommandListSchema,
  codexStatusSchema,
  skillCatalogSchema,
} from '@nesvo/contracts';
import { ModelPicker } from '@/features/new-thread/model-picker';
import { SelectSkill } from '@/features/select-skill';
import { Input } from '@/shared/ui/input';
import { buildProviderStates } from '../fixtures/provider-states';
import { stubApi } from '../fixtures/stub-api';
import { byText, press, waitFor } from '../scenario-play';
import type { Scenario } from '../scenario';

const noop = () => undefined;
const sessionId = 'c22f0e2b-72bb-49c7-9960-a4ad567cdb17';

export const pickerScenarios: Scenario[] = [
  { id: 'M20', name: 'Codex provider mark', status: 'ready' },
  { id: 'M21', name: 'Codex is not installed', status: 'missing' },
  { id: 'M22', name: 'Codex is not signed in', status: 'unauthenticated' },
  { id: 'M23', name: 'Provider error details expanded', status: 'error' },
].map(({ id, name, status }) => ({
  id,
  name,
  width: 'chat',
  height: 480,
  overlay: true,
  render: ({ clock }) => {
    const statuses = buildProviderStates(clock);
    if (status !== 'ready') {
      statuses.Codex.status = codexStatusSchema.parse({
        status,
        version: status === 'missing' ? null : '0.167.0',
        models: [],
        detail:
          status === 'error'
            ? 'Codex exited while checking the account. The process closed before returning an account or model catalog.'
            : null,
      });
    }
    return (
      <div className="p-8">
        <ModelPicker
          provider="Codex"
          model={status === 'ready' ? 'gpt-5.5' : 'default'}
          effort={status === 'ready' ? 'medium' : ''}
          statuses={statuses}
          open
          onChange={noop}
          onRefreshProvider={noop}
          onOpenProviderSettings={noop}
        />
      </div>
    );
  },
  ...(id === 'M23' && {
    play: async () => {
      const button = await waitFor(() =>
        byText(document.body, 'button', 'Show details'),
      );
      if (!button) throw new Error('Provider details control is missing.');
      press(button);
    },
  }),
}));

export const slashScenarios: Scenario[] = [false, true].map(loaded => ({
  id: loaded ? 'M25' : 'M24',
  name: loaded ? 'Slash menu with commands' : 'Slash menu loading',
  width: 'chat',
  height: 380,
  overlay: true,
  render: ({ clock }) => {
    const checkedAt = clock.minutesAgo(0);
    const api = loaded
      ? stubApi({
          discoverSkills: async () =>
            skillCatalogSchema.parse({
              sessionId,
              provider: 'Claude Code',
              method: 'library',
              status: 'ready',
              skills: [],
              issues: [],
              truncated: false,
              invocationSupported: true,
              checkedAt,
            }),
          listClaudeCommands: async () =>
            claudeCommandListSchema.parse({
              sessionId,
              status: 'ready',
              detail: null,
              projectCommands: true,
              checkedAt,
              commands: [
                {
                  name: 'review',
                  description: 'Review changes in this branch.',
                  argumentHint: null,
                },
                {
                  name: 'ship',
                  description: 'Prepare release notes.',
                  argumentHint: '[version]',
                },
              ],
            }),
        })
      : stubApi();
    return (
      <div className="flex h-full flex-col justify-end p-8">
        <SelectSkill
          scope={{
            hostId: 'local',
            provider: 'Claude Code',
            input: { sessionId },
          }}
          api={api}
          nativeCommands
          draft="/"
          onSelect={noop}
          onFocusMessage={noop}
        >
          {({ anchor, inputAria, onKeyDown }) =>
            anchor(
              <Input
                aria-label="Message"
                value="/"
                readOnly
                {...inputAria}
                onKeyDown={onKeyDown}
              />,
            )
          }
        </SelectSkill>
      </div>
    );
  },
  play: async () => {
    const text = loaded ? '/review' : 'Loading';
    if (
      !(await waitFor(() =>
        byText(
          document.body,
          loaded ? '[role="option"]' : '[data-slot="status-message"]',
          text,
        ),
      ))
    )
      throw new Error(`Slash menu did not show ${text}.`);
  },
}));
