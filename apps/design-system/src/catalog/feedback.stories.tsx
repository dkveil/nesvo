import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import type { Tone } from '@/entities/status/tone';
import { CalendarClock, Plus } from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty-state';
import { Kbd, KeyCombo } from '@/shared/ui/kbd';
import { Progress } from '@/shared/ui/progress';
import { Skeleton, SkeletonList } from '@/shared/ui/skeleton';
import { Spinner } from '@/shared/ui/spinner';
import { StatusDot } from '@/shared/ui/status-dot';
import { StatusMessage } from '@/shared/ui/status-message';
import { Toaster } from '@/shared/ui/sonner';
import { Toast } from '@/shared/ui/toast';
import {
  CatalogSection,
  Specimen,
  SpecimenRow,
  StateCaption,
} from './specimen';

const TONES: Tone[] = ['neutral', 'info', 'success', 'warning', 'error'];

const messages = {
  neutral: 'This folder has no workflows yet.',
  info: 'Applies from the next turn.',
  success: 'Workflow saved.',
  warning: 'The computer runs an older host.',
  error: 'Could not reach the computer.',
  loading: 'Loading branches…',
} satisfies Record<Tone | 'loading', string>;

const layouts = [
  ['compact', 'Compact'],
  ['padded', 'Padded'],
] as const;

function FeedbackSection() {
  return (
    <CatalogSection
      id="feedback"
      title="Status and feedback"
      description="Status colour comes from the success, info, warning and error foreground tokens. Destructive is reserved for actions that delete or discard."
    >
      <Specimen title="Badge" source="shared/ui/badge.tsx">
        <SpecimenRow label="soft · sm">
          {TONES.map(tone => (
            <Badge key={tone} tone={tone}>
              {tone}
            </Badge>
          ))}
        </SpecimenRow>
        <SpecimenRow label="outline · sm">
          {TONES.map(tone => (
            <Badge key={tone} tone={tone} appearance="outline">
              {tone}
            </Badge>
          ))}
        </SpecimenRow>
        <SpecimenRow label="xs">
          <Badge size="xs">
            <CalendarClock /> Scheduled
          </Badge>
          <Badge size="xs" tone="info" appearance="outline">
            Project
          </Badge>
          <Badge size="xs" tone="warning">
            Stale
          </Badge>
        </SpecimenRow>
        <SpecimenRow label="count">
          <Badge count={3} />
          <Badge count={128} />
          <Badge count={7} emphasis="muted" />
        </SpecimenRow>
      </Specimen>
      <div className="grid gap-3 lg:grid-cols-2">
        <Specimen title="StatusDot" source="shared/ui/status-dot.tsx">
          <SpecimenRow label="sm · md">
            {TONES.map(tone => (
              <StateCaption key={tone} label={tone}>
                <span className="flex items-center gap-1.5">
                  <StatusDot tone={tone} />
                  <StatusDot tone={tone} size="md" />
                </span>
              </StateCaption>
            ))}
          </SpecimenRow>
          <SpecimenRow label="hollow · spinner">
            <StateCaption label="offline">
              <StatusDot tone="neutral" variant="hollow" size="md" />
            </StateCaption>
            <StateCaption label="running">
              <StatusDot tone="info" variant="spinner" size="md" />
            </StateCaption>
            <StateCaption label="sm">
              <span className="flex items-center gap-1.5">
                <StatusDot tone="neutral" variant="hollow" />
                <StatusDot tone="info" variant="spinner" />
              </span>
            </StateCaption>
          </SpecimenRow>
          <SpecimenRow label="pulse · ring">
            <StatusDot tone="info" pulse label="Working" />
            <span className="relative inline-flex size-6 items-center justify-center rounded-full bg-highlight">
              <StatusDot
                tone="warning"
                ringClassName="border-background"
                className="absolute -right-0.5 -bottom-0.5"
              />
            </span>
          </SpecimenRow>
        </Specimen>
        <Specimen title="Kbd and Spinner" source="kbd.tsx · spinner.tsx">
          <SpecimenRow label="kbd">
            <Kbd>/</Kbd>
            <Kbd inverse>Esc</Kbd>
            <KeyCombo keys="Ctrl K" />
            <KeyCombo keys="Shift Tab" />
            <span className="inline-flex h-6 items-center gap-2 rounded-control bg-tooltip px-2 text-2xs text-tooltip-foreground">
              Tooltip tone
              <KeyCombo keys="Ctrl B" inverse />
            </span>
          </SpecimenRow>
          <SpecimenRow label="spinner">
            <Spinner />
            <Spinner className="size-4" />
            <Spinner label="Loading sample" className="text-info-foreground" />
          </SpecimenRow>
        </Specimen>
      </div>
      <Specimen title="Skeleton" source="shared/ui/skeleton.tsx">
        <div className="grid gap-x-8 gap-y-3 md:grid-cols-3">
          <StateCaption label="shapes · line, block">
            <div className="flex items-center gap-3">
              <Skeleton className="w-24" />
              <Skeleton shape="block" className="h-7 w-16" />
            </div>
          </StateCaption>
          <StateCaption label="SkeletonList · compact">
            <SkeletonList label="Loading sample files" rows={4} />
          </StateCaption>
          <StateCaption label="SkeletonList · two-line, no leading">
            <SkeletonList
              label="Loading sample sessions"
              density="two-line"
              leading={false}
              rows={3}
            />
          </StateCaption>
        </div>
      </Specimen>
      <Specimen title="Progress" source="shared/ui/progress.tsx">
        <div className="grid gap-x-8 gap-y-3 md:grid-cols-2">
          <StateCaption label="meter · success (sample 72%)">
            <Progress
              role="meter"
              aria-valuetext="Sample usage statistic"
              label="Sample allowance"
              value={72}
              tone="success"
              className="w-56"
            />
          </StateCaption>
          <StateCaption label="meter · warning (sample 31%)">
            <Progress
              role="meter"
              label="Sample allowance"
              value={31}
              tone="warning"
              className="w-56"
            />
          </StateCaption>
          <StateCaption label="meter · error (sample 8%)">
            <Progress
              role="meter"
              label="Sample allowance"
              value={8}
              tone="error"
              className="w-56"
            />
          </StateCaption>
          <StateCaption label="meter · stale">
            <Progress
              role="meter"
              label="Sample allowance"
              value={64}
              tone="success"
              stale
              className="w-56"
            />
          </StateCaption>
          <StateCaption label="meter · unavailable">
            <Progress
              role="meter"
              label="Sample allowance"
              value={null}
              className="w-56"
            />
          </StateCaption>
          <StateCaption label="progress · neutral 40%">
            <Progress label="Sample upload" value={40} className="w-56" />
          </StateCaption>
          <StateCaption label="progress · unavailable">
            <Progress label="Sample upload" value={null} className="w-56" />
          </StateCaption>
          <StateCaption label="progress · indeterminate">
            <Progress
              label="Sample check"
              value={null}
              tone="info"
              indeterminate
              className="w-56"
            />
          </StateCaption>
        </div>
      </Specimen>
      <Specimen title="StatusMessage" source="shared/ui/status-message.tsx">
        <div className="grid gap-3 md:grid-cols-2">
          <StateCaption label="Inline">
            {([...TONES, 'loading'] as const).map(tone => (
              <StatusMessage key={tone} tone={tone}>
                {messages[tone]}
              </StatusMessage>
            ))}
            <StatusMessage icon={false}>No leading icon</StatusMessage>
          </StateCaption>
          <StateCaption label="Notice">
            {([...TONES, 'loading'] as const).map(tone => (
              <StatusMessage
                key={tone}
                tone={tone}
                variant="notice"
                className="w-full"
              >
                {messages[tone]}
              </StatusMessage>
            ))}
          </StateCaption>
          <StateCaption label="Meta">
            {([...TONES, 'loading'] as const).map(tone => (
              <StatusMessage key={tone} tone={tone} variant="meta">
                {messages[tone]}
              </StatusMessage>
            ))}
          </StateCaption>
        </div>
        <StatusMessage
          variant="notice"
          tone="warning"
          announce="assertive"
          title="The file changed"
          actions={
            <Button variant="outline" size="xs">
              Reload
            </Button>
          }
        >
          Compare the current file before applying the changes.
        </StatusMessage>
      </Specimen>
      <Specimen
        title="StatusMessage layouts"
        source="shared/ui/status-message.tsx"
      >
        <div className="grid grid-cols-2 gap-2">
          {layouts.map(([layout, label]) => (
            <StatusMessage
              key={layout}
              layout={layout}
              className="rounded-control border"
            >
              {label}
            </StatusMessage>
          ))}
        </div>
      </Specimen>
      <Specimen title="Toast" source="shared/ui/toast.tsx · sonner.tsx">
        <ToastSpecimens />
      </Specimen>
      <Specimen title="EmptyState" source="shared/ui/empty-state.tsx">
        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-control border">
            <EmptyState
              size="md"
              icon={CalendarClock}
              title="No sample automations yet"
              description="Run a read-only prompt on a schedule. Results arrive in the Inbox for acceptance."
              action={
                <Button variant="secondary">
                  <Plus />
                  New automation
                </Button>
              }
              className="min-h-64"
            />
          </div>
          <div className="rounded-control border">
            <EmptyState
              size="sm"
              title="No matches"
              description="Try a shorter sample query."
            />
          </div>
        </div>
      </Specimen>
    </CatalogSection>
  );
}

function ToastSpecimens() {
  const [tone, setTone] = useState<'info' | 'success' | 'error' | 'loading'>();
  const dismiss = () => setTone(undefined);
  return (
    <div className="flex flex-wrap gap-2">
      <Toaster id="catalog" />
      <Button variant="secondary" onClick={() => setTone('info')}>
        Info with Undo
      </Button>
      <Button variant="secondary" onClick={() => setTone('success')}>
        Success
      </Button>
      <Button variant="secondary" onClick={() => setTone('error')}>
        Error
      </Button>
      <Button variant="secondary" onClick={() => setTone('loading')}>
        Loading
      </Button>
      {tone === 'info' && (
        <Toast
          toasterId="catalog"
          tone="info"
          title="Archived sample session"
          description="History is kept under Archived."
          action={{ label: 'Undo', onClick: () => setTone('success') }}
          onDismiss={dismiss}
          dismissLabel="Dismiss archive notice"
        />
      )}
      {tone === 'success' && (
        <Toast
          toasterId="catalog"
          tone="success"
          title="Restored sample session"
          onDismiss={dismiss}
        />
      )}
      {tone === 'error' && (
        <Toast
          toasterId="catalog"
          tone="error"
          title="The session could not be restored."
          onDismiss={dismiss}
        />
      )}
      {tone === 'loading' && (
        <Toast
          toasterId="catalog"
          tone="loading"
          title="Restoring the session?"
          action={{ label: 'Undo', onClick: dismiss, disabled: true }}
          onDismiss={dismiss}
        />
      )}
    </div>
  );
}

const meta = {
  title: 'Catalog/Feedback',
  component: FeedbackSection,
} satisfies Meta<typeof FeedbackSection>;

export default meta;

export const Specimens: StoryObj<typeof meta> = {};
