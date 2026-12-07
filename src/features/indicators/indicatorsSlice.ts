import {
  createSlice,
  createAsyncThunk,
  createEntityAdapter,
  type EntityState,
  type PayloadAction,
} from '@reduxjs/toolkit';
import type {
  BiochemicalIndicator,
  BiochemicalIndicatorDraft,
  BiochemicalIndicatorFilter,
  DraftMediaForm,
  DraftPublishForm,
} from '../../types';
import { mockIndicators } from '../../api/mockData';
import { biochemicalIndicatorApi } from '../../api/generated/client';
import { toDraft, toIndicator } from '../../api/dto';
import type { RootState } from '../../app/store';

/** Статус одного асинхронного потока (соглашение RTK). */
export type RequestStatus = 'idle' | 'loading' | 'succeeded' | 'failed';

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
 * два разных порядка одних и тех же id (`ids` и `feedIds`). Раньше данные
 * дублировались в `items` и `feedItems`, и каждый лайк/удаление приходилось
 * синхронизировать в двух списках вручную.
 */
export const indicatorsAdapter = createEntityAdapter<BiochemicalIndicator, number>({
  selectId: (indicator) => indicator.indicatorId,
});

interface IndicatorsState extends EntityState<BiochemicalIndicator, number> {
  /** Порядок ленты: данные берутся из entities, здесь только id. */
  feedIds: number[];
  feedIndex: number;
  filterValue: number | null;
  listStatus: RequestStatus;
  feedStatus: RequestStatus;
  draftStatus: RequestStatus;
  listError: string | null;
  draftError: string | null;
  draft: DraftState;
}

const initialState: IndicatorsState = {
  ...indicatorsAdapter.getInitialState(),
  feedIds: [],
  feedIndex: 0,
  filterValue: null,
  listStatus: 'idle',
  feedStatus: 'idle',
  draftStatus: 'idle',
  listError: null,
  draftError: null,
  draft: emptyDraft,
};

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

export const fetchIndicators = createAsyncThunk<
  BiochemicalIndicator[],
  BiochemicalIndicatorFilter,
  { state: RootState; rejectValue: string }
>('indicators/fetchIndicators', async (filter, { getState, rejectWithValue }) => {
  const { isAuthenticated } = getState().auth;
  try {
    const response = await biochemicalIndicatorApi.api.getBiochemicalIndicators({
      indicatorConcentration:
        filter.indicatorConcentration !== undefined
          ? String(filter.indicatorConcentration)
          : undefined,
    });
    return response.data.map(toIndicator);
  } catch {
    if (!isAuthenticated) {
      return applyMockFilter(mockIndicators, filter);
    }
    return rejectWithValue('Не удалось загрузить показатели с сервера');
  }
});

export const fetchFeedFirst = createAsyncThunk<
  BiochemicalIndicator[],
  void,
  { state: RootState; rejectValue: string }
>('indicators/fetchFeedFirst', async (_, { getState, rejectWithValue }) => {
  const { isAuthenticated } = getState().auth;
  try {
    const response = await biochemicalIndicatorApi.api.getBiochemicalIndicatorFeed();
    return [toIndicator(response.data)];
  } catch {
    if (!isAuthenticated) {
      return mockIndicators;
    }
    return rejectWithValue('Не удалось загрузить ленту с сервера');
  }
});

/** Лента: следующий опубликованный элемент относительно indicatorId.
 *  null в ответе — mock-режим гостя: просто листаем по кругу */
export const fetchFeedNext = createAsyncThunk<
  BiochemicalIndicator | null,
  number,
  { state: RootState; rejectValue: string }
>('indicators/fetchFeedNext', async (indicatorId, { getState, rejectWithValue }) => {
  const { isAuthenticated } = getState().auth;
  try {
    const response = await biochemicalIndicatorApi.api.getBiochemicalIndicatorFeed({
      indicatorId,
      next: 'true',
    });
    return toIndicator(response.data);
  } catch {
    if (!isAuthenticated) {
      return null;
    }
    return rejectWithValue('Не удалось загрузить следующий показатель');
  }
});

/** Лента: предзагрузить конкретный показатель (переход «Подробнее» из плитки). */
export const fetchFeedIndicator = createAsyncThunk<
  BiochemicalIndicator,
  number,
  { state: RootState; rejectValue: string }
>('indicators/fetchFeedIndicator', async (indicatorId, { getState, rejectWithValue }) => {
  const { isAuthenticated } = getState().auth;
  try {
    const response = await biochemicalIndicatorApi.api.getBiochemicalIndicators();
    const dto = response.data.find((item) => Number(item.indicatorId) === indicatorId);
    if (!dto) {
      return rejectWithValue('Показатель не найден');
    }
    return toIndicator(dto);
  } catch {
    if (!isAuthenticated) {
      const found = mockIndicators.find((item) => item.indicatorId === indicatorId);
      if (found) {
        return found;
      }
    }
    return rejectWithValue('Не удалось загрузить показатель');
  }
});

/** Черновик: загрузка текущего черновика пользователя (или дефолтной структуры) */
export const fetchDraft = createAsyncThunk<
  BiochemicalIndicatorDraft,
  void,
  { rejectValue: string }
>('indicators/fetchDraft', async (_, { rejectWithValue }) => {
  try {
    const response = await biochemicalIndicatorApi.api.getBiochemicalIndicatorDraft();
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
    await biochemicalIndicatorApi.api.createBiochemicalIndicatorDraft({
      title: form.title,
      image: form.imageFile,
      video: form.videoFile,
    });
    const response = await biochemicalIndicatorApi.api.getBiochemicalIndicatorDraft();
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
    await biochemicalIndicatorApi.api.publishBiochemicalIndicator(form);
    const response = await biochemicalIndicatorApi.api.getBiochemicalIndicators();
    return toIndicator(response.data[0]);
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
    await biochemicalIndicatorApi.api.deleteBiochemicalIndicator(indicatorId);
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
    await biochemicalIndicatorApi.api.likeBiochemicalIndicator(indicatorId, {
      like: like ? 1 : 0,
    });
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
    setFeedIndex(state, action: PayloadAction<number>) {
      if (action.payload >= 0 && action.payload < state.feedIds.length) {
        state.feedIndex = action.payload;
      }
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
        indicatorsAdapter.upsertMany(state, action.payload);
        state.ids = action.payload.map((indicator) => indicator.indicatorId);
      })
      .addCase(fetchIndicators.rejected, (state, action) => {
        state.listStatus = 'failed';
        state.listError = action.payload ?? 'Ошибка загрузки';
      })
      .addCase(fetchFeedFirst.pending, (state) => {
        state.feedStatus = 'loading';
      })
      .addCase(fetchFeedFirst.fulfilled, (state, action) => {
        state.feedStatus = 'succeeded';
        // Ориентируемся на доступность данных, а не на длину feedIds: если
        // показателей ленты в хранилище не осталось, ленту нужно наполнить
        // заново, иначе она останется пустой при непустом списке id.
        const hasAvailable = state.feedIds.some((indicatorId) => state.entities[indicatorId] !== undefined);
        if (!hasAvailable) {
          indicatorsAdapter.upsertMany(state, action.payload);
          state.feedIds = action.payload.map((indicator) => indicator.indicatorId);
          state.feedIndex = 0;
        }
      })
      .addCase(fetchFeedFirst.rejected, (state) => {
        state.feedStatus = 'failed';
      })
      .addCase(fetchFeedNext.pending, (state) => {
        state.feedStatus = 'loading';
      })
      .addCase(fetchFeedNext.fulfilled, (state, action) => {
        state.feedStatus = 'succeeded';
        if (action.payload === null) {
          // mock-режим гостя: листаем уже загруженную ленту по кругу
          if (state.feedIds.length > 0) {
            state.feedIndex = (state.feedIndex + 1) % state.feedIds.length;
          }
          return;
        }
        const indicatorId = action.payload.indicatorId;
        indicatorsAdapter.upsertOne(state, action.payload);
        const existingIndex = state.feedIds.indexOf(indicatorId);
        if (existingIndex !== -1) {
          state.feedIndex = existingIndex;
        } else {
          state.feedIds.push(indicatorId);
          state.feedIndex = state.feedIds.length - 1;
        }
      })
      .addCase(fetchFeedNext.rejected, (state) => {
        state.feedStatus = 'failed';
      })
      .addCase(fetchFeedIndicator.pending, (state) => {
        state.feedStatus = 'loading';
      })
      .addCase(fetchFeedIndicator.fulfilled, (state, action) => {
        state.feedStatus = 'succeeded';
        // Начинаем ленту с выбранного показателя; дальше «Следующий» продолжит с него.
        indicatorsAdapter.upsertOne(state, action.payload);
        state.feedIds = [action.payload.indicatorId];
        state.feedIndex = 0;
      })
      .addCase(fetchFeedIndicator.rejected, (state) => {
        state.feedStatus = 'failed';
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
        state.ids = [indicatorId, ...state.ids.filter((id) => id !== indicatorId)];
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
        state.feedIds = state.feedIds.filter((feedId) => feedId !== indicatorId);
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

export const { setFilterValue, resetFilter, setFeedIndex } = indicatorsSlice.actions;
export default indicatorsSlice.reducer;
