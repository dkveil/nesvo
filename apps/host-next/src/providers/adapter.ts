import type {
  ModelCatalog,
  ProviderId,
  ProviderStatus,
  ToolStatus,
} from '@nesvo/contracts-next';

export type TurnInput = {
  folder: string;
  model: string;
  effort: string | null;
  prompt: string;
  threadId: string | null;
  resume: boolean;
};

export type TurnEvent =
  | { type: 'thread'; threadId: string }
  | { type: 'text'; segment: string; text: string }
  | {
      type: 'tool';
      id: string;
      name: string;
      summary: string;
      status: ToolStatus;
    };

export type TurnOutcome =
  | { status: 'completed' }
  | { status: 'stopped' }
  | { status: 'failed'; cause: string }
  | { status: 'interrupted'; cause: string };

export type RunningTurn = {
  done: Promise<TurnOutcome>;
  stop: () => Promise<void>;
};

export type ProviderAdapter = {
  id: ProviderId;
  status: () => Promise<ProviderStatus>;
  catalog: () => Promise<ModelCatalog>;
  newThreadId: () => string | null;
  startTurn: (
    input: TurnInput,
    onEvent: (event: TurnEvent) => void,
  ) => RunningTurn;
};
