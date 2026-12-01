import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import { HelperText } from '@/shared/ui/helper-text';
import { Text } from '@/shared/ui/text';
import { ListGroup } from '@/shared/ui/list-group';
import { KeyValueList } from '@/shared/ui/key-value-list';
import { ListItem } from '@/shared/ui/list';
import { Separator } from '@/shared/ui/separator';
import { Badge } from '@/shared/ui/badge';
import { pathBasename } from '@/shared/lib/path-basename';
import { MiddleTruncatedText } from '@/shared/ui/middle-truncated-text';
import { useEffect, useRef, useState } from 'react';
import { Plus, RefreshCw, Wallet } from 'lucide-react';
import type {
  Computer,
  CostBudget,
  CostBudgetList,
  CostPeriod,
  CostReport,
  CostTotals,
  DesktopApi,
  DesktopSession,
  ReadCostsInput,
  SessionGroup,
  SessionGroupList,
} from '@nesvo/contracts';
import { errorDetail } from '@/entities/session';
import { hostKey } from '@/shared/lib/host-key';
import { Button } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty-state';
import { PageColumn } from '@/shared/ui/page-column';
import { IconButton } from '@/shared/ui/icon-button';
import { StatusMessage } from '@/shared/ui/status-message';
import { Progress } from '@/shared/ui/progress';
import { SectionLabel } from '@/shared/ui/section-label';
import { SegmentedControl } from '@/shared/ui/segmented-control';
import { ComputerSelect } from '@/entities/computer/computer-select';
import { BudgetDialog } from './budget-dialog';
import { CostAmount } from './cost-amount';
import { formatSpend } from './format-spend';
import { CostChart } from './cost-chart';
import {
  actionLabels,
  countFormat,
  periodLabels,
  scopeLabels,
  costCoverage,
} from './labels';

type Props = {
  api: DesktopApi;
  computers: Computer[];
  sessions: DesktopSession[];
  initialHostId: string;
  showBudgets: boolean;
  groupsByHost: Record<string, SessionGroupList>;
  onSession: (key: string) => void;
};

const periods = (Object.keys(periodLabels) as CostPeriod[]).map(value => ({
  value,
  label: periodLabels[value],
}));
const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const groupingLabels = {
  provider: 'Provider',
  model: 'Model',
  directory: 'Project folder',
  group: 'Session group',
} as const;
const groupingOptions = (
  Object.keys(groupingLabels) as (keyof typeof groupingLabels)[]
).map(value => ({ value, label: groupingLabels[value] }));

function TokenCount({ count }: { count: number | null }) {
  return count === null ? 'Unavailable' : countFormat.format(count);
}

function budgetTone(percent: number | null, action: CostBudget['action']) {
  if (percent === null) return 'neutral';
  if (percent >= 100)
    return action === 'refuse-new-turns' ? 'error' : 'warning';
  return percent >= 80 ? 'warning' : 'neutral';
}

function CostTable({
  label,
  rows,
}: {
  label: string;
  rows: Array<CostTotals & { key: string; label: string; open?: () => void }>;
}) {
  return (
    <Table dense>
      <TableHeader>
        <TableRow>
          <TableHead scope="col">{label}</TableHead>
          <TableHead numeric scope="col">
            Cost (USD)
          </TableHead>
          <TableHead numeric scope="col">
            Input
          </TableHead>
          <TableHead numeric scope="col">
            Cached
          </TableHead>
          <TableHead numeric scope="col">
            Output
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map(row => (
          <TableRow key={row.key}>
            <TableCell className="max-w-0">
              {row.open ? (
                <Button
                  variant="ghost"
                  size="xs"
                  className="-ml-2 max-w-full"
                  onClick={row.open}
                >
                  <span className="truncate">{row.label}</span>
                </Button>
              ) : label === 'Project folder' ? (
                <MiddleTruncatedText path value={row.label} />
              ) : (
                <Text breakAnywhere>{row.label}</Text>
              )}
            </TableCell>
            <TableCell numeric className="w-48">
              {row.costUsd !== null && costCoverage(row) && (
                <Text size="2xs" tone="muted" className="mr-2">
                  {costCoverage(row)}
                </Text>
              )}
              {row.costUsd === null && row.unknownCostTurns ? (
                <Text tone="muted">Unpriced</Text>
              ) : (
                <CostAmount cost={row.costUsd} />
              )}
            </TableCell>
            <TableCell numeric muted className="w-20">
              <TokenCount count={row.inputTokens} />
            </TableCell>
            <TableCell numeric muted className="w-20">
              <TokenCount count={row.cachedInputTokens} />
            </TableCell>
            <TableCell numeric muted className="w-20">
              <TokenCount count={row.outputTokens} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

type Modal = { budget?: CostBudget; removing: boolean };

export function CostsView({
  api,
  computers,
  sessions,
  initialHostId,
  showBudgets,
  groupsByHost,
  onSession,
}: Props) {
  const [selected, setSelected] = useState(initialHostId);
  const [range, setRange] = useState<CostPeriod>('week');
  const computer =
    computers.find(item => item.id === selected) ??
    computers.find(item => item.id === 'local');
  const hostId = computer?.id ?? 'local';
  return (
    <section
      aria-label="Costs"
      className="min-h-0 min-w-0 flex-1 overflow-y-auto"
    >
      <PageColumn className="space-y-6 py-5 md:px-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SegmentedControl
            label="Cost period"
            size="md"
            value={range}
            options={periods}
            onChange={setRange}
          />
          <ComputerSelect
            computers={computers}
            value={hostId}
            onChange={setSelected}
            hideSingle
          />
        </div>
        {!computer ||
        computer.status === 'connecting' ||
        computer.status === 'syncing' ? (
          <StatusMessage variant="notice" tone="loading">
            Connecting to {computer?.name ?? 'Local'}…
          </StatusMessage>
        ) : computer.status !== 'connected' ? (
          <StatusMessage variant="notice">
            {computer.name} is offline. Connect it to view costs and budgets.
          </StatusMessage>
        ) : !computer.capabilities.includes('costs') ? (
          <StatusMessage variant="notice">
            Update the Nesvo host on {computer.name}, then reconnect to view
            costs and budgets.
          </StatusMessage>
        ) : (
          <ComputerCosts
            key={hostId}
            api={api}
            hostId={hostId}
            range={range}
            computerName={computer.name}
            groupBudgets={computer.capabilities.includes('group-cost-budgets')}
            groups={groupsByHost[hostId]?.groups ?? []}
            showBudgets={showBudgets && hostId === initialHostId}
            sessions={sessions.filter(item => item.hostId === hostId)}
            onSession={onSession}
          />
        )}
      </PageColumn>
    </section>
  );
}

function ComputerCosts({
  api,
  hostId,
  range,
  sessions,
  onSession,
  computerName,
  groupBudgets,
  groups,
  showBudgets,
}: Pick<Props, 'api' | 'sessions' | 'onSession' | 'showBudgets'> & {
  hostId: string;
  computerName: string;
  groupBudgets: boolean;
  groups: SessionGroup[];
  range: CostPeriod;
}) {
  const [groupBy, setGroupBy] =
    useState<Exclude<ReadCostsInput['groupBy'], 'session'>>('model');
  const [refresh, setRefresh] = useState(0);
  const [modal, setModal] = useState<Modal | null>(null);
  const [result, setResult] = useState<{
    key: string;
    report?: CostReport;
    budgets?: CostBudgetList;
    error?: string;
  }>();
  const key = `${range}/${groupBy}`;
  useEffect(() => {
    let current = true;
    void Promise.all([
      api.readCosts({ range, timeZone, groupBy }, hostId),
      api.listCostBudgets(hostId),
    ]).then(
      ([report, budgets]) => {
        if (current) setResult({ key, report, budgets });
      },
      error => {
        if (current) setResult({ key, error: errorDetail(error) });
      },
    );
    return () => {
      current = false;
    };
  }, [api, hostId, range, groupBy, key, refresh]);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const reload = () => {
      clearTimeout(timer);
      timer = setTimeout(() => setRefresh(value => value + 1), 100);
    };
    const unsubscribe = api.subscribe(event => {
      if (event.type !== 'session-changed' || event.session.hostId !== hostId)
        return;
      if (event.session.messages.at(-1)?.completedAt) reload();
    });
    window.addEventListener('focus', reload);
    return () => {
      clearTimeout(timer);
      unsubscribe();
      window.removeEventListener('focus', reload);
    };
  }, [api, hostId]);
  const report = result?.key.startsWith(range + '/')
    ? result.report
    : undefined;
  const budgets = result?.budgets;
  const budgetSection = useRef<HTMLElement>(null);
  const budgetsReady = !!budgets;
  useEffect(() => {
    if (showBudgets && budgetsReady)
      budgetSection.current?.scrollIntoView({ block: 'start' });
  }, [showBudgets, budgetsReady]);
  const error = result?.key === key ? result.error : undefined;
  const closeModal = () => setModal(null);

  return (
    <>
      <section aria-label="Transcript costs" className="space-y-3">
        <div>
          <SectionLabel
            as="h2"

            action={
              <IconButton
                label="Refresh costs"
                size={24}
                onClick={() => setRefresh(value => value + 1)}
              >
                <RefreshCw />
              </IconButton>
            }
          >
            Cost (USD) · {timeZone}
          </SectionLabel>
          {report && report.totals.turnCount > 0 && (
            <div className="flex flex-wrap items-baseline gap-x-3">
              <span className="text-display font-semibold tracking-tight">
                <CostAmount cost={report.totals.costUsd} />
              </span>
              <Text size="xs" tone="muted">
                {costCoverage(report.totals)}
              </Text>
            </div>
          )}
        </div>
        {error ? (
          <StatusMessage variant="notice" tone="error">
            {error}
          </StatusMessage>
        ) : report ? (
          <>
            {report.totals.turnCount ? (
              <>
                <KeyValueList
                  divided
                  aria-label="Usage totals"
                  entries={[
                    ...[
                      {
                        key: 'input',
                        label: 'Input tokens',
                        count: report.totals.inputTokens,
                      },
                      {
                        key: 'cached',
                        label: 'Cached input',
                        count: report.totals.cachedInputTokens,
                      },
                      {
                        key: 'output',
                        label: 'Output tokens',
                        count: report.totals.outputTokens,
                      },
                    ].map(({ key, label, count }) => ({
                      key,
                      label,
                      value: (
                        <Text tabular>
                          <TokenCount count={count} />
                        </Text>
                      ),
                    })),
                    {
                      key: 'cache-savings',
                      label: 'Cache savings',
                      value: (
                        <>
                          <CostAmount cost={report.totals.cacheSavingsUsd} />
                          {report.totals.partialCacheSavings &&
                            report.totals.cacheSavingsUsd !== null && (
                              <Text size="2xs" tone="muted" className="ml-1">
                                partial
                              </Text>
                            )}
                        </>
                      ),
                    },
                  ]}
                />
                {range !== 'day' && (
                  <CostChart range={range} buckets={report.buckets} />
                )}
              </>
            ) : (
              <EmptyState
                icon={Wallet}
                size="sm"
                title="No usage in this period"
                description="Costs appear here after this computer records usage in a provider transcript."
              />
            )}
            {Object.entries(report.transcripts).map(([provider, status]) =>
              status === 'available' ||
              (status === 'missing' && !report.totals.turnCount) ? null : (
                <HelperText key={provider}>
                  {status === 'missing'
                    ? `No transcripts from ${provider} on this computer.`
                    : `Some ${provider} transcripts could not be read. Totals may be incomplete.`}
                </HelperText>
              ),
            )}
          </>
        ) : (
          <StatusMessage variant="notice" tone="loading">
            Loading costs and budgets…
          </StatusMessage>
        )}
      </section>
      {report && report.topSessions.length > 0 && (
        <section aria-label="Top sessions" className="space-y-2">
          <SectionLabel as="h2">Top sessions</SectionLabel>
          <CostTable
            label="Session"
            rows={report.topSessions.map(row => ({
              ...row,
              key: row.sessionId,
              label: row.title,
              open: () => onSession(hostKey(row.sessionId, hostId)),
            }))}
          />
        </section>
      )}
      {report && report.totals.turnCount > 0 && (
        <section aria-label="Cost breakdown" className="space-y-2">
          <SectionLabel as="h2">Cost breakdown</SectionLabel>
          <SegmentedControl
            label="Group costs by"
            value={groupBy}
            options={groupingOptions}
            onChange={setGroupBy}
          />
          {result?.key === key ? (
            <CostTable label={groupingLabels[groupBy]} rows={report.groups} />
          ) : (
            <StatusMessage variant="notice" tone="loading">
              Loading breakdown…
            </StatusMessage>
          )}
        </section>
      )}
      {budgets && <Separator />}
      {budgets && (
        <section ref={budgetSection} aria-label="Budgets" className="space-y-2">
          <SectionLabel
            as="h2"

            action={
              <Button
                size="xs"
                variant="outline"
                onClick={() => setModal({ removing: false })}
              >
                <Plus />
                New budget
              </Button>
            }
          >
            Budgets
          </SectionLabel>
          <HelperText>
            Periods use {budgets.timeZone}. Limits use known transcript costs.
          </HelperText>
          {budgets.budgets.length === 0 ? (
            <EmptyState
              size="sm"
              icon={Wallet}
              title="No budgets on this computer"
              description="A budget warns, or refuses new turns, once transcript costs reach its limit."
            />
          ) : (
            <ListGroup>
              {budgets.budgets.map(({ budget, totals }) => {
                const target =
                  budget.scope === 'computer'
                    ? computerName
                    : budget.scope === 'directory'
                      ? pathBasename(budget.target)
                      : budget.scope === 'group'
                        ? (groups.find(group => group.id === budget.target)
                            ?.name ?? 'Unavailable group')
                        : (sessions.find(
                            session => session.id === budget.target,
                          )?.title ?? 'Unavailable session');
                const label =
                  scopeLabels[budget.scope] + ' budget for ' + target;
                const spend = totals.costUsd;
                const limit = budget.limitUsd;
                const percent =
                  spend === null ? null : Math.min(100, (spend / limit) * 100);
                return (
                  <ListItem key={budget.id} className="space-y-2 py-3">
                    <div className="flex items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Text
                            as="p"
                            size="ui"
                            weight="medium"
                            className="min-w-0 truncate"
                            title={
                              budget.scope === 'directory'
                                ? budget.target
                                : target
                            }
                          >
                            {target}
                          </Text>
                          <Badge
                            appearance="outline"
                            tone={budgetTone(percent, budget.action)}
                          >
                            {actionLabels[budget.action]}
                          </Badge>
                        </div>
                      </div>
                      <Text size="xs" className="whitespace-nowrap">
                        <CostAmount cost={spend} />
                        <Text tone="muted">
                          {' / '}
                          <CostAmount cost={limit} />
                        </Text>
                      </Text>
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          size="xs"
                          variant="ghost"
                          aria-label={`Edit ${label}`}
                          onClick={() => setModal({ budget, removing: false })}
                        >
                          Edit
                        </Button>
                        <Button
                          size="xs"
                          variant="ghost"
                          aria-label={`Delete ${label}`}
                          onClick={() => setModal({ budget, removing: true })}
                        >
                          Delete
                        </Button>
                      </div>
                    </div>
                    <HelperText>
                      {scopeLabels[budget.scope]} ·{' '}
                      {periodLabels[budget.period]}
                    </HelperText>
                    <Progress
                      role="meter"
                      label={label}
                      value={percent}
                      tone={budgetTone(percent, budget.action)}
                      aria-valuetext={`${formatSpend(spend)} / ${formatSpend(limit)}`}
                    />
                    {costCoverage(totals) && (
                      <HelperText>{costCoverage(totals)}</HelperText>
                    )}
                  </ListItem>
                );
              })}
            </ListGroup>
          )}
          {modal && (
            <BudgetDialog
              budget={modal.budget}
              removing={modal.removing}
              timeZone={budgets.timeZone}
              sessions={sessions}
              groups={groups}
              computerName={computerName}
              groupBudgets={groupBudgets}
              onSave={async input => {
                if (modal.budget)
                  await api.updateCostBudget(
                    { ...input, id: modal.budget.id },
                    hostId,
                  );
                else await api.createCostBudget(input, hostId);
                setRefresh(value => value + 1);
              }}
              onRemove={async () => {
                if (modal.budget)
                  await api.deleteCostBudget({ id: modal.budget.id }, hostId);
                setRefresh(value => value + 1);
              }}
              onClose={closeModal}
            />
          )}
        </section>
      )}
    </>
  );
}
