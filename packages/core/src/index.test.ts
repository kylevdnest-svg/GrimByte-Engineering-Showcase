import { describe, expect, it } from 'vitest';
import { filterItems, sampleItems, summarize } from './index';
describe('dashboard domain', () => {
  it('aggregates all sample items', () => expect(summarize(sampleItems)).toEqual({total:8,resolved:4,active:2,queued:2,hours:29,completion:50}));
  it('combines team, status and case-insensitive search', () => expect(filterItems(sampleItems,'Platform','resolved','  API ').map(i=>i.id)).toEqual(['W-101']));
  it('accepts an empty query', () => expect(filterItems(sampleItems,'all','all','')).toHaveLength(8));
  it('returns a safe zero summary when no items match', () => expect(summarize(filterItems(sampleItems,'all','all','not found'))).toEqual({total:0,resolved:0,active:0,queued:0,hours:0,completion:0}));
  it('does not mutate the input', () => { const before = JSON.stringify(sampleItems); filterItems(sampleItems,'Product','all',''); summarize(sampleItems); expect(JSON.stringify(sampleItems)).toBe(before); });
});
