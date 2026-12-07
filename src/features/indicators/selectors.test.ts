import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FakeBackend, makeIndicator } from '../../test/fakeBackend';
import { createTestStore, type TestStore } from '../../test/testStore';
import { setCredentials } from '../auth/authSlice';
import {
  fetchDraft,
  fetchFeedFirst,
  fetchFeedNext,
  fetchIndicators,
  setFilterValue,
} from './indicatorsSlice';
import {
  selectAllIndicators,
  selectDraftLoading,
  selectFeedIndex,
  selectFeedItems,
  selectFeedLoading,
  selectListLoading,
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

  it('лента возвращает показатели в порядке feedIds', async () => {
    backend.indicators = [makeIndicator(1), makeIndicator(2)];
    await store.dispatch(fetchFeedFirst());
    await store.dispatch(fetchFeedNext(1));

    expect(selectFeedItems(store.getState()).map((item) => item.indicatorId)).toEqual([1, 2]);
  });

  it('мемоизирует массив ленты при несвязанном изменении состояния', async () => {
    backend.indicators = [makeIndicator(1), makeIndicator(2)];
    await store.dispatch(fetchFeedFirst());
    const before = selectFeedItems(store.getState());

    store.dispatch(setFilterValue(42));

    expect(selectFeedItems(store.getState())).toBe(before);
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

  it('индекс ленты указывает на текущий показатель', async () => {
    backend.indicators = [makeIndicator(1), makeIndicator(2)];
    await store.dispatch(fetchFeedFirst());
    await store.dispatch(fetchFeedNext(1));

    expect(selectFeedIndex(store.getState())).toBe(1);
    expect(selectFeedItems(store.getState())[1].indicatorId).toBe(2);
  });
});
