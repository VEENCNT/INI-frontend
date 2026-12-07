import {
  createSlice,
  createAsyncThunk,
  createEntityAdapter,
  type EntityState,
  type PayloadAction,
} from '@reduxjs/toolkit';
import type {
  BenchmarkResult,
  BiochemicalIndicator,
  BiochemicalIndicatorDraft,
  BiochemicalIndicatorFilter,
  DraftMediaForm,
  DraftPublishForm,
  FeedCard,
  FeedSession,
  IndicatorsQuery,
  PaginatedIndicators,
  QueryTiming,
} from '../../types';
import { mockIndicators } from '../../api/mockData';
import {
  DEFAULT_PAGE_SIZE,
  fetchFeedCard,
  fetchFeedSessionSnapshot,
  fetchIndicatorsPage,
} from '../../api/indicatorsApi';
import { biochemicalIndicatorApi } from '../../api/generated/client';
import { toDraft, toIndicator } from '../../api/dto';
import type { RootState } from '../../app/store';

/** Статус одного асинхронного потока (соглашение RTK). */
export type RequestStatus = 'idle' | 'loading' | 'succeeded' | 'failed';

/** Сколько запросов делает кнопка «Замерить» (медиана, как в бэкенд-бенчмарке). */
export const BENCHMARK_RUNS = 7;
/** Сколько замеров хранится в истории для сравнения «до/после индекса». */
const BENCHMARK_HISTORY_LIMIT = 6;
/**
 * Предохранитель для «промотать до новой ленты»: лента содержит не больше
 * 100 карточек, поэтому перейти в следующую можно максимум за 101 запрос.
 */
const FEED_SKIP_LIMIT = 101;

interface DraftState {
  loaded: boolean;
  isCreated: boolean;
  indicatorId: number | null;
  title: string;
  description: string;
  lowerReferenceLimit: number | null;
  upperReferenceLimit: number | null;
  imageUrl?: string;
  videoUrl?: string;
}

const emptyDraft: DraftState = {
  loaded: false,
  isCreated: false,
  indicatorId: null,
  title: '',
  description: '',
  lowerReferenceLimit: null,
  upperReferenceLimit: null,
  imageUrl: undefined,
  videoUrl: undefined,
};

/**
 * Нормализованное хранилище показателей.
 *
 * Показатель хранится в одном месте (`entities`), а плитка и лента — это лишь
 * два разных порядка одних и тех же id (`ids` и `feedCardId`). Раньше данные
 * дублировались в `items` и `feedItems`, и каждый лайк/удаление приходилось
 * синхронизировать в двух списках вручную.
 */
export const indicatorsAdapter = createEntityAdapter<BiochemicalIndicator, number>({
  selectId: (indicator) => indicator.indicatorId,
});

interface IndicatorsState extends EntityState<BiochemicalIndicator, number> {
  /** Порядок плитки: данные берутся из entities, здесь только id текущей страницы. */
  ids: number[];
  /** Текущий фильтр по концентрации (null — без фильтра). */
  filterValue: number | null;
  /** Пагинация плитки: параметры последнего ответа бэкенда. */
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  listStatus: RequestStatus;
  listError: string | null;
  /** Время последнего реального запроса плитки (для демонстрации индексов). */
  lastTiming: QueryTiming | null;
  benchmarkStatus: RequestStatus;
  benchmarkError: string | null;
  benchmarkHistory: BenchmarkResult[];
  /** Лента: текущая карточка и её порядковый номер в наборе из Redis. */
  feedCardId: number | null;
  feedPosition: number;
  feedTotal: number;
  feedBatch: number;
  feedStatus: RequestStatus;
  feedError: string | null;
  /** Набор 100 карточек текущей ленты из Redis (GET /feed/session). */
  feedSession: FeedSession | null;
  feedSessionStatus: RequestStatus;
  feedSessionError: string | null;
  draftStatus: RequestStatus;
  draftError: string | null;
  draft: DraftState;
}

const initialState: IndicatorsState = {
  ...indicatorsAdapter.getInitialState(),
  filterValue: null,
  page: 1,
  limit: DEFAULT_PAGE_SIZE,
  total: 0,
  totalPages: 0,
  listStatus: 'idle',
  listError: null,
  lastTiming: null,
  benchmarkStatus: 'idle',
  benchmarkError: null,
  benchmarkHistory: [],
  feedCardId: null,
  feedPosition: 0,
  feedTotal: 0,
  feedBatch: 0,
  feedStatus: 'idle',
  feedError: null,
  feedSession: null,
  feedSessionStatus: 'idle',
  feedSessionError: null,
  draftStatus: 'idle',
  draftError: null,
  draft: emptyDraft,
};

/** Время в миллисекундах с субмиллисекундной точностью. */
function nowMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

/**
 * Длительность только что выполненного запроса к API.
 *
 * В браузере берём PerformanceResourceTiming: его длительность не зависит от
 * того, насколько главный поток занят отрисовкой карточек (иначе одиночный
 * запрос может «весить» сотни миллисекунд из-за очереди событий). В jsdom и
 * других средах без resource timing возвращаемся к performance.now().
 */
function measuredDurationMs(started: number): number {
  if (typeof performance !== 'undefined' && typeof performance.getEntriesByType === 'function') {
    const entries = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
    for (let index = entries.length - 1; index >= 0; index -= 1) {
      const entry = entries[index];
      if (entry.startTime >= started - 1 && entry.name.includes('/api/biochemical-indicators')) {
        return entry.responseEnd - entry.startTime;
      }
    }
  }
  return nowMs() - started;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function applyMockFilter(
  indicators: BiochemicalIndicator[],
  filter: BiochemicalIndicatorFilter,
): BiochemicalIndicator[] {
  return indicators.filter((indicator) => {
    if (filter.indicatorConcentration !== undefined && !(
      filter.indicatorConcentration >= indicator.lowerReferenceLimit &&
      filter.indicatorConcentration <= indicator.upperReferenceLimit
    )) {
      return false;
    }
    return true;
  });
}

/**
 * Офлайн-страница из демонстрационных данных.
 * Повторяет контракт бэкенда: total/totalPages считаются по всему отфильтрованному
 * набору, page не «зажимается» молча — несуществующая страница вернёт пустой data.
 */
function buildMockPage(
  filter: BiochemicalIndicatorFilter,
  page: number,
  limit: number,
): PaginatedIndicators {
  const filtered = applyMockFilter(mockIndicators, filter);
  const total = filtered.length;
  const start = (page - 1) * limit;
  return {
    data: filtered.slice(start, start + limit),
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

export interface FetchIndicatorsResult {
  page: PaginatedIndicators;
  durationMs: number;
  /** 'server' — ответил бэкенд, 'mock' — гость без связи видит демо-данные. */
  source: 'server' | 'mock';
  indicatorConcentration: number | null;
}

export const fetchIndicators = createAsyncThunk<
  FetchIndicatorsResult,
  IndicatorsQuery | undefined,
  { state: RootState; rejectValue: string }
>('indicators/fetchIndicators', async (query = {}, { getState, rejectWithValue }) => {
  const { isAuthenticated } = getState().auth;
  const page = query.page ?? 1;
  const limit = query.limit ?? DEFAULT_PAGE_SIZE;
  const indicatorConcentration = query.indicatorConcentration ?? null;
  const started = nowMs();

  try {
    const result = await fetchIndicatorsPage({
      indicatorConcentration: query.indicatorConcentration,
      page,
      limit,
    });
    return {
      page: result,
      durationMs: round1(measuredDurationMs(started)),
      source: 'server',
      indicatorConcentration,
    };
  } catch {
    if (!isAuthenticated) {
      return {
        page: buildMockPage({ indicatorConcentration: query.indicatorConcentration }, page, limit),
        durationMs: round1(measuredDurationMs(started)),
        source: 'mock',
        indicatorConcentration,
      };
    }
    return rejectWithValue('Не удалось загрузить показатели с сервера');
  }
});

/**
 * Замер времени запроса: один прогревочный запрос и медиана из BENCHMARK_RUNS
 * запросов. Тем же способом измерялось ускорение от индексов в бэкенде,
 * поэтому «до/после» на фронтенде видно прямо в панели.
 */
export const benchmarkIndicators = createAsyncThunk<
  BenchmarkResult,
  { page?: number; limit?: number; indicatorConcentration?: number } | undefined,
  { state: RootState; rejectValue: string }
>('indicators/benchmarkIndicators', async (query = {}, { getState, rejectWithValue }) => {
  const state = getState().indicators;
  const page = query.page ?? state.page;
  const limit = query.limit ?? state.limit;
  const concentration =
    query.indicatorConcentration ?? state.filterValue ?? undefined;

  const request = () =>
    fetchIndicatorsPage({ indicatorConcentration: concentration, page, limit });

  try {
    // Прогрев, чтобы в выборку не попал запрос с холодным соединением/планом.
    await request();

    const durations: number[] = [];
    let total = 0;
    for (let run = 0; run < BENCHMARK_RUNS; run += 1) {
      const started = nowMs();
      const result = await request();
      durations.push(measuredDurationMs(started));
      total = result.total;
    }

    const sorted = [...durations].sort((a, b) => a - b);
    return {
      at: new Date().toISOString(),
      runs: BENCHMARK_RUNS,
      medianMs: round1(sorted[Math.floor(sorted.length / 2)]),
      minMs: round1(sorted[0]),
      maxMs: round1(sorted[sorted.length - 1]),
      page,
      limit,
      indicatorConcentration: concentration ?? null,
      total,
    };
  } catch {
    return rejectWithValue('Не удалось выполнить замер: сервер недоступен');
  }
});

/** Первая карточка ленты: бэкенд формирует набор из 100 карточек в Redis. */
export const fetchFeedFirst = createAsyncThunk<
  FeedCard | null,
  void,
  { state: RootState; rejectValue: string }
>('indicators/fetchFeedFirst', async (_, { getState, rejectWithValue }) => {
  const { isAuthenticated } = getState().auth;
  try {
    return await fetchFeedCard(false);
  } catch {
    if (!isAuthenticated) {
      return null;
    }
    return rejectWithValue('Не удалось загрузить ленту с сервера');
  }
});

/** Следующая карточка ленты; после 100-й бэкенд формирует новую ленту. */
export const fetchFeedNext = createAsyncThunk<
  FeedCard | null,
  void,
  { state: RootState; rejectValue: string }
>('indicators/fetchFeedNext', async (_, { getState, rejectWithValue }) => {
  const { isAuthenticated } = getState().auth;
  try {
    return await fetchFeedCard(true);
  } catch {
    if (!isAuthenticated) {
      return null;
    }
    return rejectWithValue('Не удалось загрузить следующий показатель');
  }
});

/**
 * Промотать текущую ленту до конца: последовательно запрашивает next, пока
 * бэкенд не вернёт карточку новой ленты. Демонстрирует авто-обновление
 * набора из 100 карточек после просмотра всех карточек текущей ленты.
 */
export const skipFeedToNextBatch = createAsyncThunk<
  FeedCard,
  void,
  { state: RootState; rejectValue: string }
>('indicators/skipFeedToNextBatch', async (_, { getState, rejectWithValue }) => {
  const { feedBatch } = getState().indicators;
  if (!feedBatch) {
    return rejectWithValue('Лента ещё не сформирована');
  }

  try {
    let card = await fetchFeedCard(true);
    for (let step = 1; step < FEED_SKIP_LIMIT; step += 1) {
      if (card.feedBatch !== feedBatch) break;
      card = await fetchFeedCard(true);
    }
    if (card.feedBatch === feedBatch) {
      return rejectWithValue('Не удалось перейти к следующей ленте');
    }
    return card;
  } catch {
    return rejectWithValue('Не удалось промотать ленту');
  }
});

/** Набор 100 карточек текущей ленты из Redis (для демонстрации хранения). */
export const fetchFeedSession = createAsyncThunk<
  FeedSession,
  void,
  { rejectValue: string }
>('indicators/fetchFeedSession', async (_, { rejectWithValue }) => {
  try {
    return await fetchFeedSessionSnapshot();
  } catch {
    return rejectWithValue('Не удалось получить набор карточек ленты из Redis');
  }
});

/** Черновик: загрузка текущего черновика пользователя (или дефолтной структуры) */
export const fetchDraft = createAsyncThunk<
  BiochemicalIndicatorDraft,
  void,
  { rejectValue: string }
>('indicators/fetchDraft', async (_, { rejectWithValue }) => {
  try {
    const response = await biochemicalIndicatorApi.api.biochemicalIndicatorControllerGetBiochemicalIndicatorDraft();
    return toDraft(response.data);
  } catch {
    return rejectWithValue('Не удалось загрузить черновик');
  }
});

/** Черновик: шаг 1 — создание (multipart: title, image, video) */
export const createDraft = createAsyncThunk<
  BiochemicalIndicatorDraft,
  DraftMediaForm,
  { rejectValue: string }
>('indicators/createDraft', async (form, { rejectWithValue }) => {
  try {
    await biochemicalIndicatorApi.api.biochemicalIndicatorControllerCreateBiochemicalIndicatorDraft({
      title: form.title,
      image: form.imageFile,
      video: form.videoFile,
    });
    const response =
      await biochemicalIndicatorApi.api.biochemicalIndicatorControllerGetBiochemicalIndicatorDraft();
    return toDraft(response.data);
  } catch {
    return rejectWithValue('Не удалось создать черновик');
  }
});

/** Черновик: шаг 2 — публикация (description, lowerReferenceLimit, upperReferenceLimit) */
export const publishDraft = createAsyncThunk<
  BiochemicalIndicator,
  DraftPublishForm,
  { rejectValue: string }
>('indicators/publishDraft', async (form, { rejectWithValue }) => {
  try {
    await biochemicalIndicatorApi.api.biochemicalIndicatorControllerPublishBiochemicalIndicator(form);
    const response =
      await biochemicalIndicatorApi.api.biochemicalIndicatorControllerGetBiochemicalIndicatorsList({
        page: 1,
        limit: 1,
      });
    const dto = response.data.data[0];
    if (!dto) {
      return rejectWithValue('Показатель опубликован, но не найден в списке');
    }
    return toIndicator(dto);
  } catch {
    return rejectWithValue('Не удалось опубликовать показатель');
  }
});

/** Удаление показателя (доступно только авторизованному пользователю) */
export const removeIndicator = createAsyncThunk<
  number,
  number,
  { state: RootState; rejectValue: string }
>('indicators/removeIndicator', async (indicatorId, { getState, rejectWithValue }) => {
  if (!getState().auth.isAuthenticated) {
    return rejectWithValue('Только авторизованный пользователь может удалять показатели');
  }
  try {
    await biochemicalIndicatorApi.api.biochemicalIndicatorControllerDeleteBiochemicalIndicator(
      indicatorId,
    );
  } catch {
    return rejectWithValue('Не удалось удалить показатель');
  }
  return indicatorId;
});

/** Лайк/анлайк (доступен только авторизованному пользователю), body { "like": 1 | 0 } */
export const toggleIndicatorLike = createAsyncThunk<
  { indicatorId: number; like: boolean },
  number,
  { state: RootState; rejectValue: string }
>('indicators/toggleIndicatorLike', async (indicatorId, { getState, rejectWithValue }) => {
  const { isAuthenticated } = getState().auth;
  if (!isAuthenticated) {
    return rejectWithValue('Только авторизованный пользователь может ставить лайки');
  }
  // Показатель один на всё приложение: и плитка, и лента смотрят в entities.
  const indicator = getState().indicators.entities[indicatorId];
  if (!indicator) {
    return rejectWithValue('Показатель не найден');
  }
  const like = !indicator.isLiked;
  try {
    await biochemicalIndicatorApi.api.biochemicalIndicatorControllerLikeBiochemicalIndicator(
      indicatorId,
      { like: like ? 1 : 0 },
    );
  } catch {
    return rejectWithValue('Не удалось поставить лайк');
  }
  return { indicatorId, like };
});

function draftFromResponse(draft: BiochemicalIndicatorDraft): DraftState {
  return {
    loaded: true,
    isCreated: Boolean(draft.indicatorId),
    indicatorId: draft.indicatorId,
    title: draft.title ?? '',
    description: draft.description ?? '',
    lowerReferenceLimit: draft.lowerReferenceLimit,
    upperReferenceLimit: draft.upperReferenceLimit,
    imageUrl: draft.imageUrl || undefined,
    videoUrl: draft.videoUrl || undefined,
  };
}

/** Записать карточку ленты в состояние (общая часть first/next/skip). */
function applyFeedCard(state: IndicatorsState, card: FeedCard) {
  indicatorsAdapter.upsertOne(state, card);
  state.feedCardId = card.indicatorId;
  state.feedPosition = card.feedPosition;
  state.feedTotal = card.feedTotal;
  state.feedBatch = card.feedBatch;
  state.feedStatus = 'succeeded';
  state.feedError = null;
}

/**
 * Гостевой офлайн-режим: листаем демо-набор по кругу.
 * Возвращает позицию/ленту так же, как бэкенд, и добавляет запись в entities.
 */
function applyMockFeed(state: IndicatorsState, direction: 'first' | 'next') {
  if (mockIndicators.length === 0) {
    state.feedStatus = 'succeeded';
    return;
  }
  indicatorsAdapter.upsertMany(state, mockIndicators);

  let batch = direction === 'first' ? 1 : state.feedBatch || 1;
  let position = direction === 'first' ? 1 : state.feedPosition + 1;
  if (position > mockIndicators.length) {
    position = 1;
    batch += 1;
  }

  state.feedCardId = mockIndicators[position - 1].indicatorId;
  state.feedPosition = position;
  state.feedTotal = mockIndicators.length;
  state.feedBatch = batch;
  state.feedStatus = 'succeeded';
  state.feedError = null;
}

const indicatorsSlice = createSlice({
  name: 'indicators',
  initialState,
  reducers: {
    setFilterValue(state, action: PayloadAction<number | null>) {
      state.filterValue = action.payload;
    },
    resetFilter(state) {
      state.filterValue = null;
    },
    /** Сброс набора из Redis (например, после смены пользователя). */
    resetFeed(state) {
      state.feedCardId = null;
      state.feedPosition = 0;
      state.feedTotal = 0;
      state.feedBatch = 0;
      state.feedStatus = 'idle';
      state.feedError = null;
      state.feedSession = null;
      state.feedSessionStatus = 'idle';
      state.feedSessionError = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchIndicators.pending, (state) => {
        state.listStatus = 'loading';
        state.listError = null;
      })
      .addCase(fetchIndicators.fulfilled, (state, action) => {
        state.listStatus = 'succeeded';
        // Только upsert, без setAll: сущности общие с лентой, и загрузка
        // отфильтрованного списка не должна удалять показатели, на которые
        // лента ещё ссылается (иначе её записи «исчезают» при фильтрации).
        indicatorsAdapter.upsertMany(state, action.payload.page.data);
        state.ids = action.payload.page.data.map((indicator) => indicator.indicatorId);
        state.page = action.payload.page.page;
        state.limit = action.payload.page.limit;
        state.total = action.payload.page.total;
        state.totalPages = action.payload.page.totalPages;
        if (action.payload.source === 'server') {
          state.lastTiming = {
            durationMs: action.payload.durationMs,
            at: new Date().toISOString(),
            page: action.payload.page.page,
            limit: action.payload.page.limit,
            indicatorConcentration: action.payload.indicatorConcentration,
            total: action.payload.page.total,
          };
        }
      })
      .addCase(fetchIndicators.rejected, (state, action) => {
        state.listStatus = 'failed';
        state.listError = action.payload ?? 'Ошибка загрузки';
      })
      .addCase(benchmarkIndicators.pending, (state) => {
        state.benchmarkStatus = 'loading';
        state.benchmarkError = null;
      })
      .addCase(benchmarkIndicators.fulfilled, (state, action) => {
        state.benchmarkStatus = 'succeeded';
        state.benchmarkHistory = [action.payload, ...state.benchmarkHistory].slice(
          0,
          BENCHMARK_HISTORY_LIMIT,
        );
      })
      .addCase(benchmarkIndicators.rejected, (state, action) => {
        state.benchmarkStatus = 'failed';
        state.benchmarkError = action.payload ?? 'Ошибка замера';
      })
      .addCase(fetchFeedFirst.pending, (state) => {
        state.feedStatus = 'loading';
        state.feedError = null;
      })
      .addCase(fetchFeedFirst.fulfilled, (state, action) => {
        if (action.payload === null) {
          applyMockFeed(state, 'first');
          return;
        }
        applyFeedCard(state, action.payload);
      })
      .addCase(fetchFeedFirst.rejected, (state, action) => {
        state.feedStatus = 'failed';
        state.feedError = action.payload ?? 'Ошибка загрузки ленты';
      })
      .addCase(fetchFeedNext.pending, (state) => {
        state.feedStatus = 'loading';
        state.feedError = null;
      })
      .addCase(fetchFeedNext.fulfilled, (state, action) => {
        if (action.payload === null) {
          applyMockFeed(state, 'next');
          return;
        }
        applyFeedCard(state, action.payload);
      })
      .addCase(fetchFeedNext.rejected, (state, action) => {
        state.feedStatus = 'failed';
        state.feedError = action.payload ?? 'Ошибка загрузки следующего показателя';
      })
      .addCase(skipFeedToNextBatch.pending, (state) => {
        state.feedStatus = 'loading';
        state.feedError = null;
      })
      .addCase(skipFeedToNextBatch.fulfilled, (state, action) => {
        applyFeedCard(state, action.payload);
      })
      .addCase(skipFeedToNextBatch.rejected, (state, action) => {
        state.feedStatus = 'failed';
        state.feedError = action.payload ?? 'Ошибка перехода к следующей ленте';
      })
      .addCase(fetchFeedSession.pending, (state) => {
        state.feedSessionStatus = 'loading';
        state.feedSessionError = null;
      })
      .addCase(fetchFeedSession.fulfilled, (state, action) => {
        state.feedSessionStatus = 'succeeded';
        state.feedSession = action.payload;
      })
      .addCase(fetchFeedSession.rejected, (state, action) => {
        state.feedSessionStatus = 'failed';
        state.feedSessionError = action.payload ?? 'Ошибка загрузки набора из Redis';
      })
      .addCase(fetchDraft.pending, (state) => {
        state.draftStatus = 'loading';
        state.draftError = null;
      })
      .addCase(fetchDraft.fulfilled, (state, action) => {
        state.draftStatus = 'succeeded';
        state.draft = draftFromResponse(action.payload);
      })
      .addCase(fetchDraft.rejected, (state, action) => {
        state.draftStatus = 'failed';
        state.draft = { ...emptyDraft, loaded: true };
        state.draftError = action.payload ?? 'Ошибка загрузки черновика';
      })
      .addCase(createDraft.pending, (state) => {
        state.draftStatus = 'loading';
        state.draftError = null;
      })
      .addCase(createDraft.fulfilled, (state, action) => {
        state.draftStatus = 'succeeded';
        state.draft = draftFromResponse(action.payload);
      })
      .addCase(createDraft.rejected, (state, action) => {
        state.draftStatus = 'failed';
        state.draftError = action.payload ?? 'Ошибка создания черновика';
      })
      .addCase(publishDraft.pending, (state) => {
        state.draftStatus = 'loading';
        state.draftError = null;
      })
      .addCase(publishDraft.fulfilled, (state, action) => {
        state.draftStatus = 'succeeded';
        // Новый показатель встаёт первым в плитку, не теряя порядка остальных.
        const indicatorId = action.payload.indicatorId;
        indicatorsAdapter.upsertOne(state, action.payload);
        if (state.page === 1) {
          state.ids = [indicatorId, ...state.ids.filter((id) => id !== indicatorId)];
        }
        state.total += 1;
        state.totalPages = Math.max(
          1,
          Math.ceil(state.total / (state.limit || DEFAULT_PAGE_SIZE)),
        );
        state.draft = { ...emptyDraft, loaded: true };
      })
      .addCase(publishDraft.rejected, (state, action) => {
        state.draftStatus = 'failed';
        state.draftError = action.payload ?? 'Ошибка публикации';
      })
      .addCase(removeIndicator.fulfilled, (state, action) => {
        // Одна запись — значит удаление из плитки автоматически удаляет и из ленты.
        const indicatorId = action.payload;
        indicatorsAdapter.removeOne(state, indicatorId);
        state.ids = state.ids.filter((id) => id !== indicatorId);
        state.total = Math.max(0, state.total - 1);
        state.totalPages = Math.ceil(state.total / (state.limit || DEFAULT_PAGE_SIZE));
        if (state.feedCardId === indicatorId) {
          // Текущая карточка ленты удалена — страница ленты запросит новую.
          state.feedCardId = null;
        }
      })
      .addCase(removeIndicator.rejected, (state, action) => {
        state.listError = action.payload ?? 'Ошибка удаления';
      })
      .addCase(toggleIndicatorLike.fulfilled, (state, action) => {
        // Лайк обновляет единственную запись, поэтому плитка и лента не расходятся.
        const { indicatorId, like } = action.payload;
        const indicator = state.entities[indicatorId];
        if (!indicator) return;
        indicator.isLiked = like;
        indicator.likesCount = Math.max(0, indicator.likesCount + (like ? 1 : -1));
      })
      .addCase(toggleIndicatorLike.rejected, (state, action) => {
        state.listError = action.payload ?? 'Ошибка лайка';
      });
  },
});

export const { setFilterValue, resetFilter, resetFeed } = indicatorsSlice.actions;
export default indicatorsSlice.reducer;
