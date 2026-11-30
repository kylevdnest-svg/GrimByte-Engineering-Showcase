import { describe, expect, it } from 'vitest';
import { sampleItems } from './index';
import { runWorkflow, teamBreakdown } from './workflow';
const resolved = sampleItems[0]!;
const active = sampleItems[1]!;
const queued = sampleItems[3]!;
describe('workflow rules', () => {
  it('prioritizes resolved over high effort', () => {
    const result = runWorkflow(resolved, 1);
    expect(result.decision.priority).toBe('closed');
    expect(result.trace.filter(x => x.selected).map(x => x.rule)).toEqual(['Already resolved']);
    expect(result.trace[1]?.matched).toBe(true);
  });
  it('escalates at the inclusive threshold', () => expect(runWorkflow(active, 6).decision).toMatchObject({ priority: 'high', destination: 'Operations lead' }));
  it('routes active work below the threshold', () => expect(runWorkflow(active, 7).decision.priority).toBe('normal'));
  it('falls back to the queue', () => expect(runWorkflow(queued, 7).decision.destination).toBe('Platform queue'));
  it.each([0, 101, NaN, Infinity, 1.5])('rejects invalid threshold %s', value => expect(() => runWorkflow(active, value)).toThrow(RangeError));
  it('is deterministic and does not mutate input', () => {
    const input = Object.freeze({ ...active });
    expect(runWorkflow(input, 5)).toEqual(runWorkflow(input, 5));
    expect(input).toEqual(active);
  });
});
describe('team analysis', () => {
  it('aggregates hours and averages by team', () => expect(teamBreakdown(sampleItems)).toEqual([
    { team: 'Platform', count: 3, hours: 8, averageHours: 2.7 },
    { team: 'Operations', count: 3, hours: 14, averageHours: 4.7 },
    { team: 'Product', count: 2, hours: 7, averageHours: 3.5 },
  ]));
  it('returns zero averages for absent teams', () => expect(teamBreakdown([]).every(row => row.count === 0 && row.hours === 0 && row.averageHours === 0)).toBe(true));
});
