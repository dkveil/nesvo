# Nesvo Next desktop rules

- Follow docs/next/SPEC.md and the host rules in apps/host-next/AGENTS.md.
- Never import from the old workspaces. The renderer never imports Node, Electron or the host.
- Keep sandbox, contextIsolation and no nodeIntegration. Navigation and window.open stay denied.
- The CSP stays at least as strict as the old desktop policy; tests/window.test.mjs guards it.
- The preload exposes named methods only, one IPC channel per method, validated with Zod. No generic channel.
- Main checks that every IPC call comes from the main frame of the app window.
- Use the components in src/renderer/src/shared/ui, copied from the old desktop (N43), and the rules of docs/design-system.md. Do not hand-roll controls.
- Black is the primary appearance. Keep the workspace minimal and conversation-first.
- Agent Markdown is sanitized: no raw HTML, no remote images, links open only http and https externally.
- Every screen in scope is exercised by scripts/next-smoke.mjs against the built app.
