/**
 * Демонстрационный режим работы без бэкенда (GitHub Pages).
 *
 * При сборке для GitHub Pages выставляется VITE_MOCK_MODE=true; дополнительно
 * режим включается автоматически на домене *.github.io и по параметру ?mock.
 * Все запросы к /api перехватываются axios-адаптером и обслуживаются локальными
 * данными из localStorage — приложение остаётся полностью работоспособным,
 * включая вход, лайки, черновик, публикацию и удаление.
 *
 * Здесь же эмулируется серверная часть дополнительного задания:
 * пагинация списка (> 100 карточек), лента из 100 случайных неповторяющихся
 * карточек с порядковыми номерами и «Redis»-набор текущей ленты.
 */
import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { http } from './http';
import { assetUrl } from '../utils/asset';
import { MOCK_FEED_SIZE, seedMockIndicators, type MockIndicator } from './mockData';

const STORAGE_KEY = 'ini-mock-state-v4';
const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

interface MockDraft {
  indicatorId: number | null;
  title: string;
  description: string;
  lowerReferenceLimit: number | null;
  upperReferenceLimit: number | null;
  imageUrl?: string;
  videoUrl?: string;
}

interface MockState {
  indicators: MockIndicator[];
  draft: MockDraft;
}

/** Эмуляция ленты в Redis: набор из 100 id, курсор и номер ленты. */
interface MockFeed {
  owner: string;
  ids: number[];
  cursor: number;
  batch: number;
}

let currentUserId = 0;
let feedState: MockFeed | null = null;

function seedDraft(): MockDraft {
  // Новый черновик должен быть пустым: без названия, описания и медиафайлов.
  return {
    indicatorId: null,
    title: '',
    description: '',
    lowerReferenceLimit: null,
    upperReferenceLimit: null,
  };
}

function loadState(): MockState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as MockState;
      if (Array.isArray(parsed.indicators) && parsed.indicators.length > 0) {
        return {
          indicators: parsed.indicators,
          draft: parsed.draft ?? seedDraft(),
        };
      }
    }
  } catch {
    // повреждённое localStorage игнорируем — стартуем с демо-данных
  }
  return { indicators: seedMockIndicators(), draft: seedDraft() };
}

const state: MockState = loadState();

function persist(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // приватный режим браузера и т.п. — демо продолжит работать в памяти
  }
}

function toDto(item: MockIndicator): Record<string, unknown> {
  return {
    indicatorId: item.indicatorId,
    title: item.title,
    description: item.description,
    lowerReferenceLimit: item.lowerReferenceLimit,
    upperReferenceLimit: item.upperReferenceLimit,
    imageUrl: item.imageUrl ?? '',
    videoUrl: item.videoUrl ?? '',
    creatorId: item.creatorId,
    createdAt: new Date().toISOString(),
    formedAt: new Date().toISOString(),
    isOwner: item.isOwner ? 1 : 0,
    isLiked: item.isLiked ? 1 : 0,
    likesCount: item.likesCount,
  };
}

function withViewer(item: MockIndicator): MockIndicator {
  return {
    ...item,
    isOwner: item.creatorId === currentUserId,
  };
}

function findIndicator(id: number): MockIndicator | undefined {
  return state.indicators.find((item) => item.indicatorId === id);
}

function parseBody(data: unknown): Record<string, unknown> {
  if (!data) return {};
  if (typeof data === 'string') {
    try {
      return JSON.parse(data) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  if (data instanceof FormData) {
    const result: Record<string, unknown> = {};
    data.forEach((value, key) => {
      result[key] = value;
    });
    return result;
  }
  if (typeof data === 'object') return data as Record<string, unknown>;
  return {};
}

function response<T>(config: InternalAxiosRequestConfig, data: T, status = 200): AxiosResponse<T> {
  return {
    data,
    status,
    statusText: status === 201 ? 'Created' : 'OK',
    headers: {},
    config,
    request: {},
  } as AxiosResponse<T>;
}

function queryFrom(config: InternalAxiosRequestConfig): URLSearchParams {
  const url = new URL(config.url ?? '', 'http://mock.local');
  const params = new URLSearchParams(url.search);
  const extra = config.params as Record<string, unknown> | undefined;
  if (extra) {
    Object.entries(extra).forEach(([key, value]) => {
      if (value !== undefined && value !== null) params.set(key, String(value));
    });
  }
  return params;
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/* ------------------------------- Лента ---------------------------------- */

function ownerKey(): string {
  return currentUserId ? `user:${currentUserId}` : 'guest';
}

/** Перемешивание копии массива (как ORDER BY random() на бэкенде). */
function shuffled<T>(items: T[]): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [result[index], result[randomIndex]] = [result[randomIndex], result[index]];
  }
  return result;
}

function buildFeedIds(): number[] {
  return shuffled(state.indicators.map((item) => item.indicatorId)).slice(0, MOCK_FEED_SIZE);
}

function ensureFeed(): MockFeed | null {
  if (state.indicators.length === 0) return null;
  const owner = ownerKey();
  if (!feedState || feedState.owner !== owner || feedState.ids.length === 0) {
    feedState = { owner, ids: buildFeedIds(), cursor: 0, batch: 1 };
  }
  return feedState;
}

function advanceFeed(feed: MockFeed): void {
  feed.cursor += 1;
  if (feed.cursor >= feed.ids.length) {
    feed.batch += 1;
    feed.ids = buildFeedIds();
    feed.cursor = 0;
  }
}

function currentFeedItem(feed: MockFeed): MockIndicator | undefined {
  return findIndicator(feed.ids[feed.cursor]);
}

function feedDto(feed: MockFeed, item: MockIndicator): Record<string, unknown> {
  return {
    ...toDto(item),
    feedPosition: feed.cursor + 1,
    feedTotal: feed.ids.length,
    feedBatch: feed.batch,
  };
}

const mockAdapter: AxiosAdapter = async (config) => {
  await delay(180);
  const requestUrl = new URL(config.url ?? '', 'http://mock.local');
  const path = requestUrl.pathname;
  const method = (config.method ?? 'get').toLowerCase();
  const params = queryFrom(config);
  const body = parseBody(config.data);

  // --- авторизация ---
  if (path === '/api/auth/login' && method === 'post') {
    currentUserId = 1;
    return response(config, {
      token: 'mock-token',
      userId: 1,
      login: String(body.login ?? 'doctor'),
    });
  }
  if (path === '/api/auth/register' && method === 'post') {
    currentUserId = 1;
    return response(config, {
      token: 'mock-token',
      userId: 1,
      login: String(body.login ?? 'doctor'),
    }, 201);
  }
  if (path === '/api/auth/logout' && method === 'post') {
    currentUserId = 0;
    feedState = null;
    return response(config, { message: 'ok' });
  }

  // --- список показателей: пагинация + фильтр ---
  if (path === '/api/biochemical-indicators' && method === 'get') {
    const rawConcentration = params.get('indicatorConcentration');
    const concentration = rawConcentration !== null ? Number(rawConcentration) : null;
    const filtered = state.indicators.filter((item) => {
      if (concentration === null || Number.isNaN(concentration)) return true;
      return concentration >= item.lowerReferenceLimit && concentration <= item.upperReferenceLimit;
    });

    const requestedPage = Number(params.get('page') ?? 1);
    const requestedLimit = Number(params.get('limit') ?? DEFAULT_PAGE_SIZE);
    const page = Number.isFinite(requestedPage) ? Math.max(1, Math.trunc(requestedPage)) : 1;
    const limit = Number.isFinite(requestedLimit)
      ? Math.min(MAX_PAGE_SIZE, Math.max(1, Math.trunc(requestedLimit)))
      : DEFAULT_PAGE_SIZE;

    const start = (page - 1) * limit;
    return response(config, {
      data: filtered
        .slice(start, start + limit)
        .map(withViewer)
        .map(toDto),
      total: filtered.length,
      page,
      limit,
      totalPages: Math.ceil(filtered.length / limit),
    });
  }

  // --- лента из «Redis» ---
  if (path === '/api/biochemical-indicators/feed' && method === 'get') {
    const feed = ensureFeed();
    if (!feed) {
      return response(config, { message: 'Нет показателей для ленты' }, 503);
    }
    if (params.get('next') === 'true') {
      advanceFeed(feed);
    }

    // Пропускаем карточки, которых уже нет в наборе (удалённые), — как бэкенд.
    let guard = 0;
    while (!currentFeedItem(feed) && guard < MOCK_FEED_SIZE * 2) {
      advanceFeed(feed);
      guard += 1;
    }

    const item = currentFeedItem(feed);
    if (!item) {
      return response(config, { message: 'Нет показателей для ленты' }, 503);
    }
    return response(config, feedDto(feed, item));
  }

  // --- набор 100 карточек текущей ленты ---
  if (path === '/api/biochemical-indicators/feed/session' && method === 'get') {
    const feed = ensureFeed();
    if (!feed) {
      return response(config, { message: 'Лента не сформирована' }, 404);
    }
    return response(config, {
      ownerType: currentUserId ? 'user' : 'guest',
      batch: feed.batch,
      cursor: feed.cursor,
      total: feed.ids.length,
      cards: feed.ids.map((indicatorId, index) => ({
        position: index + 1,
        indicatorId,
      })),
    });
  }

  // --- черновик ---
  if (path === '/api/biochemical-indicators/draft' && method === 'get') {
    return response(config, {
      indicatorId: state.draft.indicatorId,
      title: state.draft.title,
      description: state.draft.description,
      lowerReferenceLimit: state.draft.lowerReferenceLimit ?? 0,
      upperReferenceLimit: state.draft.upperReferenceLimit ?? 0,
      imageUrl: state.draft.imageUrl ?? '',
      videoUrl: state.draft.videoUrl ?? '',
      creatorId: currentUserId,
      createdAt: new Date().toISOString(),
      formedAt: null,
      isOwner: 1,
      isLiked: 0,
      likesCount: 0,
    });
  }
  if (path === '/api/biochemical-indicators/draft' && method === 'post') {
    const title = String(body.title ?? '');
    const image = body.image instanceof File ? URL.createObjectURL(body.image) : state.draft.imageUrl;
    const video = body.video instanceof File ? URL.createObjectURL(body.video) : state.draft.videoUrl;
    state.draft = {
      indicatorId: state.draft.indicatorId ?? Date.now(),
      title,
      description: state.draft.description,
      lowerReferenceLimit: state.draft.lowerReferenceLimit,
      upperReferenceLimit: state.draft.upperReferenceLimit,
      imageUrl: image,
      videoUrl: video,
    };
    persist();
    return response(config, {}, 201);
  }
  if (path === '/api/biochemical-indicators/draft/publish' && method === 'put') {
    const title = state.draft.title.trim() || 'Новый биохимический показатель';
    const item: MockIndicator = {
      indicatorId: Math.max(0, ...state.indicators.map((x) => x.indicatorId)) + 1,
      title,
      description: String(body.description ?? ''),
      lowerReferenceLimit: Number(body.lowerReferenceLimit ?? 0),
      upperReferenceLimit: Number(body.upperReferenceLimit ?? 0),
      imageUrl: state.draft.imageUrl ?? assetUrl('images/albumin.webp'),
      videoUrl: state.draft.videoUrl,
      likesCount: 0,
      isLiked: false,
      isOwner: true,
      creatorId: currentUserId || 1,
    };
    state.indicators = [item, ...state.indicators];
    state.draft = seedDraft();
    persist();
    return response(config, toDto(item), 201);
  }

  // --- удаление ---
  const deleteMatch = path.match(/^\/api\/biochemical-indicators\/(\d+)$/);
  if (deleteMatch && method === 'delete') {
    const id = Number(deleteMatch[1]);
    state.indicators = state.indicators.filter((item) => item.indicatorId !== id);
    persist();
    return response(config, { message: 'deleted' });
  }

  // --- лайк ---
  const likeMatch = path.match(/^\/api\/biochemical-indicators\/(\d+)\/like$/);
  if (likeMatch && method === 'post') {
    const id = Number(likeMatch[1]);
    const item = findIndicator(id);
    if (item) {
      const like = Number(body.like) === 1;
      item.isLiked = like;
      item.likesCount = Math.max(0, item.likesCount + (like ? 1 : -1));
      persist();
      return response(config, toDto(withViewer(item)));
    }
    return response(config, { message: 'not found' }, 404);
  }

  return response(config, { message: `mock: ${method} ${path} not implemented` }, 404);
};

/** Устанавливает mock-адаптер для всех запросов приложения. */
export function installMockApi(): void {
  // Сохраняем стартовое состояние, чтобы mock-объекты были видны
  // в localStorage сразу, а не только после первого изменения.
  persist();
  // Достаточно одного места: и сгенерированный клиент, и authApi ходят
  // через общий экземпляр http (см. ./http.ts).
  http.defaults.adapter = mockAdapter;
}

/** Включён ли демонстрационный режим. */
export function isMockMode(): boolean {
  if (import.meta.env.VITE_MOCK_MODE === 'true') return true;
  if (typeof window === 'undefined') return false;
  if (window.location.hostname.endsWith('github.io')) return true;
  return new URLSearchParams(window.location.search).has('mock');
}
