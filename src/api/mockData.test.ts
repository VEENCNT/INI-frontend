import { describe, expect, it } from 'vitest';
import { MOCK_FEED_SIZE, createMockFeedIds, mockIndicators, seedMockIndicators } from './mockData';

describe('единый демонстрационный набор', () => {
  it('офлайн-fallback использует тот же стартовый набор, что и демо-режим', () => {
    expect(mockIndicators).toEqual(seedMockIndicators());
  });

  it('содержит больше 100 карточек — хватает на ленту и пагинацию', () => {
    expect(mockIndicators.length).toBeGreaterThan(MOCK_FEED_SIZE);
  });

  it('лента формируется из 100 уникальных карточек набора', () => {
    const ids = createMockFeedIds(mockIndicators);

    expect(ids).toHaveLength(MOCK_FEED_SIZE);
    expect(new Set(ids).size).toBe(MOCK_FEED_SIZE);
    const available = new Set(mockIndicators.map((indicator) => indicator.indicatorId));
    expect(ids.every((indicatorId) => available.has(indicatorId))).toBe(true);
  });
});
