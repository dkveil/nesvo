import { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Field, type FieldMessage } from '@/shared/ui/field';
import { IconButton } from '@/shared/ui/icon-button';
import { Input } from '@/shared/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { StatusMessage } from '@/shared/ui/status-message';
import { RULE_TOOLS, newRule, type AutomationRule } from './automation-form';

type AutomationRulesFieldProps = {
  hostId: string;
  rules: AutomationRule[];
  disabled: boolean;
  validate: boolean;
  messages: FieldMessage[];
  onChange: (rules: AutomationRule[]) => void;
};

const VALIDATION_DELAY_MS = 200;

const placeholders: Record<string, string> = {
  Bash: 'gh *',
  Edit: './src/**/*.ts',
  Write: './reports/*.md',
  WebFetch: 'example.com',
};

const useRuleErrors = (
  hostId: string,
  rules: AutomationRule[],
  enabled: boolean,
) => {
  const [checked, setChecked] = useState<Record<string, string | null>>({});
  const signature = [
    ...new Set(
      rules
        .filter(rule => rule.pattern.trim())
        .map(rule => `${rule.tool}\u0000${rule.pattern}`),
    ),
  ].join('\u0001');
  useEffect(() => {
    if (!enabled || !signature) return;
    let current = true;
    const timer = window.setTimeout(() => {
      void Promise.all(
        signature.split('\u0001').map(async id => {
          const [tool = '', pattern = ''] = id.split('\u0000');
          try {
            const result = await window.nesvo.claudeAutonomy(
              {
                action: 'validate-automation-rule',
                tool,
                pattern: pattern.trim(),
              },
              hostId,
            );
            return [id, result.validation?.error ?? null] as const;
          } catch {
            return [id, null] as const;
          }
        }),
      ).then(entries => {
        if (current) setChecked(Object.fromEntries(entries));
      });
    }, VALIDATION_DELAY_MS);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [enabled, hostId, signature]);
  return (rule: AutomationRule) =>
    checked[`${rule.tool}\u0000${rule.pattern}`] ?? null;
};

export function AutomationRulesField({
  hostId,
  rules,
  disabled,
  validate,
  messages,
  onChange,
}: AutomationRulesFieldProps) {
  const errorOf = useRuleErrors(hostId, rules, validate);
  const update = (key: string, patch: Partial<AutomationRule>) =>
    onChange(
      rules.map(rule => (rule.key === key ? { ...rule, ...patch } : rule)),
    );
  return (
    <Field
      id="automation-rules"
      label="Tool rules"
      as="span"
      hint="Deny rules take precedence. Allow rules can approve a matching call automatically."
      messages={messages}
    >
      <div className="space-y-1.5" data-field="rules" tabIndex={-1}>
        {rules.map((rule, index) => {
          const error = errorOf(rule);
          const mcp = rule.tool.startsWith('mcp__');
          return (
            <div key={rule.key} className="space-y-1">
              <div className="flex items-center gap-1.5">
                <Select
                  value={rule.deny ? 'deny' : 'allow'}
                  disabled={disabled}
                  onValueChange={value =>
                    update(rule.key, {
                      deny: value === 'deny' ? true : undefined,
                    })
                  }
                >
                  <SelectTrigger
                    size="md"
                    className="w-24 shrink-0"
                    aria-label={`Rule ${index + 1} decision`}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="allow">Allow</SelectItem>
                    <SelectItem value="deny">Deny</SelectItem>
                  </SelectContent>
                </Select>
                {mcp ? (
                  <span className="w-28 shrink-0 truncate text-xs text-muted-foreground">
                    MCP
                  </span>
                ) : (
                  <Select
                    value={rule.tool}
                    disabled={disabled}
                    onValueChange={tool => update(rule.key, { tool })}
                  >
                    <SelectTrigger
                      size="md"
                      className="w-28 shrink-0"
                      aria-label={`Rule ${index + 1} tool`}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent
                      position="popper"
                      side="bottom"
                      align="start"
                    >
                      {RULE_TOOLS.map(tool => (
                        <SelectItem key={tool} value={tool}>
                          {tool}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                <Input
                  size="md"
                  value={rule.pattern}
                  maxLength={4200}
                  spellCheck={false}
                  readOnly={mcp}
                  disabled={disabled}
                  placeholder={placeholders[rule.tool] ?? ''}
                  aria-label={`Rule ${index + 1} pattern`}
                  aria-invalid={error ? true : undefined}
                  className="min-w-0 flex-1 font-mono text-xs"
                  onChange={event =>
                    update(rule.key, { pattern: event.target.value })
                  }
                />
                <IconButton
                  label={`Remove rule ${index + 1}`}
                  disabled={disabled}
                  onClick={() =>
                    onChange(rules.filter(item => item.key !== rule.key))
                  }
                >
                  <X />
                </IconButton>
              </div>
              {error && (
                <StatusMessage tone="error" className="text-xs">
                  {error}
                </StatusMessage>
              )}
            </div>
          );
        })}
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={disabled}
          onClick={() => onChange([...rules, newRule()])}
        >
          <Plus />
          Add rule
        </Button>
      </div>
    </Field>
  );
}
