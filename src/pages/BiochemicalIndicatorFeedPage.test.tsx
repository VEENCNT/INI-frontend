import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import BiochemicalIndicatorFeedPage from './BiochemicalIndicatorFeedPage';
import { setCredentials } from '../features/auth/authSlice';
import { fetchFeedFirst, fetchIndicators } from '../features/indicators/indicatorsSlice';
import { selectFeedBatch } from '../features/indicators/selectors';
import { FakeBackend, makeIndicator } from '../test/fakeBackend';
import { createTestStore, renderWithProviders, type TestStore } from '../test/testStore';

let backend: FakeBackend;
let store: TestStore;

beforeEach(() => {
  backend = new FakeBackend();
  backend.install();
  store = createTestStore();
});

afterEach(() => {
  backend.restore();
});

const login = () =>
  store.dispatch(setCredentials({ user: { userId: 1, login: 'doctor' }, token: 'test-token' }));
const currentTitle = () => document.querySelector('.feed-title')?.textContent;
const actionsCount = () => document.querySelectorAll('.action-item').length;
const clickNext = () =>
  userEvent.setup().click([...document.querySelectorAll<HTMLElement>('.actions-column .action-btn')].at(-1)!);

async function renderFeed() {
  await store.dispatch(fetchFeedFirst());
  renderWithProviders(<BiochemicalIndicatorFeedPage />, {
    store,
    route: '/biochemical-indicator/feed',
  });
  await waitFor(() => {
    expect(document.querySelector('.feed-title')).not.toBeNull();
  });
}

describe('страница «Лента»', () => {
  it('показывает текущий показатель и прогресс ленты', async () => {
    backend.indicators = [makeIndicator(1), makeIndicator(2), makeIndicator(3)];

    await renderFeed();

    expect(currentTitle()).toBe('Показатель 1');
    expect(document.querySelector('.feed-progress-bar')?.getAttribute('style')).toContain('33%');
  });

  it('«Дальше» меняет показатель', async () => {
    backend.indicators = [makeIndicator(1), makeIndicator(2)];
    await renderFeed();

    await clickNext();

    await waitFor(() => {
      expect(currentTitle()).toBe('Показатель 2');
    });
  });

  it('«Дальше» переключает несколько раз подряд', async () => {
    backend.indicators = [makeIndicator(1), makeIndicator(2), makeIndicator(3)];
    await renderFeed();

    await clickNext();
    await waitFor(() => expect(currentTitle()).toBe('Показатель 2'));

    await clickNext();
    await waitFor(() => expect(currentTitle()).toBe('Показатель 3'));
  });

  it('после последней карточки показывает новую ленту и уведомление', async () => {
    backend.indicators = [makeIndicator(1), makeIndicator(2)];
    await renderFeed();

    await clickNext();
    await waitFor(() => expect(currentTitle()).toBe('Показатель 2'));

    await clickNext();

    await waitFor(() => expect(currentTitle()).toBe('Показатель 1'));
    expect(screen.getByText('Сформирована новая лента №2')).toBeInTheDocument();
    expect(selectFeedBatch(store.getState())).toBe(2);
  });

  it('гостю не показывает действие «лайк»', async () => {
    backend.indicators = [makeIndicator(1)];

    await renderFeed();

    expect(actionsCount()).toBe(3);
  });

  it('авторизованному показывает действие «лайк»', async () => {
    login();
    backend.indicators = [makeIndicator(1)];

    await renderFeed();

    expect(actionsCount()).toBe(4);
  });

  it('по ?indicatorId= показывает выбранный в плитке показатель', async () => {
    backend.indicators = [makeIndicator(1), makeIndicator(2), makeIndicator(3)];
    await store.dispatch(fetchFeedFirst());
    await store.dispatch(fetchIndicators({}));

    renderWithProviders(<BiochemicalIndicatorFeedPage />, {
      store,
      route: '/biochemical-indicator/feed?indicatorId=3',
    });

    await waitFor(() => {
      expect(currentTitle()).toBe('Показатель 3');
    });
  });

  it('из открытого показателя «Дальше» продолжает обычную ленту', async () => {
    backend.indicators = [makeIndicator(1), makeIndicator(2), makeIndicator(3)];
    await store.dispatch(fetchFeedFirst());
    await store.dispatch(fetchIndicators({}));

    renderWithProviders(<BiochemicalIndicatorFeedPage />, {
      store,
      route: '/biochemical-indicator/feed?indicatorId=3',
    });
    await waitFor(() => expect(currentTitle()).toBe('Показатель 3'));

    await clickNext();

    await waitFor(() => {
      expect(currentTitle()).toBe('Показатель 2');
    });
  });
});
