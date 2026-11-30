import { desktopReviewSchema, type DesktopReview } from '@nesvo/contracts';
import type { Session } from '@/entities/session';
import type { SessionFactory } from './sessions';

export const LOGIN_PATCH = `diff --git a/src/login/login-form.tsx b/src/login/login-form.tsx
index 3f9c2e1..8a7b6c5 100644
--- a/src/login/login-form.tsx
+++ b/src/login/login-form.tsx
@@ -36,9 +36,10 @@ export const LoginForm = () => {
   const [email, setEmail] = useState('');
+  const [touched, setTouched] = useState(false);
   const valid = isEmail(email);
   return (
     <form onSubmit={submit}>
-      <input value={email} onChange={change} />
-      <p id="email-error" hidden>
+      <input value={email} onChange={change} onBlur={() => setTouched(true)} />
+      <p id="email-error" hidden={!touched || valid}>
         Enter a valid email address.
       </p>
     </form>
diff --git a/src/login/login-form.test.tsx b/src/login/login-form.test.tsx
new file mode 100644
index 0000000..1c2d3e4
--- /dev/null
+++ b/src/login/login-form.test.tsx
@@ -0,0 +1,8 @@
+import { render, screen } from '@testing-library/react';
+import { LoginForm } from './login-form';
+
+test('shows the email error after blur', async () => {
+  render(<LoginForm />);
+  screen.getByLabelText('Email').blur();
+  expect(screen.getByText('Enter a valid email address.')).toBeVisible();
+});
`;

type ReviewOverrides = Partial<DesktopReview>;

export const buildReview = (
  factory: SessionFactory,
  session: Session,
  overrides: ReviewOverrides = {},
): DesktopReview =>
  desktopReviewSchema.parse({
    id: factory.id(),
    sessionId: session.id,
    runId: session.runId ?? factory.id(),
    version: 1,
    revision: 1,
    title: session.title,
    provider: session.provider,
    role: session.role,
    model: session.model,
    directory: session.directory,
    scope: null,
    task: 'Show the email error after the field loses focus.',
    summary:
      'The email error now appears on blur. Added a test for the visible message.',
    status: 'pending',
    decision: null,
    dependencies: [],
    diff: {
      status: 'complete',
      detail: null,
      patch: LOGIN_PATCH,
      files: [
        { path: 'src/login/login-form.tsx', kind: 'modified' },
        { path: 'src/login/login-form.test.tsx', kind: 'added' },
      ],
      fingerprint: 'b'.repeat(64),
    },
    createdAt: factory.clock.minutesAgo(8),
    updatedAt: factory.clock.minutesAgo(8),
    hostId: session.hostId,
    ...overrides,
  });
