import type {
  ApprovalDecision,
  ApprovalKind,
  ModelCatalog,
  ProviderId,
  ProviderStatus,
  SessionMode,
  ToolStatus,
} from '@nesvo/contracts-next';

export type TurnInput = {
  folder: string;
  model: string;
  effort: string | null;
  mode: SessionMode;
  prompt: string;
  threadId: string | null;
  resume: boolean;
};

export type ApprovalRequest = {
  requestId: string;
  kind: ApprovalKind;
  title: string;
  subject: string;
  detail: string;
  reason: string | null;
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
    }
  | { type: 'approval'; request: ApprovalRequest }
  | { type: 'approval-withdrawn'; requestId: string };

export type TurnOutcome =
  | { status: 'completed' }
  | { status: 'stopped' }
  | { status: 'failed'; cause: string }
  | { status: 'interrupted'; cause: string };

export type RunningTurn = {
  done: Promise<TurnOutcome>;
  stop: () => Promise<void>;
  decide: (requestId: string, decision: ApprovalDecision) => void;
};

export type ProviderAdapter = {
  id: ProviderId;
  status: () => Promise<ProviderStatus>;
  catalog: () => Promise<ModelCatalog>;
  modes: () => Promise<SessionMode[]>;
  newThreadId: () => string | null;
  startTurn: (
    input: TurnInput,
    onEvent: (event: TurnEvent) => void,
  ) => RunningTurn;
};
