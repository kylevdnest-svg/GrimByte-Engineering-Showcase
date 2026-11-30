import type { Team, WorkItem } from './index';
export type Priority = 'closed' | 'high' | 'normal' | 'low';
export interface Decision { priority: Priority; destination: string; reason: string }
export interface RuleTrace { rule: string; matched: boolean; selected: boolean }
export interface WorkflowResult { decision: Decision; trace: RuleTrace[] }

export function runWorkflow(item: WorkItem, threshold: number): WorkflowResult {
  if (!Number.isInteger(threshold) || threshold < 1 || threshold > 100) {
    throw new RangeError('Escalation threshold must be a whole number from 1 to 100.');
  }
  const rules: { name: string; matches: boolean; decision: Decision }[] = [
    { name: 'Already resolved', matches: item.status === 'resolved', decision: { priority: 'closed', destination: 'Archive', reason: 'Resolved work does not need escalation.' } },
    { name: 'High effort', matches: item.hours >= threshold, decision: { priority: 'high', destination: `${item.team} lead`, reason: 'Estimated effort meets the escalation threshold.' } },
    { name: 'Active work', matches: item.status === 'active', decision: { priority: 'normal', destination: item.team, reason: 'Active work stays with its assigned team.' } },
    { name: 'Default queue', matches: true, decision: { priority: 'low', destination: `${item.team} queue`, reason: 'Unstarted work remains queued.' } },
  ];
  const winner = rules.findIndex(rule => rule.matches);
  const chosen = rules[winner];
  if (!chosen) throw new Error('Workflow has no matching rule.');
  return { decision: chosen.decision, trace: rules.map((rule, index) => ({ rule: rule.name, matched: rule.matches, selected: index === winner })) };
}

export function teamBreakdown(items: readonly WorkItem[]) {
  const teams: readonly Team[] = ['Platform', 'Operations', 'Product'];
  return teams.map(team => {
    const records = items.filter(item => item.team === team);
    const hours = records.reduce((sum, item) => sum + item.hours, 0);
    return { team, count: records.length, hours, averageHours: records.length ? Math.round(hours / records.length * 10) / 10 : 0 };
  });
}
