import type { AutonomySubject } from '@nesvo/contracts';

type ClientDecision = {
  category: 'import-checkout-merge' | 'definition-approval';
  key: string;
  summary: string;
  subject?: AutonomySubject;
};

export async function autonomyAllows(
  hostId: string,
  decision: ClientDecision,
): Promise<boolean> {
  try {
    const result = await window.nesvo.computerAutonomy(
      { action: 'decide', ...decision },
      hostId,
    );
    return result.verdict === 'allow';
  } catch {
    return false;
  }
}
