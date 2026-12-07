import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FakeBackend, makeIndicator } from '../../test/fakeBackend';
import { createTestStore, type TestStore } from '../../test/testStore';
import { setCredentials } from '../auth/authSlice';
import { mockIndicators } from '../../api/mockData';
import {
  createDraft,
  fetchDraft,
  fetchFeedFirst,
  fetchFeedIndicator,
  fetchFeedNext,
  fetchIndicators,
  publishDraft,
  removeIndicator,
  toggleIndicatorLike,
} from './indicatorsSlice';
import {
  selectAllIndicators,
  selectDraft,
  selectFeedIndex,
  selectFeedItems,
} from './selectors';
import type { BiochemicalIndicator } from '../../types';

let backend: FakeBackend;
let store: TestStore;

const ids = (items: BiochemicalIndicator[]) => items.map((item) => item.indicatorId);
const listIds = () => ids(selectAllIndicators(store.getState()));
const feedIds = () => ids(selectFeedItems(store.getState()));
const currentFeedItem = () => {
  const items = selectFeedItems(store.getState());
  const index = selectFeedIndex(store.getState());
  return items[index] ?? items[0];
};
const login = () => {
  store.dispatch(setCredentials({ user: { userId: 1, login: 'doctor' }, token: 'test-token' }));
};

beforeEach(() => {
  backend = new FakeBackend();
  store = createTestStore();
  backend.install();
});

afterEach(() => {
  backend.restore();
});

describe('загрузка плитки', () => {
  it('загружает показатели в порядке ответа сервера', async () => {
    backend.indicators = [makeIndicator(1), makeIndicator(2), makeIndicator(3)];

    await store.dispatch(fetchIndicators({}));

    expect(listIds()).toEqual([1, 2, 3]);
    expect(store.getState().indicators.listStatus).toBe('succeeded');
  });

  it('передаёт концентрацию в запрос и показывает только подходящие показатели', async () => {
    backend.indicators = [
      makeIndicator(1, { lowerReferenceLimit: 10, upperReferenceLimit: 20 }),
      makeIndicator(2, { lowerReferenceLimit: 30, upperReferenceLimit: 40 }),
    ];

    await store.dispatch(fetchIndicators({ indicatorConcentration: 35 }));

    expect(listIds()).toEqual([2]);
    expect(backend.requests.at(-1)?.params).toBe('indicatorConcentration=35');
  });

  it('гостю при недоступном сервере показывает демонстрационные данные', async () => {
    backend.failRequests = true;

    const action = await store.dispatch(fetchIndicators({}));

    expect(action.type).toBe(fetchIndicators.fulfilled.type);
    expect(listIds()).toEqual(ids(mockIndicators));
  });

  it('демонстрационные данные тоже фильтруются по концентрации', async () => {
    backend.failRequests = true;

    await store.dispatch(fetchIndicators({ indicatorConcentration: 4 }));

    expect(listIds()).toEqual([2]);
  });

  it('авторизованному пользователю при недоступном сервере сообщает об ошибке', async () => {
    login();
    backend.failRequests = true;

    const action = await store.dispatch(fetchIndicators({}));

    expect(action.type).toBe(fetchIndicators.rejected.type);
    expect(action.payload).toBe('Не удалось загрузить показатели с сервера');
    expect(store.getState().indicators.listError).toBe('Не удалось загрузить показатели с сервера');
  });
});

// Регресс, найденный при ручной проверке: фильтрация плитки удаляла общие
// сущности, из-за чего лента теряла записи и «Следующий» переставал работать.
describe('фильтрация плитки не ломает ленту', () => {
  it('не удаляет записи ленты', async () => {
    backend.indicators = [
      makeIndicator(1, { lowerReferenceLimit: 10, upperReferenceLimit: 20 }),
      makeIndicator(2, { lowerReferenceLimit: 10, upperReferenceLimit: 20 }),
      makeIndicator(3, { lowerReferenceLimit: 30, upperReferenceLimit: 40 }),
    ];
    await store.dispatch(fetchFeedFirst());
    await store.dispatch(fetchFeedNext(1));
    expect(feedIds()).toEqual([1, 2]);

    await store.dispatch(fetchIndicators({ indicatorConcentration: 35 }));

    expect(listIds()).toEqual([3]);
    expect(feedIds()).toEqual([1, 2]);
  });

  it('не оставляет ленту пустой, если открытый показатель отфильтрован', async () => {
    backend.indicators = [
      makeIndicator(1, { lowerReferenceLimit: 10, upperReferenceLimit: 20 }),
      makeIndicator(2, { lowerReferenceLimit: 30, upperReferenceLimit: 40 }),
    ];
    await store.dispatch(fetchFeedIndicator(1));
    expect(feedIds()).toEqual([1]);

    // Фильтр 35 исключает открытый показатель, поэтому в ленте не остаётся данных.
    await store.dispatch(fetchIndicators({ indicatorConcentration: 35 }));

    // Повторная загрузка первого элемента должна наполнить ленту заново.
    await store.dispatch(fetchFeedFirst());
    expect(feedIds().length).toBeGreaterThan(0);
    expect(selectFeedItems(store.getState())).toHaveLength(1);
  });

  it('после фильтра «Следующий» действительно меняет показатель', async () => {
    backend.indicators = [
      makeIndicator(1, { lowerReferenceLimit: 10, upperReferenceLimit: 20 }),
      makeIndicator(2, { lowerReferenceLimit: 10, upperReferenceLimit: 20 }),
      makeIndicator(3, { lowerReferenceLimit: 30, upperReferenceLimit: 40 }),
    ];
    await store.dispatch(fetchFeedFirst());
    await store.dispatch(fetchFeedNext(1));
    await store.dispatch(fetchIndicators({ indicatorConcentration: 35 }));

    const before = currentFeedItem()?.indicatorId;
    await store.dispatch(fetchFeedNext(before ?? 0));
    const after = currentFeedItem()?.indicatorId;

    expect(before).toBeDefined();
    expect(after).toBeDefined();
    expect(after).not.toBe(before);
  });

  it('снятие фильтра возвращает полный список и не трогает ленту', async () => {
    backend.indicators = [makeIndicator(1), makeIndicator(2), makeIndicator(3)];
    await store.dispatch(fetchFeedFirst());
    await store.dispatch(fetchIndicators({ indicatorConcentration: 35 }));

    await store.dispatch(fetchIndicators({}));

    expect(listIds()).toEqual([1, 2, 3]);
    expect(feedIds()).toEqual([1]);
  });
});

describe('лента', () => {
  it('начинается с первого показателя и добавляет следующий', async () => {
    backend.indicators = [makeIndicator(1), makeIndicator(2)];

    await store.dispatch(fetchFeedFirst());
    expect(feedIds()).toEqual([1]);

    await store.dispatch(fetchFeedNext(1));
    expect(feedIds()).toEqual([1, 2]);
    expect(selectFeedIndex(store.getState())).toBe(1);
  });

  it('листает по кругу, не дублируя записи', async () => {
    backend.indicators = [makeIndicator(1), makeIndicator(2)];
    await store.dispatch(fetchFeedFirst());
    await store.dispatch(fetchFeedNext(1));

    await store.dispatch(fetchFeedNext(2));

    expect(feedIds()).toEqual([1, 2]);
    expect(selectFeedIndex(store.getState())).toBe(0);
  });

  it('гостю при обрыве связи листает уже загруженную ленту', async () => {
    backend.indicators = [makeIndicator(1), makeIndicator(2)];
    await store.dispatch(fetchFeedFirst());
    await store.dispatch(fetchFeedNext(1));
    backend.failRequests = true;

    const action = await store.dispatch(fetchFeedNext(2));

    expect(action.type).toBe(fetchFeedNext.fulfilled.type);
    expect(action.payload).toBeNull();
    expect(selectFeedIndex(store.getState())).toBe(0);
  });

  it('«Подробнее» открывает выбранный показатель первым', async () => {
    backend.indicators = [makeIndicator(1), makeIndicator(2), makeIndicator(3)];

    await store.dispatch(fetchFeedIndicator(3));

    expect(feedIds()).toEqual([3]);
    expect(selectFeedIndex(store.getState())).toBe(0);
  });
});

describe('лайк', () => {
  it('гость не может ставить лайк', async () => {
    await store.dispatch(fetchIndicators({}));

    const action = await store.dispatch(toggleIndicatorLike(1));

    expect(action.type).toBe(toggleIndicatorLike.rejected.type);
    expect(action.payload).toBe('Только авторизованный пользователь может ставить лайки');
  });

  it('обновляет единственную запись, видимую и в плитке, и в ленте', async () => {
    backend.indicators = [makeIndicator(1, { likesCount: 2 })];
    login();
    await store.dispatch(fetchIndicators({}));
    await store.dispatch(fetchFeedFirst());

    await store.dispatch(toggleIndicatorLike(1));

    const state = store.getState();
    const fromList = selectAllIndicators(state)[0];
    const fromFeed = selectFeedItems(state)[0];
    expect(fromList.likesCount).toBe(3);
    expect(fromList.isLiked).toBe(true);
    expect(fromFeed).toBe(fromList);

    await store.dispatch(toggleIndicatorLike(1));
    expect(selectAllIndicators(store.getState())[0].likesCount).toBe(2);
  });

  it('отклоняет лайк неизвестного показателя', async () => {
    login();

    const action = await store.dispatch(toggleIndicatorLike(42));

    expect(action.payload).toBe('Показатель не найден');
  });
});

describe('удаление', () => {
  it('гость не может удалять показатели', async () => {
    await store.dispatch(fetchIndicators({}));

    const action = await store.dispatch(removeIndicator(1));

    expect(action.type).toBe(removeIndicator.rejected.type);
    expect(action.payload).toBe('Только авторизованный пользователь может удалять показатели');
  });

  it('убирает показатель из плитки и из ленты', async () => {
    backend.indicators = [makeIndicator(1), makeIndicator(2)];
    login();
    await store.dispatch(fetchIndicators({}));
    await store.dispatch(fetchFeedFirst());
    expect(feedIds()).toEqual([1]);

    await store.dispatch(removeIndicator(1));

    expect(listIds()).toEqual([2]);
    expect(feedIds()).toEqual([]);
  });
});

describe('черновик', () => {
  it('загружает пустой черновик, не помечая его созданным', async () => {
    login();

    await store.dispatch(fetchDraft());

    const draft = selectDraft(store.getState());
    expect(draft.loaded).toBe(true);
    expect(draft.isCreated).toBe(false);
    expect(draft.title).toBe('');
  });

  it('после создания черновик считается созданным и содержит заголовок', async () => {
    login();
    await store.dispatch(fetchDraft());

    await store.dispatch(createDraft({ title: 'Новый показатель' }));

    const draft = selectDraft(store.getState());
    expect(draft.isCreated).toBe(true);
    expect(draft.title).toBe('Новый показатель');
  });

  it('публикация добавляет показатель первым в плитку и сбрасывает черновик', async () => {
    backend.indicators = [makeIndicator(1), makeIndicator(2)];
    login();
    await store.dispatch(fetchIndicators({}));
    await store.dispatch(fetchDraft());
    await store.dispatch(createDraft({ title: 'Опубликованный' }));

    await store.dispatch(
      publishDraft({ description: 'Описание', lowerReferenceLimit: 11, upperReferenceLimit: 22 }),
    );

    const list = selectAllIndicators(store.getState());
    expect(list[0].title).toBe('Опубликованный');
    expect(list[0].description).toBe('Описание');
    expect(list[0].isOwner).toBe(true);
    expect(list.map((item) => item.indicatorId)).toEqual([3, 1, 2]);
    expect(selectDraft(store.getState()).isCreated).toBe(false);
  });
});
