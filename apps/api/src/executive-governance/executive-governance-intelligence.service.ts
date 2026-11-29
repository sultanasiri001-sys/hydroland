import { authorityCurrent } from './executive-authority.policy';
import { Injectable } from '@nestjs/common';
import { ExecutiveDecision, ExecutiveDecisionStatus, ExecutiveMandate, GovernanceBody } from './executive-governance.domain';

export interface ExecutiveGovernanceSnapshot {
  activeGovernanceBodies: number;
  activeMandates: number;
  draftDecisions: number;
  issuedDecisions: number;
  closedDecisions: number;
  supersededDecisions: number;
  issuedDecisionsWithoutActiveMandateCoverage: number;
  alerts: string[];
  generatedAt: Date;
}

@Injectable()
export class ExecutiveGovernanceIntelligenceService {
  snapshot(bodies: GovernanceBody[], mandates: ExecutiveMandate[], decisions: ExecutiveDecision[], now = new Date()): ExecutiveGovernanceSnapshot {
    const activeGovernanceBodies = bodies.filter((item) => item.active).length;
    const currentMandates = mandates.filter((item) => item.active && authorityCurrent(item, now) &&
      Boolean(item.sourceReference?.trim()) && Array.isArray(item.authorityScope) &&
      item.authorityScope.length > 0 && item.authorityScope.every((scope) => typeof scope === 'string' && Boolean(scope.trim())));
    const activeMandates = currentMandates.length;
    const draftDecisions = decisions.filter((item) => item.status === ExecutiveDecisionStatus.DRAFT).length;
    const issuedDecisions = decisions.filter((item) => item.status === ExecutiveDecisionStatus.ISSUED).length;
    const closedDecisions = decisions.filter((item) => item.status === ExecutiveDecisionStatus.CLOSED).length;
    const supersededDecisions = decisions.filter((item) => item.status === ExecutiveDecisionStatus.SUPERSEDED).length;
    // An owner's mandate in another organization or for another action is not
    // evidence of coverage. This is an advisory observation, never permission
    // to execute the decision; the native operation still checks its authority.
    const issuedDecisionsWithoutActiveMandateCoverage = decisions.filter((item) =>
      item.status === ExecutiveDecisionStatus.ISSUED && !(
        item.sourceType === 'HUMAN_DECISION' && Boolean(item.sourceReference?.trim()) && authorityCurrent(item, now) &&
        Array.isArray(item.authorityScope) && item.authorityScope.length > 0 &&
        item.authorityScope.every((scope) => typeof scope === 'string' && Boolean(scope.trim())) &&
        item.authorityScope.every((scope) => currentMandates.some((mandate) =>
          mandate.organizationId === item.organizationId && mandate.ownerAccountId === item.issuedByAccountId &&
          mandate.authorityScope.includes(scope)))
      )
    ).length;

    const alerts: string[] = [];
    if (draftDecisions) alerts.push('EXECUTIVE_DRAFT_DECISION_REVIEW');
    if (issuedDecisionsWithoutActiveMandateCoverage) alerts.push('EXECUTIVE_AUTHORITY_COVERAGE_REVIEW');
    if (!activeGovernanceBodies) alerts.push('GOVERNANCE_BODY_CONTINUITY_REVIEW');
    if (!activeMandates) alerts.push('EXECUTIVE_MANDATE_CONTINUITY_REVIEW');

    return { activeGovernanceBodies, activeMandates, draftDecisions, issuedDecisions, closedDecisions, supersededDecisions, issuedDecisionsWithoutActiveMandateCoverage, alerts, generatedAt: now };
  }

  automationSignals(snapshot: ExecutiveGovernanceSnapshot): string[] {
    const signals: string[] = [];
    if (snapshot.draftDecisions) signals.push('REVIEW_PENDING_EXECUTIVE_DECISIONS');
    if (snapshot.issuedDecisionsWithoutActiveMandateCoverage) signals.push('REVIEW_EXECUTIVE_AUTHORITY_COVERAGE');
    if (!snapshot.activeGovernanceBodies) signals.push('ESCALATE_GOVERNANCE_BODY_CONTINUITY');
    if (!snapshot.activeMandates) signals.push('ESCALATE_EXECUTIVE_MANDATE_CONTINUITY');
    if (snapshot.issuedDecisions) signals.push('MONITOR_ISSUED_EXECUTIVE_DECISIONS');
    return signals;
  }
}
