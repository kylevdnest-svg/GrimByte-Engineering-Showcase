import { describe, expect, it } from 'vitest';
import { requestAdvice, validateAdvice } from './intelligence';
import type { AdviceProvider } from './intelligence';
import { sampleItems } from './index';
const item = sampleItems[1]!;
const valid = { action: 'escalate', rationale: 'Review effort.', evidenceId: item.id };
const stub = (output: unknown): AdviceProvider => ({ mode: 'offline-fixture', suggest: async () => output });
describe('provider boundary', () => {
  it('returns deterministic labelled advisory results', async () => {
    const input = { item, threshold: 5 };
    const result = await requestAdvice(input);
    expect(result).toMatchObject({ mode: 'offline-fixture', advisoryOnly: true, advice: { action: 'escalate', evidenceId: item.id } });
    expect(await requestAdvice(input)).toEqual(result);
  });
  it('prioritizes resolved work over high effort', async () => {
    expect((await requestAdvice({ item: {...item,status:'resolved'}, threshold: 1 })).advice.action).toBe('archive');
  });
  it('keeps active low-effort work with its team', async () => {
    expect((await requestAdvice({item,threshold:100})).advice.action).toBe('continue');
  });
  it('schedules queued low-effort work', async () => {
    expect((await requestAdvice({item:{...item,status:'queued'},threshold:100})).advice.action).toBe('schedule');
  });
  it('accepts an interchangeable provider with valid output', async () => {
    expect((await requestAdvice({item,threshold:5},stub(valid))).advice).toEqual(valid);
  });
  it.each([null, [], {...valid, action:'delete'}, {...valid, evidenceId:'W-999'}, {...valid,rationale:' '}, {...valid,rationale:'x'.repeat(241)}, {...valid,extra:true}])('rejects malformed provider output %#', async output => {
    await expect(requestAdvice({item,threshold:5},stub(output))).rejects.toMatchObject({code:'INVALID_OUTPUT'});
  });
  it('rejects invalid input before calling the provider', async () => {
    let calls = 0;
    await expect(requestAdvice({item,threshold:0},{mode:'offline-fixture',suggest:async()=>{calls++;return valid;}})).rejects.toMatchObject({code:'INVALID_INPUT'});
    expect(calls).toBe(0);
  });
  it('sanitizes provider errors', async () => {
    await expect(requestAdvice({item,threshold:5},{mode:'offline-fixture',suggest:async()=>{throw new Error('private detail');}})).rejects.toMatchObject({code:'PROVIDER_FAILED',message:'PROVIDER_FAILED'});
  });
  it('normalizes and copies accepted output', () => {
    const raw = {...valid,rationale:' Review effort. '};
    expect(validateAdvice(raw,item.id)).toEqual(valid);
    expect(raw.rationale).toBe(' Review effort. ');
  });
});
