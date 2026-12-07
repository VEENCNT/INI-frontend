import { describe, expect, it } from 'vitest';
import { MOCK_FEED_SIZE, mockIndicators, seedMockIndicators } from './mockData';

describe('единый демонстрационный набор', () => {
  it('офлайн-fallback использует тот же стартовый набор, что и демо-режим', () => {
    expect(mockIndicators).toEqual(seedMockIndicators());
  });

  it('содержит больше 100 карточек — хватает на ленту и пагинацию', () => {
    expect(mockIndicators.length).toBeGreaterThan(MOCK_FEED_SIZE);
  });
});
