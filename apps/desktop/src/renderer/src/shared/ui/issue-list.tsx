import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Disclosure } from '@/shared/ui/disclosure';
import { InlineCode } from '@/shared/ui/inline-code';
import { ListGroup } from '@/shared/ui/list-group';
import { StatusMessage } from '@/shared/ui/status-message';

type Issue = {
  severity: 'error' | 'warning';
  message: string;
  line?: number | null;
  field?: string;
  choices?: readonly string[];
};
export function IssueList({
  issues,
  label,
  onSelectLine,
}: {
  issues: readonly Issue[];
  label: string;
  onSelectLine?: (line: number) => void;
}) {
  if (!issues.length) return null;
  return (
    <ListGroup aria-label={label}>
      {issues.map(({ line, field, choices, severity, message }, index) => (
        <li key={index} className="space-y-1 py-1.5">
          {(field || line) && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              {field && <InlineCode>{field}</InlineCode>}
              {line &&
                (onSelectLine ? (
                  <Button
                    type="button"
                    size="xs"
                    variant="ghost"
                    onClick={() => onSelectLine(line)}
                  >
                    Line {line}
                  </Button>
                ) : (
                  <span>Line {line}</span>
                ))}
            </div>
          )}
          <StatusMessage tone={severity === 'error' ? 'error' : 'warning'}>
            {message}
          </StatusMessage>
          {!!choices?.length && (
            <Disclosure
              mode="native"
              title="Allowed values"
              triggerTone="muted"
            >
              <ul className="flex flex-wrap gap-1.5">
                {choices.map(value => (
                  <li key={value}>
                    <Badge>
                      <InlineCode>{value}</InlineCode>
                    </Badge>
                  </li>
                ))}
              </ul>
            </Disclosure>
          )}
        </li>
      ))}
    </ListGroup>
  );
}
