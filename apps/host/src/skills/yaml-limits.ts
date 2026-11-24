import {
  CORE_SCHEMA,
  constructFromEvents,
  EVENT_ID,
  parseEvents,
  type Event,
} from 'js-yaml';

export const yamlLimits = { depth: 12, nodes: 512 } as const;

export type YamlLimitKind = 'depth' | 'nodes' | 'documents' | 'references';

const parserDepthWithDocumentAndLeaf = yamlLimits.depth + 2;

export class YamlLimitError extends Error {
  readonly kind: YamlLimitKind;

  constructor(kind: YamlLimitKind, nodes: number = yamlLimits.nodes) {
    super(
      kind === 'nodes'
        ? `YAML exceeds the supported ${nodes} nodes.`
        : limitMessages[kind],
    );
    this.name = 'YamlLimitError';
    this.kind = kind;
  }
}

const limitMessages: Record<YamlLimitKind, string> = {
  depth: `YAML nesting exceeds the supported depth of ${yamlLimits.depth}.`,
  nodes: `YAML exceeds the supported ${yamlLimits.nodes} nodes.`,
  documents: 'YAML must contain a single document.',
  references: 'YAML anchors, aliases and explicit tags are not supported.',
};

function parseBoundedEvents(source: string): Event[] {
  try {
    return parseEvents(source, { maxDepth: parserDepthWithDocumentAndLeaf });
  } catch (error) {
    if (/nesting exceeded maxDepth/.test((error as Error).message))
      throw new YamlLimitError('depth');
    throw error;
  }
}

function assertWithinLimits(events: Event[], nodeLimit: number): void {
  let depth = 0;
  let nodes = 0;
  let documents = 0;
  for (const event of events) {
    if (event.type === EVENT_ID.DOCUMENT) {
      if (++documents > 1) throw new YamlLimitError('documents');
      continue;
    }
    if (event.type === EVENT_ID.POP) {
      if (depth > 0) depth--;
      continue;
    }
    if (
      event.type === EVENT_ID.ALIAS ||
      event.anchorStart >= 0 ||
      event.tagStart >= 0
    )
      throw new YamlLimitError('references');
    if (++nodes > nodeLimit) throw new YamlLimitError('nodes', nodeLimit);
    if (event.type === EVENT_ID.SEQUENCE || event.type === EVENT_ID.MAPPING) {
      if (++depth > yamlLimits.depth) throw new YamlLimitError('depth');
    }
  }
}

export function loadBoundedYaml(
  source: string,
  nodeLimit: number = yamlLimits.nodes,
): unknown {
  const events = parseBoundedEvents(source);
  assertWithinLimits(events, nodeLimit);
  const [document] = constructFromEvents(events, {
    source,
    schema: CORE_SCHEMA,
    maxAliases: 0,
  });
  return document;
}
