export type Status = 'resolved' | 'active' | 'queued';
export type Team = 'Platform' | 'Operations' | 'Product';
export interface WorkItem { id: string; title: string; team: Team; status: Status; hours: number; }
export const sampleItems: readonly WorkItem[] = [
  { id: 'W-101', title: 'API response validation', team: 'Platform', status: 'resolved', hours: 4 },
  { id: 'W-102', title: 'Customer import pipeline', team: 'Operations', status: 'active', hours: 6 },
  { id: 'W-103', title: 'Dashboard accessibility', team: 'Product', status: 'resolved', hours: 3 },
  { id: 'W-104', title: 'Database index review', team: 'Platform', status: 'queued', hours: 2 },
  { id: 'W-105', title: 'Workflow exception handling', team: 'Operations', status: 'resolved', hours: 5 },
  { id: 'W-106', title: 'Form validation', team: 'Product', status: 'active', hours: 4 },
  { id: 'W-107', title: 'Health endpoint coverage', team: 'Platform', status: 'resolved', hours: 2 },
  { id: 'W-108', title: 'Reporting export', team: 'Operations', status: 'queued', hours: 3 },
];
export function filterItems(items: readonly WorkItem[], team: Team | 'all', status: Status | 'all', search: string): WorkItem[] {
  const q = search.trim().toLowerCase();
  return items.filter(i => (team === 'all' || i.team === team) && (status === 'all' || i.status === status) && `${i.id} ${i.title}`.toLowerCase().includes(q));
}
export function summarize(items: readonly WorkItem[]) {
  const resolved = items.filter(i => i.status === 'resolved').length;
  const active = items.filter(i => i.status === 'active').length;
  return { total: items.length, resolved, active, queued: items.length - resolved - active, hours: items.reduce((sum, i) => sum + i.hours, 0), completion: items.length ? Math.round(resolved / items.length * 100) : 0 };
}

export { runWorkflow, teamBreakdown } from './workflow';
export type { Decision, Priority, RuleTrace, WorkflowResult } from './workflow';

export { AdviceError, offlineProvider, requestAdvice, validateAdvice } from './intelligence';
export type { Advice, AdviceInput, AdviceProvider, Recommendation } from './intelligence';
