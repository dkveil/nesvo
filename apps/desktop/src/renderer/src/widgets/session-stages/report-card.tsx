import { useContext } from 'react';
import { Text } from '@/shared/ui/text';
import { SectionLabel } from '@/shared/ui/section-label';
import type { StageReport } from '@nesvo/contracts';
import { ArrowUpRight } from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { ExternalLinkContext } from '@/widgets/conversation/external-link-context';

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
    <section
      id={id}
      aria-label="Report"
      className="space-y-3 border-t border-border pt-3"
    >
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
        <ul aria-label="Links" className="space-y-1">
          {report.links.map(link => (
            <li key={link.url}>
              <Button
                type="button"
                variant="link"
                size="inline"
                className="max-w-full justify-start"
                onClick={() => openExternal(link.url)}
              >
                <span className="truncate">{link.title ?? link.url}</span>
                <ArrowUpRight className="size-3 text-muted-foreground" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {noteSections.map(([key, label]) =>
        report.notes[key].length ? (
          <div key={key} className="space-y-1">
            <h3 className="text-2xs text-muted-foreground">{label}</h3>
            <ul className="list-disc space-y-0.5 pl-5 text-ui">
              {report.notes[key].map((note, index) => (
                <li key={index} className="[overflow-wrap:anywhere]">
                  {note}
                </li>
              ))}
            </ul>
          </div>
        ) : null,
      )}
    </section>
  );
}
