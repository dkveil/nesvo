import { useContext } from 'react';
import { Text } from '@/shared/ui/text';
import { SectionLabel } from '@/shared/ui/section-label';
import type { StageReport } from '@nesvo/contracts';
import { ArrowUpRight } from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { ExternalLinkContext } from '@/widgets/conversation/external-link-context';
import { Separator } from '@/shared/ui/separator';
import { List, ListItem } from '@/shared/ui/list';

export type ReportCardProps = {
  id?: string;
  report: StageReport;
  source: 'tool' | 'answer';
};

const noteSections = [
  ['deadEnds', 'Dead ends'],
  ['assumptions', 'Assumptions'],
  ['later', 'For later'],
  ['systemRemarks', 'Remarks about the system'],
] as const;

export function ReportCard({ id, report, source }: ReportCardProps) {
  const openExternal = useContext(ExternalLinkContext);
  return (
    <section id={id} aria-label="Report" className="space-y-3">
      <Separator />
      <div className="flex items-center gap-2">
        <SectionLabel as="h2" emphasis>
          Report
        </SectionLabel>
        <Badge tone={report.status === 'ok' ? 'success' : 'error'}>
          {report.status === 'ok' ? 'OK' : 'Failed'}
        </Badge>
        <Text size="2xs" tone="muted">
          {source === 'tool' ? 'Sent with the stage tool' : 'From the answer'}
        </Text>
      </div>
      <Text as="p" size="ui" breakAnywhere className="whitespace-pre-wrap">
        {report.summary}
      </Text>
      {report.links.length > 0 && (
        <List aria-label="Links" className="space-y-1">
          {report.links.map(link => (
            <ListItem key={link.url}>
              <Button
                type="button"
                variant="link"
                size="inline"
                className="max-w-full justify-start"
                onClick={() => openExternal(link.url)}
              >
                <span className="truncate">{link.title ?? link.url}</span>
                <ArrowUpRight className="size-3" />
              </Button>
            </ListItem>
          ))}
        </List>
      )}
      {noteSections.map(([key, label]) =>
        report.notes[key].length ? (
          <div key={key} className="space-y-1">
            <SectionLabel as="h3">{label}</SectionLabel>
            <List markers className="space-y-0.5">
              {report.notes[key].map((note, index) => (
                <ListItem key={index}>
                  <Text size="ui" breakAnywhere>
                    {note}
                  </Text>
                </ListItem>
              ))}
            </List>
          </div>
        ) : null,
      )}
    </section>
  );
}
