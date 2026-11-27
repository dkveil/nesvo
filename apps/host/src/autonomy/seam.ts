import type {
  AutonomyCategory,
  AutonomyRisk,
  AutonomySubject,
} from '@nesvo/contracts';
import type { AutonomyService } from './service';

let bound: AutonomyService | null = null;

export function bindAutonomySeam(service: AutonomyService | null) {
  bound = service;
}

export type SeamDecision = {
  category: AutonomyCategory;
  key: string;
  summary: string;
  scope?: AutonomySubject;
  risk?: AutonomyRisk;
};

export function decideForSeam(decision: SeamDecision): 'ask' | 'allow' {
  return (
    bound?.decide({
      category: decision.category,
      key: decision.key,
      summary: decision.summary,
      subject: decision.scope,
      risk: decision.risk,
    }) ?? 'ask'
  );
}

export function checkForSeam(decision: SeamDecision): 'ask' | 'allow' {
  return (
    bound?.check({
      category: decision.category,
      subject: decision.scope,
      risk: decision.risk,
    }).outcome ?? 'ask'
  );
}

export function runForSeam(
  decision: SeamDecision,
  action: () => Promise<string | null>,
) {
  return (
    bound?.run(
      {
        category: decision.category,
        key: decision.key,
        summary: decision.summary,
        subject: decision.scope,
        risk: decision.risk,
      },
      action,
    ) ?? Promise.resolve('ask' as const)
  );
}
