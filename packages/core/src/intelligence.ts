import type { WorkItem } from './index';
export type Recommendation = 'archive' | 'escalate' | 'continue' | 'schedule';
export interface Advice { action: Recommendation; rationale: string; evidenceId: string }
export interface AdviceInput { item: Readonly<WorkItem>; threshold: number }
export interface AdviceProvider { readonly mode: 'offline-fixture'; suggest(input: AdviceInput): Promise<unknown> }
export class AdviceError extends Error {
  constructor(readonly code: 'INVALID_INPUT' | 'PROVIDER_FAILED' | 'INVALID_OUTPUT') { super(code); }
}
export function validateAdvice(value: unknown, evidenceId: string): Advice {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new AdviceError('INVALID_OUTPUT');
  const record = value as Record<string, unknown>;
  if (Object.keys(record).length !== 3 || !Object.hasOwn(record,'action') || !Object.hasOwn(record,'rationale') || !Object.hasOwn(record,'evidenceId') ||
      (record.action !== 'archive' && record.action !== 'escalate' && record.action !== 'continue' && record.action !== 'schedule') ||
      typeof record.rationale !== 'string' || !record.rationale.trim() || record.rationale.length > 240 || record.evidenceId !== evidenceId) {
    throw new AdviceError('INVALID_OUTPUT');
  }
  return { action: record.action, rationale: record.rationale.trim(), evidenceId };
}
export const offlineProvider: AdviceProvider = {
  mode: 'offline-fixture',
  async suggest({ item, threshold }) {
    const action = item.status === 'resolved' ? 'archive' : item.hours >= threshold ? 'escalate' : item.status === 'active' ? 'continue' : 'schedule';
    const reasons: Record<Recommendation, string> = {
      archive: 'Resolved work requires no further action.', escalate: 'Estimated effort meets the review threshold.',
      continue: 'Active work remains with its assigned team.', schedule: 'Queued work should be scheduled for review.',
    };
    return { action, rationale: reasons[action], evidenceId: item.id };
  },
};
export async function requestAdvice(input: AdviceInput, provider: AdviceProvider = offlineProvider) {
  const { item, threshold } = input;
  if (!Number.isInteger(threshold) || threshold < 1 || threshold > 100 || !/^W-[0-9]{3}$/.test(item.id) ||
      !Number.isFinite(item.hours) || item.hours < 0 || !['resolved','active','queued'].includes(item.status)) throw new AdviceError('INVALID_INPUT');
  const snapshot = Object.freeze({ ...item });
  let raw: unknown;
  try { raw = await provider.suggest({ item: snapshot, threshold }); }
  catch { throw new AdviceError('PROVIDER_FAILED'); }
  return { mode: provider.mode, advisoryOnly: true as const, advice: validateAdvice(raw, snapshot.id) };
}
