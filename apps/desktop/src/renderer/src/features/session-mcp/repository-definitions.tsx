import { useState } from 'react';
import { CheckIcon, FileCodeIcon, TriangleAlertIcon } from 'lucide-react';
import type {
  McpRepositoryDefinition,
  McpRepositoryLaunch,
} from '@nesvo/contracts';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { KeyValueList } from '@/shared/ui/key-value-list';
import { ListItem } from '@/shared/ui/list';
import { ListGroup } from '@/shared/ui/list-group';
import { SectionLabel } from '@/shared/ui/section-label';
import { Text } from '@/shared/ui/text';
import {
  approvalBadges,
  changeBadges,
  definitionMeta,
  groupRepositoryDefinitions,
} from './repository-definition-groups';

const PREVIEW_CHARACTERS = 104;

type ReviewValueProps = McpRepositoryLaunch['fields'][number] & {
  full?: boolean;
};

function ReviewValue({ label, value, full }: ReviewValueProps) {
  const [expanded, setExpanded] = useState(false);
  const characters = Array.from(value);
  const hidden = full ? 0 : characters.length - PREVIEW_CHARACTERS;
  const preview =
    hidden > 0 && !expanded
      ? characters.slice(0, PREVIEW_CHARACTERS).join('') +
        '…(+' +
        hidden +
        ' chars)'
      : value;
  return (
    <>
      <Text mono breakAnywhere className="whitespace-pre-wrap" dir="ltr">
        {preview || '""'}
      </Text>
      {hidden > 0 && (
        <Button
          type="button"
          size="inline"
          variant="link"
          className="ml-2"
          aria-expanded={expanded}
          aria-label={
            (expanded ? 'Collapse ' : 'Expand ') + label.toLowerCase()
          }
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? 'Collapse' : 'Expand'}
        </Button>
      )}
    </>
  );
}

type LaunchDetailsProps = {
  launch: McpRepositoryLaunch;
  meta: string[];
  rawReviewed: boolean;
  onReviewRaw?: () => void;
};

function LaunchDetails({
  launch,
  meta,
  rawReviewed,
  onReviewRaw,
}: LaunchDetailsProps) {
  const full = launch.containsShellExpansion || launch.requiresRawReview;
  const showsKind =
    !!launch.kind &&
    !meta.some(segment => segment.toLowerCase() === launch.kind?.toLowerCase());
  const entries = [
    ...(showsKind
      ? [
          {
            key: 'type',
            label: 'Type',
            value: (
              <Text mono dir="ltr">
                {launch.kind}
              </Text>
            ),
          },
        ]
      : []),
    ...launch.fields.map((field, index) => ({
      key: String(index),
      label: field.label,
      value: <ReviewValue full={full} {...field} />,
    })),
  ];
  return (
    <div className="space-y-2">
      {entries.length > 0 && <KeyValueList entries={entries} />}
      {(launch.containsShellExpansion || launch.requiresRawReview) && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          {launch.containsShellExpansion && (
            <Badge tone="warning">
              <TriangleAlertIcon />
              Contains shell expansion
            </Badge>
          )}
          {launch.requiresRawReview &&
            (rawReviewed ? (
              <Badge tone="success">
                <CheckIcon />
                Raw definition reviewed
              </Badge>
            ) : onReviewRaw ? (
              <Button
                type="button"
                variant="link"
                size="inline"
                aria-haspopup="dialog"
                onClick={onReviewRaw}
              >
                <FileCodeIcon />
                Review the raw definition
              </Button>
            ) : (
              <Badge tone="warning">Review the raw definition</Badge>
            ))}
        </div>
      )}
    </div>
  );
}

type DefinitionRowProps = {
  definition: McpRepositoryDefinition;
  rawReviewed: boolean;
  onReviewRaw?: () => void;
};

function DefinitionRow({
  definition,
  rawReviewed,
  onReviewRaw,
}: DefinitionRowProps) {
  const meta = definitionMeta(definition.detail);
  const change = definition.change && changeBadges[definition.change];
  const approval = definition.approval && approvalBadges[definition.approval];
  return (
    <ListItem className="space-y-2.5 px-3 py-2.5">
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <Text
            as="strong"
            size="ui"
            weight="medium"
            breakAnywhere
            className="block"
          >
            {definition.name}
          </Text>
          {meta.length > 0 && (
            <Text
              as="div"
              size="xs"
              tone="muted"
              breakAnywhere
              className="flex flex-wrap gap-x-3"
            >
              {meta.map((segment, index) => (
                <span key={index}>{segment}</span>
              ))}
            </Text>
          )}
        </div>
        {(change || approval) && (
          <div className="flex shrink-0 items-center gap-1.5">
            {approval && (
              <Badge tone={approval.tone} appearance="outline">
                {approval.label}
              </Badge>
            )}
            {change && <Badge tone={change.tone}>{change.label}</Badge>}
          </div>
        )}
      </div>
      {definition.launches?.map((launch, index) => (
        <LaunchDetails
          key={index}
          launch={launch}
          meta={meta}
          rawReviewed={rawReviewed}
          onReviewRaw={onReviewRaw}
        />
      ))}
    </ListItem>
  );
}

type RepositoryDefinitionsProps = {
  definitions: McpRepositoryDefinition[];
  rawReviewed: boolean;
  onReviewRaw?: () => void;
};

export function RepositoryDefinitions({
  definitions,
  rawReviewed,
  onReviewRaw,
}: RepositoryDefinitionsProps) {
  return groupRepositoryDefinitions(definitions).map(group => (
    <section key={group.label} aria-label={group.label} className="space-y-1.5">
      <SectionLabel count={group.definitions.length}>
        {group.label}
      </SectionLabel>
      <ListGroup variant="bordered">
        {group.definitions.map(definition => (
          <DefinitionRow
            key={definition.id}
            definition={definition}
            rawReviewed={rawReviewed}
            onReviewRaw={onReviewRaw}
          />
        ))}
      </ListGroup>
    </section>
  ));
}
