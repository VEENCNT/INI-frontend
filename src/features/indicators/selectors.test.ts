import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FakeBackend, makeIndicator } from '../../test/fakeBackend';
import { createTestStore, type TestStore } from '../../test/testStore';
import { setCredentials } from '../auth/authSlice';
import {
  benchmarkIndicators,
  fetchDraft,
  fetchFeedFirst,
  fetchFeedNext,
  fetchIndicators,
  setFilterValue,
} from './indicatorsSlice';
import {
  selectAllIndicators,
  selectBenchmarkHistory,
  selectDraftLoading,
  selectFeedBatch,
  selectFeedCard,
  selectFeedLoading,
  selectFeedPosition,
  selectFeedTotal,
  selectLastTiming,
  selectLimit,
  selectListLoading,
  selectPage,
  selectTotal,
  selectTotalPages,
} from './selectors';

let backend: FakeBackend;
let store: TestStore;

beforeEach(() => {
  backend = new FakeBackend();
  store = createTestStore();
  backend.install();
  store.dispatch(setCredentials({ user: { userId: 1, login: 'doctor' }, token: 'test-token' }));
});

afterEach(() => {
  backend.restore();
});

describe('селекторы', () => {
  it('плитка возвращает показатели в порядке ids', async () => {
    backend.indicators = [makeIndicator(3), makeIndicator(1), makeIndicator(2)];
    await store.dispatch(fetchIndicators({}));

    expect(selectAllIndicators(store.getState()).map((item) => item.indicatorId)).toEqual([3, 1, 2]);
  });

  it('возвращает метаданные пагинации', async () => {
    backend.indicators = Array.from({ length: 45 }, (_, index) => makeIndicator(index + 1));
    await store.dispatch(fetchIndicators({ page: 2, limit: 20 }));

    const state = store.getState();
    expect(selectPage(state)).toBe(2);
    expect(selectLimit(state)).toBe(20);
    expect(selectTotal(state)).toBe(45);
    expect(selectTotalPages(state)).toBe(3);
  });

  it('время последнего запроса доступно в селекторе', async () => {
    await store.dispatch(fetchIndicators({ page: 1, limit: 20 }));

    const timing = selectLastTiming(store.getState());
    expect(timing?.page).toBe(1);
    expect(typeof timing?.durationMs).toBe('number');
  });

  it('история замеров обновляется через селектор', async () => {
    await store.dispatch(benchmarkIndicators({}));

    expect(selectBenchmarkHistory(store.getState())).toHaveLength(1);
  });

  it('лента возвращает текущую карточку и её номер в наборе', async () => {
    backend.indicators = [makeIndicator(1), makeIndicator(2)];
    await store.dispatch(fetchFeedFirst());
    await store.dispatch(fetchFeedNext());

    const state = store.getState();
    expect(selectFeedCard(state)?.indicatorId).toBe(2);
    expect(selectFeedPosition(state)).toBe(2);
    expect(selectFeedTotal(state)).toBe(2);
    expect(selectFeedBatch(state)).toBe(1);
  });

  it('мемоизирует карточку ленты при несвязанном изменении состояния', async () => {
    backend.indicators = [makeIndicator(1), makeIndicator(2)];
    await store.dispatch(fetchFeedFirst());
    const before = selectFeedCard(store.getState());

    store.dispatch(setFilterValue(42));

    expect(selectFeedCard(store.getState())).toBe(before);
  });

  it('флаги загрузки независимы: черновик не помечает список', () => {
    const pendingDraft = store.dispatch(fetchDraft());

    expect(selectDraftLoading(store.getState())).toBe(true);
    expect(selectListLoading(store.getState())).toBe(false);

    return pendingDraft.then(() => {
      expect(selectDraftLoading(store.getState())).toBe(false);
    });
  });

  it('флаги загрузки независимы: лента не помечает список', async () => {
    backend.indicators = [makeIndicator(1)];
    const pendingFeed = store.dispatch(fetchFeedFirst());

    expect(selectFeedLoading(store.getState())).toBe(true);
    expect(selectListLoading(store.getState())).toBe(false);

    await pendingFeed;
    expect(selectFeedLoading(store.getState())).toBe(false);
  });
});
