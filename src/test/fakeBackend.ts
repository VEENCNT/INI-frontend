/**
 * Фейковый бэкенд для тестов.
 *
 * Реализует контракт из swagger.json независимо от `mockApi.ts`: тесты не
 * должны проверять реализацию её же кодом. Адаптер ставится на общий
 * экземпляр http (см. src/api/http.ts), поэтому им пользуются и thunk'и,
 * и сгенерированный клиент.
 *
 * Поддерживает пагинацию списка и Redis-ленту из 100 карточек с порядковыми
 * номерами: набор формируется один раз на владельца (гость/пользователь),
 * после последней карточки начинается новая лента.
 */
import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { http } from '../api/http';

export interface FakeIndicator {
  indicatorId: number;
  title: string;
  description: string;
  lowerReferenceLimit: number;
  upperReferenceLimit: number;
  imageUrl?: string;
  videoUrl?: string;
  likesCount: number;
  isLiked: boolean;
  isOwner: boolean;
}

export interface FakeDraft {
  indicatorId: number | null;
  title: string;
  description: string;
  lowerReferenceLimit: number | null;
  upperReferenceLimit: number | null;
  imageUrl?: string;
  videoUrl?: string;
}

export interface FakeBackendOptions {
  indicators?: FakeIndicator[];
  draft?: Partial<FakeDraft>;
  /** Сколько карточек формируется в одной ленте (у бэкенда — 100). */
  feedSize?: number;
}

export interface RecordedRequest {
  method: string;
  path: string;
  params: string;
}

interface FakeFeed {
  owner: string;
  ids: number[];
  cursor: number;
  batch: number;
}

/** Показатель с предсказуемыми значениями; поля можно переопределить. */
export function makeIndicator(indicatorId: number, overrides: Partial<FakeIndicator> = {}): FakeIndicator {
  return {
    indicatorId,
    title: `Показатель ${indicatorId}`,
    description: `Описание ${indicatorId}`,
    lowerReferenceLimit: 10,
    upperReferenceLimit: 20,
    likesCount: 0,
    isLiked: false,
    isOwner: false,
    ...overrides,
  };
}

function toDto(item: FakeIndicator) {
  return {
    indicatorId: item.indicatorId,
    title: item.title,
    description: item.description,
    lowerReferenceLimit: item.lowerReferenceLimit,
    upperReferenceLimit: item.upperReferenceLimit,
    imageUrl: item.imageUrl ?? '',
    videoUrl: item.videoUrl ?? '',
    creatorId: 1,
    createdAt: '2026-01-01T00:00:00.000Z',
    formedAt: null,
    isOwner: item.isOwner ? 1 : 0,
    isLiked: item.isLiked ? 1 : 0,
    likesCount: item.likesCount,
  };
}

function requestPath(config: InternalAxiosRequestConfig): string {
  return new URL(config.url ?? '', 'http://fake.local').pathname;
}

function requestParams(config: InternalAxiosRequestConfig): URLSearchParams {
  const url = new URL(config.url ?? '', 'http://fake.local');
  const params = new URLSearchParams(url.search);
  const extra = config.params as Record<string, unknown> | undefined;
  for (const [key, value] of Object.entries(extra ?? {})) {
    if (value !== undefined && value !== null) params.set(key, String(value));
  }
  return params;
}

function requestBody(config: InternalAxiosRequestConfig): Record<string, unknown> {
  const data = config.data;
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

const delay = () => new Promise((resolve) => setTimeout(resolve, 0));

export class FakeBackend {
  indicators: FakeIndicator[];
  draft: FakeDraft;
  requests: RecordedRequest[] = [];
  /** Имитация обрыва связи: запросы падают, как при недоступном сервере. */
  failRequests = false;
  authenticated = false;
  feedSize: number;

  private nextId: number;
  private feed: FakeFeed | null = null;

  constructor(options: FakeBackendOptions = {}) {
    this.indicators = options.indicators ?? [makeIndicator(1), makeIndicator(2)];
    this.feedSize = options.feedSize ?? 100;
    this.draft = {
      indicatorId: null,
      title: '',
      description: '',
      lowerReferenceLimit: null,
      upperReferenceLimit: null,
      ...options.draft,
    };
    this.nextId = Math.max(0, ...this.indicators.map((item) => item.indicatorId)) + 1;
  }

  install(): void {
    http.defaults.adapter = this.adapter;
  }

  restore(): void {
    http.defaults.adapter = undefined;
  }

  private draftDto() {
    return {
      indicatorId: this.draft.indicatorId,
      title: this.draft.title,
      description: this.draft.description,
      lowerReferenceLimit: this.draft.lowerReferenceLimit ?? 0,
      upperReferenceLimit: this.draft.upperReferenceLimit ?? 0,
      imageUrl: this.draft.imageUrl ?? '',
      videoUrl: this.draft.videoUrl ?? '',
      creatorId: 1,
      createdAt: '2026-01-01T00:00:00.000Z',
      formedAt: null,
      isOwner: 1,
      isLiked: 0,
      likesCount: 0,
    };
  }

  private respond<T>(config: InternalAxiosRequestConfig, data: T, status = 200): AxiosResponse<T> {
    return {
      data,
      status,
      statusText: status === 201 ? 'Created' : 'OK',
      headers: {},
      config,
      request: {},
    } as AxiosResponse<T>;
  }

  /* --------------------------- Redis-лента ---------------------------- */

  private owner(): string {
    return this.authenticated ? 'user:1' : 'guest';
  }

  private buildFeedIds(): number[] {
    return this.indicators.slice(0, this.feedSize).map((item) => item.indicatorId);
  }

  private ensureFeed(): FakeFeed {
    const owner = this.owner();
    if (!this.feed || this.feed.owner !== owner || this.feed.ids.length === 0) {
      this.feed = { owner, ids: this.buildFeedIds(), cursor: 0, batch: 1 };
    }
    return this.feed;
  }

  /** Сдвиг курсора; после последней карточки формируется новая лента. */
  private advanceFeed(feed: FakeFeed): void {
    feed.cursor += 1;
    if (feed.cursor >= feed.ids.length) {
      feed.batch += 1;
      feed.ids = this.buildFeedIds();
      feed.cursor = 0;
    }
  }

  private feedDto(feed: FakeFeed) {
    const item = this.indicators.find((entry) => entry.indicatorId === feed.ids[feed.cursor]);
    if (!item) return null;
    return {
      ...toDto(item),
      feedPosition: feed.cursor + 1,
      feedTotal: feed.ids.length,
      feedBatch: feed.batch,
    };
  }

  private adapter: AxiosAdapter = async (config) => {
    const method = (config.method ?? 'get').toUpperCase();
    const path = requestPath(config);
    const params = requestParams(config);
    this.requests.push({ method, path, params: params.toString() });

    // Микрозадержка делает состояния загрузки наблюдаемыми, как у настоящего HTTP.
    await delay();
    if (this.failRequests) {
      throw new Error('сеть недоступна');
    }

    const body = requestBody(config);

    if (path === '/api/auth/login' && method === 'POST') {
      this.authenticated = true;
      return this.respond(config, {
        token: 'test-token',
        userId: 1,
        login: String(body.login ?? 'doctor'),
      });
    }

    if (path === '/api/auth/logout' && method === 'POST') {
      this.authenticated = false;
      return this.respond(config, { message: 'ok' });
    }

    if (path === '/api/biochemical-indicators' && method === 'GET') {
      const raw = params.get('indicatorConcentration');
      const concentration = raw === null ? null : Number(raw);
      const filtered = this.indicators.filter(
        (item) =>
          concentration === null ||
          Number.isNaN(concentration) ||
          (concentration >= item.lowerReferenceLimit && concentration <= item.upperReferenceLimit),
      );

      const requestedPage = Number(params.get('page') ?? 1);
      const requestedLimit = Number(params.get('limit') ?? 20);
      const page = Number.isFinite(requestedPage) ? Math.max(1, Math.trunc(requestedPage)) : 1;
      const limit = Number.isFinite(requestedLimit)
        ? Math.min(100, Math.max(1, Math.trunc(requestedLimit)))
        : 20;
      const start = (page - 1) * limit;

      return this.respond(config, {
        data: filtered.slice(start, start + limit).map(toDto),
        total: filtered.length,
        page,
        limit,
        totalPages: Math.ceil(filtered.length / limit),
      });
    }

    if (path === '/api/biochemical-indicators/feed/session' && method === 'GET') {
      const feed = this.ensureFeed();
      return this.respond(config, {
        ownerType: this.authenticated ? 'user' : 'guest',
        batch: feed.batch,
        cursor: feed.cursor,
        total: feed.ids.length,
        cards: feed.ids.map((indicatorId, index) => ({ position: index + 1, indicatorId })),
      });
    }

    if (path === '/api/biochemical-indicators/feed' && method === 'GET') {
      const feed = this.ensureFeed();
      if (params.get('next') === 'true') {
        this.advanceFeed(feed);
      }
      const dto = this.feedDto(feed);
      if (!dto) {
        return this.respond(config, { message: 'Нет показателей для ленты' }, 503);
      }
      return this.respond(config, dto);
    }

    if (path === '/api/biochemical-indicators/draft' && method === 'GET') {
      return this.respond(config, this.draftDto());
    }

    if (path === '/api/biochemical-indicators/draft' && method === 'POST') {
      this.draft = {
        ...this.draft,
        indicatorId: this.draft.indicatorId ?? 999,
        title: String(body.title ?? this.draft.title),
      };
      return this.respond(config, {}, 201);
    }

    if (path === '/api/biochemical-indicators/draft/publish' && method === 'PUT') {
      const published = makeIndicator(this.nextId, {
        title: this.draft.title.trim() || 'Новый показатель',
        description: String(body.description ?? ''),
        lowerReferenceLimit: Number(body.lowerReferenceLimit ?? 0),
        upperReferenceLimit: Number(body.upperReferenceLimit ?? 0),
        imageUrl: this.draft.imageUrl,
        videoUrl: this.draft.videoUrl,
        isOwner: true,
      });
      this.nextId += 1;
      this.indicators = [published, ...this.indicators];
      this.draft = {
        indicatorId: null,
        title: '',
        description: '',
        lowerReferenceLimit: null,
        upperReferenceLimit: null,
      };
      return this.respond(config, toDto(published), 201);
    }

    const likeMatch = path.match(/^\/api\/biochemical-indicators\/(\d+)\/like$/);
    if (likeMatch && method === 'POST') {
      const item = this.indicators.find((entry) => entry.indicatorId === Number(likeMatch[1]));
      if (!item) return this.respond(config, { message: 'not found' }, 404);
      const like = Number(body.like) === 1;
      if (like !== item.isLiked) {
        item.isLiked = like;
        item.likesCount = Math.max(0, item.likesCount + (like ? 1 : -1));
      }
      return this.respond(config, toDto(item));
    }

    const deleteMatch = path.match(/^\/api\/biochemical-indicators\/(\d+)$/);
    if (deleteMatch && method === 'DELETE') {
      const id = Number(deleteMatch[1]);
      this.indicators = this.indicators.filter((item) => item.indicatorId !== id);
      return this.respond(config, { message: 'deleted' });
    }

    return this.respond(config, { message: `не реализовано: ${method} ${path}` }, 404);
  };
}
