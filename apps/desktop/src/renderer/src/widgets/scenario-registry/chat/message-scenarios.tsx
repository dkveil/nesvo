import { attachmentMediaTypes } from '@nesvo/contracts';
import type { Scenario } from '../scenario';
import { primePullRequestDetails } from '@/entities/pull-request/use-pull-request-details';
import { buildPullRequest } from '../fixtures/pull-requests';
import { FIXTURE_HASH } from '../fixtures/fixture-id';
import {
  byLabel,
  previewHover,
  press,
  pressKey,
  query,
  settle,
  waitFor,
} from '../scenario-play';
import {
  completedConversation,
  LOGIN_PROMPT,
  previousTurn,
  runningConversation,
} from './chat-sessions';
import { conversationScenario } from './conversation-scenario';
import { KNOWN_INBOX_ID, KNOWN_SESSION_ID } from './message-link-scope';

const LONG_PROMPT = Array.from(
  { length: 30 },
  (_, index) =>
    `${index + 1}. Check that the login form keeps the typed value and shows the right message for case ${index + 1}.`,
).join('\n');

const MARKDOWN_REPLY = `## What changed

The form now tracks whether the email field was **touched**.

### Steps

1. Added a \`touched\` state.
2. Toggled the error on blur.
3. Added a test.

- Works with keyboard navigation
- Keeps the typed password

> The signup form already behaves this way.

| File | Change |
| --- | --- |
| login-form.tsx | blur handler |
| login-form.test.tsx | new test |

---

Done.`;

const CODE_REPLY = `Here is the change:

\`\`\`tsx
export const EmailField = ({ value, onChange }: EmailFieldProps) => {
  const [touched, setTouched] = useState(false);
  const valid = isEmail(value);
  return (
    <>
      <input value={value} onChange={onChange} onBlur={() => setTouched(true)} />
      <p id="email-error" hidden={!touched || valid}>Enter a valid email address.</p>
    </>
  );
};
\`\`\`

And a long single line that should scroll or wrap: \`${'x'.repeat(40)}\``;

const LARGE_CODE_REPLY = `Generated fixture data:\n\n\`\`\`json\n${JSON.stringify(
  Array.from({ length: 900 }, (_, index) => ({
    id: index,
    email: `user${index}@atlas.dev`,
  })),
  null,
  2,
)}\n\`\`\``;

const LINKS_REPLY = `Links:

- External: [Testing Library docs](https://testing-library.com/docs/)
- Local preview: http://localhost:5173/login
- Session: [release coordinator](nesvo://session/${KNOWN_SESSION_ID})
- Missing session: [old session](nesvo://session/5ce09999-0000-4000-8000-000000000099)
- Inbox rule: [review rule](nesvo://inbox/${KNOWN_INBOX_ID})
- Pull request: https://github.com/atlas/atlas-web/pull/482
- Issue: https://github.com/atlas/atlas-web/issues/77`;

const IMAGE_DATA_URL =
  'data:image/svg+xml;base64,' +
  btoa(
    '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="120"><rect width="240" height="120" fill="#0f9488"/><text x="20" y="66" font-size="20" fill="#fff">Login form</text></svg>',
  );

const attachment = (
  name: string,
  mediaType: (typeof attachmentMediaTypes)[number],
  index: number,
  offset?: number,
) => ({
  id: String(index).repeat(64).slice(0, 64),
  mediaType,
  size: 48_200 + index,
  name,
  ...(offset == null ? {} : { offset }),
});

const skill = (delivery: 'native' | 'instructions') => ({
  id: 'project:review-checklist',
  name: 'review-checklist',
  path: '.agents/skills/review-checklist/SKILL.md',
  source: 'project' as const,
  delivery,
  contentHash: FIXTURE_HASH,
});

export const messageScenarios: Scenario[] = [
  conversationScenario('U01', 'Short operator message', 401, factory => ({
    session: completedConversation(factory),
  })),
  conversationScenario(
    'U02',
    'Long prompt clamped with Show more',
    402,
    factory => {
      const runId = factory.runId();
      return {
        session: completedConversation(factory, {}, [
          factory.operator(LONG_PROMPT, { runId }),
          factory.agent('I checked all thirty cases.', { runId }),
        ]),
      };
    },
  ),
  conversationScenario(
    'U03',
    'Message with a native skill chip',
    403,
    factory => {
      const runId = factory.runId();
      return {
        session: completedConversation(factory, {}, [
          factory.operator('Review the login changes.', {
            runId,
            skillId: 'project:review-checklist',
            skill: skill('native'),
          }),
          factory.agent('The checklist passes.', { runId }),
        ]),
      };
    },
  ),
  conversationScenario(
    'U04',
    'Skill sent as shared instructions to Claude Code',
    404,
    factory => {
      const runId = factory.runId();
      return {
        session: completedConversation(
          factory,
          { provider: 'Claude Code', model: 'sonnet' },
          [
            factory.operator('Review the login changes.', {
              runId,
              skillId: 'project:review-checklist',
              skill: skill('instructions'),
            }),
            factory.agent('The checklist passes.', { runId }),
          ],
        ),
      };
    },
  ),
  conversationScenario('U05', 'Unresolved skill request', 405, factory => {
    const runId = factory.runId();
    return {
      session: completedConversation(factory, {}, [
        factory.operator('Use the release skill.', {
          runId,
          skillId: 'project:release-notes',
        }),
        factory.agent('I could not find that skill.', { runId }),
      ]),
    };
  }),
  conversationScenario(
    'U06',
    'Steering messages from you and from the coordinator',
    406,
    factory => {
      const runId = factory.runId();
      return {
        parentTitle: 'Coordinate release checks',
        session: completedConversation(factory, { role: 'worker' }, [
          factory.operator(LOGIN_PROMPT, { runId }),
          factory.operator('Also keep the password after a failed attempt.', {
            runId,
            origin: 'steering',
            steering: {
              senderSessionId: null,
              deliveredAt: factory.clock.minutesAgo(3),
            },
          }),
          factory.operator('Skip the signup form for now.', {
            runId,
            origin: 'steering',
            steering: {
              senderSessionId: KNOWN_SESSION_ID,
              deliveredAt: factory.clock.minutesAgo(2),
            },
          }),
          factory.agent('Both changes are in.', { runId }),
        ]),
      };
    },
  ),
  conversationScenario(
    'U07',
    'Coordinator wake and external wake messages',
    407,
    factory => {
      const runId = factory.runId();
      const second = factory.runId();
      return {
        session: completedConversation(factory, { role: 'orchestrator' }, [
          factory.operator('Workers finished: 2 completed.', {
            runId,
            origin: 'coordinator-wake',
          }),
          factory.agent('Both workers are done. Merging results.', { runId }),
          factory.operator('New comment on pull request #482.', {
            runId: second,
            origin: 'external-wake',
          }),
          factory.agent('I replied to the review comment.', { runId: second }),
        ]),
      };
    },
  ),
  conversationScenario('U08', 'Message started by a workflow', 408, factory => {
    const runId = factory.runId();
    return {
      session: completedConversation(factory, {}, [
        factory.operator('Run step typecheck for task Login form validation.', {
          runId,
          origin: 'workflow',
        }),
        factory.agent('Typecheck passed.', { runId }),
      ]),
    };
  }),
  conversationScenario(
    'U09',
    'Attachments strip: images and files',
    409,
    factory => {
      const runId = factory.runId();
      return {
        session: completedConversation(factory, {}, [
          factory.operator('Here are the screenshots and the log.', {
            runId,
            attachments: [
              attachment('login-error.png', 'image/png', 1),
              attachment('signup.png', 'image/png', 2),
              attachment('server.log', 'application/octet-stream', 3),
              attachment('spec.pdf', 'application/pdf', 4),
            ],
          }),
          factory.agent('The log shows the validation runs twice.', { runId }),
        ]),
      };
    },
  ),
  conversationScenario(
    'U10',
    'Inline attachment tokens inside text',
    410,
    factory => {
      const runId = factory.runId();
      const body = 'Compare  with  and check the log  please.';
      return {
        session: completedConversation(factory, {}, [
          factory.operator(body, {
            runId,
            attachments: [
              attachment('before.png', 'image/png', 5, 8),
              attachment('after.png', 'image/png', 6, 15),
              attachment('server.log', 'application/octet-stream', 7, 33),
            ],
          }),
          factory.agent('The after screenshot shows the fix.', { runId }),
        ]),
      };
    },
  ),
  conversationScenario('U11', 'File references in a message', 411, factory => {
    const runId = factory.runId();
    return {
      session: completedConversation(factory, {}, [
        factory.operator(
          'Check `src/login/login-form.tsx` and `src/login/use-login.ts:42`.',
          { runId },
        ),
        factory.agent(
          'Both files are fine. See `src/login/login-form.tsx` line 40 and `docs/missing.md`.',
          { runId },
        ),
      ]),
    };
  }),
  conversationScenario(
    'U12',
    'Code comment cards sent from a diff',
    412,
    factory => {
      const runId = factory.runId();
      return {
        session: completedConversation(factory, {}, [
          factory.operator('Describe what to do with the code comments.', {
            runId,
            codeComments: [
              {
                id: factory.id(),
                path: 'src/login/login-form.tsx',
                side: 'new',
                startLine: 41,
                endLine: 42,
                body: 'Use the shared Field component here.',
                snippet:
                  '<p id="email-error" hidden={!touched || valid}>\n  Enter a valid email address.',
              },
              {
                id: factory.id(),
                path: 'src/login/use-login.ts',
                side: 'old',
                startLine: 12,
                endLine: 12,
                body: 'Why remove this guard?',
                snippet: '',
              },
            ],
          }),
          factory.agent('I moved the message into Field and kept the guard.', {
            runId,
          }),
        ]),
      };
    },
  ),
  conversationScenario(
    'U13',
    'Attachment menu: Open and Show in folder',
    413,
    factory => {
      const runId = factory.runId();
      return {
        session: completedConversation(factory, {}, [
          factory.operator('Here is the log.', {
            runId,
            attachments: [
              attachment('server.log', 'application/octet-stream', 8),
            ],
          }),
          factory.agent('Thanks.', { runId }),
        ]),
      };
    },
    {
      play: async root => {
        const trigger = await waitFor(() =>
          query(root, '[aria-haspopup="menu"][aria-label*="server.log"]'),
        );
        pressKey(trigger, 'Enter');
      },
    },
  ),
  conversationScenario(
    'U14',
    'Prompt recall with ArrowUp',
    414,
    factory => ({
      session: completedConversation(factory, {}, [
        ...previousTurn(factory),
        ...factory.exchange(LOGIN_PROMPT, 'Fixed.', { minutesAgo: 10 }),
      ]),
    }),
    {
      play: async root => {
        const editor = await waitFor(() => query(root, '[role="textbox"]'));
        editor?.focus();
        pressKey(editor, 'ArrowUp');
      },
    },
  ),
  conversationScenario('A01', 'Plain paragraph reply', 421, factory => ({
    session: completedConversation(factory),
  })),
  conversationScenario(
    'A02',
    'Markdown headings, lists, table, quote, rule',
    422,
    factory => {
      const runId = factory.runId();
      return {
        session: completedConversation(factory, {}, [
          factory.operator('Summarise the change.', { runId }),
          factory.agent(MARKDOWN_REPLY, { runId }),
        ]),
      };
    },
    { height: 760 },
  ),
  conversationScenario(
    'A03a',
    'Fenced code with language, copy and wrap',
    423,
    factory => {
      const runId = factory.runId();
      return {
        session: completedConversation(factory, {}, [
          factory.operator('Show the code.', { runId }),
          factory.agent(CODE_REPLY, { runId }),
        ]),
      };
    },
  ),
  conversationScenario(
    'A03b',
    'Large code block without highlighting',
    424,
    factory => {
      const runId = factory.runId();
      return {
        session: completedConversation(factory, {}, [
          factory.operator('Generate fixture data.', { runId }),
          factory.agent(LARGE_CODE_REPLY, { runId }),
        ]),
      };
    },
  ),
  conversationScenario(
    'A04',
    'Inline code and file chips after the file is found',
    425,
    factory => {
      const runId = factory.runId();
      return {
        session: completedConversation(factory, {}, [
          factory.operator('Where is the validation?', { runId }),
          factory.agent(
            'It lives in `src/login/login-form.tsx` and uses `isEmail()`. The old notes in `docs/validation.md` are gone.',
            { runId },
          ),
        ]),
      };
    },
  ),
  conversationScenario(
    'A05',
    'Links: external, preview, session and inbox chips',
    426,
    factory => {
      const runId = factory.runId();
      return {
        session: completedConversation(factory, {}, [
          factory.operator('Collect the links.', { runId }),
          factory.agent(LINKS_REPLY, { runId }),
        ]),
      };
    },
  ),
  conversationScenario(
    'A06',
    'GitHub pull request chip while details load',
    427,
    factory => {
      const runId = factory.runId();
      return {
        session: completedConversation(factory, {}, [
          factory.operator('Open a pull request.', { runId }),
          factory.agent(
            'Opened https://github.com/atlas/atlas-web/pull/482 for review.',
            { runId },
          ),
        ]),
      };
    },
  ),
  conversationScenario('A07', 'Task list checkboxes', 428, factory => {
    const runId = factory.runId();
    return {
      session: completedConversation(factory, {}, [
        factory.operator('What is left?', { runId }),
        factory.agent(
          '- [x] Show the error after blur\n- [x] Add a test\n- [ ] Update the signup form\n- [ ] Ask design about the copy',
          { runId },
        ),
      ]),
    };
  }),
  conversationScenario('A08', 'Image in markdown', 429, factory => {
    const runId = factory.runId();
    return {
      session: completedConversation(factory, {}, [
        factory.operator('Draw the layout.', { runId }),
        factory.agent(
          `Here is the layout:\n\n![Login layout](${IMAGE_DATA_URL})`,
          {
            runId,
          },
        ),
      ]),
    };
  }),
  conversationScenario(
    'A09',
    'Copy message on hover',
    430,
    factory => ({ session: completedConversation(factory) }),
    {
      play: async root => {
        const article = await waitFor(() => query(root, 'article', 1));
        previewHover(article);
        await settle();
        press(byLabel(root, 'Copy message'));
      },
    },
  ),
  conversationScenario(
    'A10',
    'Delegation reply hidden, empty reply',
    431,
    factory => {
      const runId = factory.runId();
      return {
        session: completedConversation(
          factory,
          { role: 'orchestrator', delegationEnabled: true },
          [
            factory.operator('Split the audit between two workers.', {
              runId,
            }),
            factory.agent(
              'Codex delegation results:\n```json\n[{"tool":"session_delegate","result":{"ok":true}}]\n```',
              { runId },
            ),
            factory.operator('Summarise.', { runId: factory.runId() }),
            factory.agent('', { runId: factory.runId() }),
          ],
        ),
      };
    },
  ),
  conversationScenario(
    'A11',
    'Cost warning and usage warning notices',
    432,
    factory => {
      const runId = factory.runId();
      return {
        session: completedConversation(factory, {}, [
          factory.operator(LOGIN_PROMPT, { runId }),
          factory.agent('Done.', {
            runId,
            costWarning:
              'This turn cost $4.20, above the $2.00 warning for this session.',
            usageWarning:
              'Codex reported 91% of the 5-hour limit used. It resets at 4:30 PM.',
          }),
        ]),
      };
    },
  ),
  conversationScenario('A12', 'Browser unavailable notice', 433, factory => {
    const runId = factory.runId();
    return {
      session: completedConversation(
        factory,
        { provider: 'Claude Code', model: 'haiku', browser: true },
        [
          factory.operator('Check the workspace status.', { runId }),
          factory.agent('The workspace is clean.', {
            runId,
            browserUnavailable: true,
          }),
        ],
      ),
    };
  }),
  conversationScenario(
    'T01',
    'Thinking row with trace',
    441,
    factory => ({ session: completedConversation(factory) }),
    {
      play: async root => {
        const summary = await waitFor(() => query(root, 'summary'));
        press(summary);
      },
    },
  ),
  conversationScenario(
    'T02',
    'Working before the first token',
    442,
    factory => ({ session: runningConversation(factory) }),
  ),
  conversationScenario(
    'GA-23b',
    'Pull request chip with live state and actions',
    443,
    (factory, { clock }) => {
      const pullRequests = [
        buildPullRequest(clock, 482),
        buildPullRequest(clock, 483, { state: 'merged' }),
        buildPullRequest(clock, 484, { checks: 'failing' }),
        buildPullRequest(clock, 485, { isDraft: true, checks: 'pending' }),
        buildPullRequest(clock, 486, { state: 'closed', checks: 'none' }),
      ];
      for (const pullRequest of pullRequests)
        primePullRequestDetails('local', pullRequest);
      const runId = factory.runId();
      return {
        session: completedConversation(factory, {}, [
          factory.operator('Which pull requests are still open?', { runId }),
          factory.agent(
            pullRequests.map(pullRequest => `- ${pullRequest.url}`).join('\n'),
            { runId },
          ),
        ]),
      };
    },
  ),
];
