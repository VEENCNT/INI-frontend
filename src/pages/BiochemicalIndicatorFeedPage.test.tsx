import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import BiochemicalIndicatorFeedPage from './BiochemicalIndicatorFeedPage';
import { setCredentials } from '../features/auth/authSlice';
import { fetchFeedFirst } from '../features/indicators/indicatorsSlice';
import { selectFeedBatch, selectFeedSession } from '../features/indicators/selectors';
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
const badge = () => document.querySelector('.feed-batch-badge')?.textContent;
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
  it('показывает текущий показатель, номер ленты и порядковый номер карточки', async () => {
    backend.indicators = [makeIndicator(1), makeIndicator(2)];

    await renderFeed();

    expect(currentTitle()).toBe('Показатель 1');
    expect(badge()).toContain('Лента №1');
    expect(badge()).toContain('№ 1 / 2');
  });

  it('«Дальше» меняет показатель и сдвигает порядковый номер', async () => {
    backend.indicators = [makeIndicator(1), makeIndicator(2)];
    await renderFeed();

    await clickNext();

    await waitFor(() => {
      expect(currentTitle()).toBe('Показатель 2');
    });
    expect(badge()).toContain('№ 2 / 2');
  });

  it('после последней карточки показывает новую ленту и уведомление', async () => {
    backend.indicators = [makeIndicator(1), makeIndicator(2)];
    await renderFeed();

    await clickNext();
    await waitFor(() => expect(currentTitle()).toBe('Показатель 2'));

    await clickNext();

    await waitFor(() => expect(currentTitle()).toBe('Показатель 1'));
    expect(badge()).toContain('Лента №2');
    expect(badge()).toContain('№ 1 / 2');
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

  it('открывает набор 100 карточек текущей ленты из Redis', async () => {
    backend.indicators = [makeIndicator(1), makeIndicator(2)];
    await renderFeed();

    await userEvent.setup().click(screen.getByRole('button', { name: /Redis/ }));

    await waitFor(() => {
      expect(document.querySelectorAll('.redis-card-chip')).toHaveLength(2);
    });
    expect(screen.getByText('Лента в Redis: 100 карточек')).toBeInTheDocument();
    expect(document.querySelector('.redis-meta')?.textContent).toContain('гость');
    expect(document.querySelector('.redis-meta')?.textContent).toContain('лента №1');
    expect(document.querySelectorAll('.redis-card-chip.is-current')).toHaveLength(1);
    expect(selectFeedSession(store.getState())?.cards).toHaveLength(2);
  });

  it('«Промотать до новой ленты» переключает набор в Redis', async () => {
    backend.indicators = [makeIndicator(1), makeIndicator(2)];
    await renderFeed();
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: /Redis/ }));
    await waitFor(() => expect(document.querySelector('.redis-grid')).not.toBeNull());

    await user.click(screen.getByRole('button', { name: /Промотать до новой ленты/ }));

    await waitFor(() => {
      expect(selectFeedBatch(store.getState())).toBe(2);
    });
    await waitFor(() => {
      expect(document.querySelector('.redis-meta')?.textContent).toContain('лента №2');
    });
    expect(badge()).toContain('Лента №2');
  });
});
