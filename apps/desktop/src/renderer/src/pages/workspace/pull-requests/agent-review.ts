import {
  type DesktopSession as Session,
  AGENT_REVIEW_BRANCH_PREFIX,
} from '@nesvo/contracts';

export const isAgentReviewSession = (session: Session) =>
  !!session.pullRequest &&
  !!session.worktree?.branch.startsWith(AGENT_REVIEW_BRANCH_PREFIX);
