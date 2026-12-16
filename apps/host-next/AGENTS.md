# Nesvo Next host rules

- Follow docs/next/SPEC.md. Record decisions in docs/next/DECISIONS.md and proof in docs/next/STATUS.md.
- Never import from apps/host, apps/desktop, apps/web, apps/mobile-client, apps/design-system or packages/contracts. ESLint enforces this.
- No source or test file exceeds 600 lines. Split by responsibility, never raise the limit.
- TypeScript strict with erasable syntax only: no enums, namespaces or parameter properties. No `any`, no `@ts-ignore`.
- Relative imports carry the `.ts` extension so Node runs the sources directly.
- Every request goes through one router module per domain in src/routing. No handler serves every method.
- Request and event shapes live in packages/contracts-next and are validated with Zod on both sides.
- Validate every provider boundary with Zod. CLI prose is never a trusted command.
- Provider details stay behind the adapter interface in src/providers/adapter.ts.
- Plan / Read-only is the default mode. Offer only modes the installed CLI reports. Full access needs the host switch and a session confirmation. Never answer or replay an approval automatically (N31 to N38).
- The host owns NESVO_NEXT_DATA_DIR exclusively and never touches the old app's data directory.
- Schema changes are new numbered migrations; the runner backs up before migrating.
- Restart never replays a turn or a decision.
- Tests run on provider fixtures with temporary data directories and a temporary HOME. No real provider calls.
- One test file per feature area in tests/, named after the area; every file runs through `bun run test:next`.
- Build nothing listed as out of scope in the SPEC, not even behind a flag.
