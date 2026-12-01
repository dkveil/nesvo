import { HelperText } from '@/shared/ui/helper-text';
import { Text } from '@/shared/ui/text';
import { ListItem } from '@/shared/ui/list';
import { Heading } from '@/shared/ui/heading';
import { ListGroup } from '@/shared/ui/list-group';
import { Inbox, SlidersHorizontal, Workflow } from 'lucide-react';
import { BrandWordmark } from '@/shared/ui/brand-wordmark';

const points = [
  {
    icon: Inbox,
    title: 'Your Inbox, your decisions',
    detail: 'Choose which decisions reach you and at what stage.',
  },
  {
    icon: Workflow,
    title: 'Build systems for recurring work',
    detail: 'Set up autonomous workflows and daily routines.',
  },
  {
    icon: SlidersHorizontal,
    title: 'Set your level of control',
    detail: 'Run autonomously or approve each step.',
  },
];

export function WelcomeStep() {
  return (
    <div className="space-y-6">
      <header className="space-y-4 text-center">
        <BrandWordmark className="mx-auto h-6" />
        <Heading as="h1" level="page" id="onboarding-title">
          vibe with full control
        </Heading>
        <Text
          as="p"
          size="ui"
          tone="muted"
          relaxed
          className="mx-auto max-w-lg"
        >
          Work with Claude Code and Codex side by side in one app, on this
          computer and your own servers.
        </Text>
      </header>
      <ListGroup className="mx-auto max-w-lg">
        {points.map(({ icon: Icon, title, detail }) => (
          <ListItem key={title} className="flex items-start gap-2 py-3">
            <Text tone="muted" className="mt-0.5 shrink-0">
              <Icon aria-hidden="true" className="size-4" />
            </Text>
            <div>
              <Text as="p" size="ui" weight="medium">
                {title}
              </Text>
              <HelperText>{detail}</HelperText>
            </div>
          </ListItem>
        ))}
      </ListGroup>
    </div>
  );
}
