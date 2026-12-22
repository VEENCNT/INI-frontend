import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FakeBackend, makeIndicator } from '../../test/fakeBackend';
import { createTestStore, type TestStore } from '../../test/testStore';
import { setCredentials } from '../auth/authSlice';
import { mockIndicators } from '../../api/mockData';
import {
  createDraft,
  fetchDraft,
  fetchFeedFirst,
  fetchFeedNext,
  fetchIndicators,
  publishDraft,
  removeIndicator,
  toggleIndicatorLike,
} from './indicatorsSlice';
import {
  selectPageIndicators,
  selectDraft,
  selectFeedCard,
  selectHasNext,
  selectLastTiming,
  selectLimit,
  selectPage,
} from './selectors';
import type { BiochemicalIndicator } from '../../types';

let backend: FakeBackend;
let store: TestStore;

const ids = (items: BiochemicalIndicator[]) => items.map((item) => item.indicatorId);
const listIds = () => ids(selectPageIndicators(store.getState()));
const feedCard = () => selectFeedCard(store.getState());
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
  it('загружает страницу и параметры пагинации', async () => {
    backend.indicators = [makeIndicator(1), makeIndicator(2), makeIndicator(3)];

    await store.dispatch(fetchIndicators({}));

    expect(listIds()).toEqual([1, 2, 3]);
    const state = store.getState().indicators;
    expect(state.listStatus).toBe('succeeded');
    expect(state.page).toBe(1);
    expect(state.limit).toBe(20);
    expect(state.hasNext).toBe(false);
  });

  it('передаёт page и limit в запрос и берёт данные текущей страницы', async () => {
    backend.indicators = Array.from({ length: 25 }, (_, index) => makeIndicator(index + 1));

    await store.dispatch(fetchIndicators({ page: 2, limit: 10 }));

    expect(backend.requests.at(-1)?.params).toBe('page=2&limit=10');
    expect(listIds()).toHaveLength(10);
    expect(listIds()[0]).toBe(11);
    expect(selectPage(store.getState())).toBe(2);
    expect(selectLimit(store.getState())).toBe(10);
    expect(selectHasNext(store.getState())).toBe(true);
  });

  it('передаёт концентрацию в запрос и показывает только подходящие показатели', async () => {
    backend.indicators = [
      makeIndicator(1, { lowerReferenceLimit: 10, upperReferenceLimit: 20 }),
      makeIndicator(2, { lowerReferenceLimit: 30, upperReferenceLimit: 40 }),
    ];

    await store.dispatch(fetchIndicators({ indicatorConcentration: 35 }));

    expect(listIds()).toEqual([2]);
    expect(backend.requests.at(-1)?.params).toBe('indicatorConcentration=35&page=1&limit=20');
  });

  it('гостю при недоступном сервере показывает демонстрационные данные', async () => {
    backend.failRequests = true;

    const action = await store.dispatch(fetchIndicators({}));

    expect(action.type).toBe(fetchIndicators.fulfilled.type);
    const newestFirst = [...mockIndicators].sort(
      (left, right) => right.indicatorId - left.indicatorId,
    );
    expect(listIds()).toEqual(ids(newestFirst.slice(0, 20)));
    expect(selectHasNext(store.getState())).toBe(true);
    // Время «запроса» к недоступному серверу не показываем как результат замера.
    expect(selectLastTiming(store.getState())).toBeNull();
  });

  it('демонстрационные данные тоже фильтруются по концентрации', async () => {
    backend.failRequests = true;
    const concentration = mockIndicators[0].lowerReferenceLimit;

    await store.dispatch(fetchIndicators({ indicatorConcentration: concentration }));

    expect(listIds()).toEqual([mockIndicators[0].indicatorId]);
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

describe('время запроса', () => {
  it('запоминает время последнего запроса и его параметры', async () => {
    backend.indicators = [makeIndicator(1), makeIndicator(2)];

    await store.dispatch(fetchIndicators({ indicatorConcentration: 15, page: 1, limit: 50 }));

    const timing = selectLastTiming(store.getState());
    expect(timing).not.toBeNull();
    expect(timing?.durationMs).toBeGreaterThanOrEqual(0);
    expect(timing?.page).toBe(1);
    expect(timing?.limit).toBe(50);
    expect(timing?.indicatorConcentration).toBe(15);
  });
});

// Регресс, найденный при ручной проверке: фильтрация плитки удаляла общие
// сущности, из-за чего лента теряла карточку.
describe('фильтрация плитки не ломает ленту', () => {
  it('не удаляет текущую карточку ленты', async () => {
    backend.indicators = [
      makeIndicator(1, { lowerReferenceLimit: 10, upperReferenceLimit: 20 }),
      makeIndicator(2, { lowerReferenceLimit: 10, upperReferenceLimit: 20 }),
      makeIndicator(3, { lowerReferenceLimit: 30, upperReferenceLimit: 40 }),
    ];
    await store.dispatch(fetchFeedFirst());
    const before = feedCard();
    expect(before?.indicatorId).toBe(1);

    await store.dispatch(fetchIndicators({ indicatorConcentration: 35 }));

    expect(listIds()).toEqual([3]);
    expect(feedCard()?.indicatorId).toBe(1);
  });

  it('после фильтра «Дальше» действительно меняет показатель', async () => {
    backend.indicators = [
      makeIndicator(1, { lowerReferenceLimit: 10, upperReferenceLimit: 20 }),
      makeIndicator(2, { lowerReferenceLimit: 10, upperReferenceLimit: 20 }),
      makeIndicator(3, { lowerReferenceLimit: 30, upperReferenceLimit: 40 }),
    ];
    await store.dispatch(fetchFeedFirst());
    await store.dispatch(fetchIndicators({ indicatorConcentration: 35 }));

    const before = feedCard()?.indicatorId;
    await store.dispatch(fetchFeedNext());
    const after = feedCard()?.indicatorId;

    expect(before).toBe(1);
    expect(after).toBe(2);
  });
});

describe('лента из Redis', () => {
  it('начинается с первой карточки набора и хранит номер ленты', async () => {
    backend.indicators = [makeIndicator(1), makeIndicator(2)];

    await store.dispatch(fetchFeedFirst());

    expect(feedCard()?.indicatorId).toBe(1);
  });

  it('«Дальше» меняет карточку, не дублируя записи', async () => {
    backend.indicators = [makeIndicator(1), makeIndicator(2), makeIndicator(3)];
    await store.dispatch(fetchFeedFirst());

    await store.dispatch(fetchFeedNext());
    expect(feedCard()?.indicatorId).toBe(2);

    await store.dispatch(fetchFeedNext());
    expect(feedCard()?.indicatorId).toBe(3);
  });

  it('после последней карточки бэкенд формирует новую ленту', async () => {
    backend.indicators = [makeIndicator(1), makeIndicator(2)];
    await store.dispatch(fetchFeedFirst());
    await store.dispatch(fetchFeedNext());

    await store.dispatch(fetchFeedNext());

    expect(feedCard()?.indicatorId).toBe(1);
  });

  it('гостю при обрыве связи листает случайную демонстрационную ленту', async () => {
    backend.failRequests = true;

    await store.dispatch(fetchFeedFirst());
    const first = feedCard()?.indicatorId;
    expect(mockIndicators.some((item) => item.indicatorId === first)).toBe(true);

    await store.dispatch(fetchFeedNext());
    const second = feedCard()?.indicatorId;
    expect(mockIndicators.some((item) => item.indicatorId === second)).toBe(true);
    // В наборе из 100 карточек соседние карточки не повторяются.
    expect(second).not.toBe(first);
  });

  it('не создаёт несколько параллельных запросов первой карточки ленты', async () => {
    backend.indicators = [makeIndicator(1)];

    await Promise.all([store.dispatch(fetchFeedFirst()), store.dispatch(fetchFeedFirst())]);

    const feedRequests = backend.requests.filter(
      (request) => request.path === '/api/biochemical-indicators/feed',
    );
    expect(feedRequests).toHaveLength(1);
  });

  it('авторизованному пользователю при обрыве связи сообщает об ошибке', async () => {
    login();
    backend.failRequests = true;

    const action = await store.dispatch(fetchFeedFirst());

    expect(action.type).toBe(fetchFeedFirst.rejected.type);
    expect(store.getState().indicators.feedError).toBe('Не удалось загрузить ленту с сервера');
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

    const fromList = selectPageIndicators(store.getState())[0];
    const fromFeed = feedCard();
    expect(fromList.likesCount).toBe(3);
    expect(fromList.isLiked).toBe(true);
    expect(fromFeed?.likesCount).toBe(3);
    expect(fromFeed?.isLiked).toBe(true);

    await store.dispatch(toggleIndicatorLike(1));
    expect(selectPageIndicators(store.getState())[0].likesCount).toBe(2);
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

  it('убирает показатель из плитки, из ленты и из счётчика', async () => {
    backend.indicators = [makeIndicator(1), makeIndicator(2)];
    login();
    await store.dispatch(fetchIndicators({}));
    await store.dispatch(fetchFeedFirst());

    await store.dispatch(removeIndicator(1));

    expect(listIds()).toEqual([2]);
    expect(feedCard()).toBeNull();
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

    const list = selectPageIndicators(store.getState());
    expect(list[0].title).toBe('Опубликованный');
    expect(list[0].description).toBe('Описание');
    expect(list[0].isOwner).toBe(true);
    expect(list.map((item) => item.indicatorId)).toEqual([3, 1, 2]);
    expect(selectDraft(store.getState()).isCreated).toBe(false);
  });
});

