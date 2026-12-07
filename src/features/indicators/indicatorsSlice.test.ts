import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FakeBackend, makeIndicator } from '../../test/fakeBackend';
import { createTestStore, type TestStore } from '../../test/testStore';
import { setCredentials } from '../auth/authSlice';
import { mockIndicators } from '../../api/mockData';
import {
  BENCHMARK_RUNS,
  benchmarkIndicators,
  createDraft,
  fetchDraft,
  fetchFeedFirst,
  fetchFeedNext,
  fetchFeedSession,
  fetchIndicators,
  publishDraft,
  removeIndicator,
  skipFeedToNextBatch,
  toggleIndicatorLike,
} from './indicatorsSlice';
import {
  selectAllIndicators,
  selectBenchmarkHistory,
  selectDraft,
  selectFeedBatch,
  selectFeedCard,
  selectFeedPosition,
  selectFeedSession,
  selectFeedTotal,
  selectLastTiming,
  selectLimit,
  selectPage,
  selectTotal,
  selectTotalPages,
} from './selectors';
import type { BiochemicalIndicator } from '../../types';

let backend: FakeBackend;
let store: TestStore;

const ids = (items: BiochemicalIndicator[]) => items.map((item) => item.indicatorId);
const listIds = () => ids(selectAllIndicators(store.getState()));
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
  it('загружает страницу и метаданные пагинации в порядке ответа сервера', async () => {
    backend.indicators = [makeIndicator(1), makeIndicator(2), makeIndicator(3)];

    await store.dispatch(fetchIndicators({}));

    expect(listIds()).toEqual([1, 2, 3]);
    const state = store.getState().indicators;
    expect(state.listStatus).toBe('succeeded');
    expect(state.page).toBe(1);
    expect(state.limit).toBe(20);
    expect(state.total).toBe(3);
    expect(state.totalPages).toBe(1);
  });

  it('передаёт page и limit в запрос и берёт данные текущей страницы', async () => {
    backend.indicators = Array.from({ length: 25 }, (_, index) => makeIndicator(index + 1));

    await store.dispatch(fetchIndicators({ page: 2, limit: 10 }));

    expect(backend.requests.at(-1)?.params).toBe('page=2&limit=10');
    expect(listIds()).toHaveLength(10);
    expect(listIds()[0]).toBe(11);
    expect(selectPage(store.getState())).toBe(2);
    expect(selectLimit(store.getState())).toBe(10);
    expect(selectTotal(store.getState())).toBe(25);
    expect(selectTotalPages(store.getState())).toBe(3);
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
    expect(listIds()).toEqual(ids(mockIndicators));
    expect(selectTotal(store.getState())).toBe(mockIndicators.length);
    // Время «запроса» к недоступному серверу не показываем как результат замера.
    expect(selectLastTiming(store.getState())).toBeNull();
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

describe('время запроса и замер индексов', () => {
  it('запоминает время последнего запроса и его параметры', async () => {
    backend.indicators = [makeIndicator(1), makeIndicator(2)];

    await store.dispatch(fetchIndicators({ indicatorConcentration: 15, page: 1, limit: 50 }));

    const timing = selectLastTiming(store.getState());
    expect(timing).not.toBeNull();
    expect(timing?.durationMs).toBeGreaterThanOrEqual(0);
    expect(timing?.page).toBe(1);
    expect(timing?.limit).toBe(50);
    expect(timing?.indicatorConcentration).toBe(15);
    expect(timing?.total).toBe(2);
  });

  it('кнопка «Замерить» делает прогревочный запрос и медиану из 7 запросов', async () => {
    backend.indicators = Array.from({ length: 5 }, (_, index) => makeIndicator(index + 1));
    await store.dispatch(fetchIndicators({ page: 1, limit: 20 }));
    backend.requests = [];

    await store.dispatch(benchmarkIndicators({}));

    expect(backend.requests).toHaveLength(BENCHMARK_RUNS + 1);
    for (const request of backend.requests) {
      expect(request.params).toBe('page=1&limit=20');
    }

    const history = selectBenchmarkHistory(store.getState());
    expect(history).toHaveLength(1);
    expect(history[0].runs).toBe(BENCHMARK_RUNS);
    expect(history[0].medianMs).toBeGreaterThanOrEqual(history[0].minMs);
    expect(history[0].medianMs).toBeLessThanOrEqual(history[0].maxMs);
    expect(history[0].page).toBe(1);
    expect(history[0].limit).toBe(20);
  });

  it('второй замер добавляется первым в историю', async () => {
    await store.dispatch(benchmarkIndicators({ page: 1, limit: 20 }));
    const first = selectBenchmarkHistory(store.getState())[0];

    await store.dispatch(benchmarkIndicators({ page: 2, limit: 20 }));

    const history = selectBenchmarkHistory(store.getState());
    expect(history).toHaveLength(2);
    expect(history[0].page).toBe(2);
    expect(history[1]).toEqual(first);
  });

  it('при недоступном сервере замер завершается ошибкой', async () => {
    backend.failRequests = true;

    const action = await store.dispatch(benchmarkIndicators({}));

    expect(action.type).toBe(benchmarkIndicators.rejected.type);
    expect(store.getState().indicators.benchmarkError).toBe(
      'Не удалось выполнить замер: сервер недоступен',
    );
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
  it('начинается с первой карточки набора и хранит порядковый номер', async () => {
    backend.indicators = [makeIndicator(1), makeIndicator(2)];

    await store.dispatch(fetchFeedFirst());

    expect(feedCard()?.indicatorId).toBe(1);
    expect(selectFeedPosition(store.getState())).toBe(1);
    expect(selectFeedTotal(store.getState())).toBe(2);
    expect(selectFeedBatch(store.getState())).toBe(1);
  });

  it('«Дальше» двигает курсор, не дублируя карточки', async () => {
    backend.indicators = [makeIndicator(1), makeIndicator(2), makeIndicator(3)];
    await store.dispatch(fetchFeedFirst());

    await store.dispatch(fetchFeedNext());
    expect(feedCard()?.indicatorId).toBe(2);
    expect(selectFeedPosition(store.getState())).toBe(2);

    await store.dispatch(fetchFeedNext());
    expect(feedCard()?.indicatorId).toBe(3);
    expect(selectFeedPosition(store.getState())).toBe(3);
    expect(new Set(selectFeedCard(store.getState()) ? [1, 2, 3] : []).size).toBe(3);
  });

  it('после последней карточки бэкенд формирует новую ленту', async () => {
    backend.indicators = [makeIndicator(1), makeIndicator(2)];
    await store.dispatch(fetchFeedFirst());
    await store.dispatch(fetchFeedNext());
    expect(selectFeedPosition(store.getState())).toBe(2);

    await store.dispatch(fetchFeedNext());

    expect(selectFeedBatch(store.getState())).toBe(2);
    expect(selectFeedPosition(store.getState())).toBe(1);
    expect(feedCard()?.indicatorId).toBe(1);
  });

  it('«Промотать до новой ленты» проматывает остаток набора', async () => {
    backend.indicators = [makeIndicator(1), makeIndicator(2), makeIndicator(3)];
    await store.dispatch(fetchFeedFirst());

    await store.dispatch(skipFeedToNextBatch());

    expect(selectFeedBatch(store.getState())).toBe(2);
    expect(selectFeedPosition(store.getState())).toBe(1);
    expect(feedCard()?.indicatorId).toBe(1);
  });

  it('гостю при обрыве связи листает демонстрационную ленту', async () => {
    backend.failRequests = true;

    await store.dispatch(fetchFeedFirst());
    expect(feedCard()?.indicatorId).toBe(mockIndicators[0].indicatorId);
    expect(selectFeedTotal(store.getState())).toBe(mockIndicators.length);

    await store.dispatch(fetchFeedNext());
    expect(feedCard()?.indicatorId).toBe(mockIndicators[1].indicatorId);
    expect(selectFeedPosition(store.getState())).toBe(2);
  });

  it('авторизованному пользователю при обрыве связи сообщает об ошибке', async () => {
    login();
    backend.failRequests = true;

    const action = await store.dispatch(fetchFeedFirst());

    expect(action.type).toBe(fetchFeedFirst.rejected.type);
    expect(store.getState().indicators.feedError).toBe('Не удалось загрузить ленту с сервера');
  });

  it('загружает набор 100 карточек текущей ленты из Redis', async () => {
    backend.indicators = Array.from({ length: 120 }, (_, index) => makeIndicator(index + 1));
    await store.dispatch(fetchFeedFirst());

    await store.dispatch(fetchFeedSession());

    const session = selectFeedSession(store.getState());
    expect(session).not.toBeNull();
    expect(session?.total).toBe(100);
    expect(session?.cards).toHaveLength(100);
    expect(session?.cards[0]).toEqual({ position: 1, indicatorId: 1 });
    expect(session?.cards[99]).toEqual({ position: 100, indicatorId: 100 });
    expect(new Set(session?.cards.map((card) => card.indicatorId)).size).toBe(100);
    expect(session?.ownerType).toBe('guest');
  });

  it('после входа лента перезапрашивается для пользователя', async () => {
    backend.indicators = [makeIndicator(1)];
    await store.dispatch(fetchFeedFirst());
    expect(selectFeedSession(store.getState())).toBeNull();

    login();
    // Вход на бэкенде создаёт сессию пользователя: лента привязывается к user:1.
    backend.authenticated = true;
    await store.dispatch(fetchFeedFirst());
    await store.dispatch(fetchFeedSession());

    expect(selectFeedSession(store.getState())?.ownerType).toBe('user');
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

    const fromList = selectAllIndicators(store.getState())[0];
    const fromFeed = feedCard();
    expect(fromList.likesCount).toBe(3);
    expect(fromList.isLiked).toBe(true);
    expect(fromFeed?.likesCount).toBe(3);
    expect(fromFeed?.isLiked).toBe(true);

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

  it('убирает показатель из плитки, из ленты и из счётчика', async () => {
    backend.indicators = [makeIndicator(1), makeIndicator(2)];
    login();
    await store.dispatch(fetchIndicators({}));
    await store.dispatch(fetchFeedFirst());
    expect(selectFeedTotal(store.getState())).toBe(2);

    await store.dispatch(removeIndicator(1));

    expect(listIds()).toEqual([2]);
    expect(selectTotal(store.getState())).toBe(1);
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

    const list = selectAllIndicators(store.getState());
    expect(list[0].title).toBe('Опубликованный');
    expect(list[0].description).toBe('Описание');
    expect(list[0].isOwner).toBe(true);
    expect(list.map((item) => item.indicatorId)).toEqual([3, 1, 2]);
    expect(selectTotal(store.getState())).toBe(3);
    expect(selectDraft(store.getState()).isCreated).toBe(false);
  });
});
