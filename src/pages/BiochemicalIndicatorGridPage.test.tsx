import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import BiochemicalIndicatorGridPage from './BiochemicalIndicatorGridPage';
import { setCredentials } from '../features/auth/authSlice';
import { fetchIndicators } from '../features/indicators/indicatorsSlice';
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
const cards = () => document.querySelectorAll('.indicator-card');

async function renderGrid() {
  await store.dispatch(fetchIndicators({}));
  renderWithProviders(<BiochemicalIndicatorGridPage />, {
    store,
    route: '/biochemical-indicator/grid',
  });
}

describe('страница «Плитка»', () => {
  it('рисует карточку для каждого показателя', async () => {
    backend.indicators = [makeIndicator(1), makeIndicator(2), makeIndicator(3)];

    await renderGrid();

    expect(cards()).toHaveLength(3);
    expect(screen.getByText('Показатель 1')).toBeInTheDocument();
  });

  it('гостю не показывает лайки и удаление', async () => {
    backend.indicators = [makeIndicator(1, { isOwner: true })];

    await renderGrid();

    expect(document.querySelectorAll('.like-pill')).toHaveLength(0);
    expect(screen.queryByRole('button', { name: 'Удалить' })).not.toBeInTheDocument();
  });

  it('авторизованному показывает лайки, а удаление — только владельцу', async () => {
    backend.indicators = [makeIndicator(1, { isOwner: true }), makeIndicator(2)];
    login();

    await renderGrid();

    expect(document.querySelectorAll('.like-pill')).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: 'Удалить' })).toHaveLength(1);
  });

  it('лайк увеличивает счётчик на карточке', async () => {
    const user = userEvent.setup();
    backend.indicators = [makeIndicator(1, { likesCount: 5 })];
    login();
    await renderGrid();

    await user.click(document.querySelector<HTMLElement>('.like-pill')!);

    await waitFor(() => {
      expect(document.querySelector('.like-count')?.textContent).toBe('6');
    });
  });

  it('фильтрует показатели по кнопке «Поиск»', async () => {
    const user = userEvent.setup();
    backend.indicators = [
      makeIndicator(1, { lowerReferenceLimit: 10, upperReferenceLimit: 20 }),
      makeIndicator(2, { lowerReferenceLimit: 30, upperReferenceLimit: 40 }),
    ];
    await renderGrid();
    expect(cards()).toHaveLength(2);

    fireEvent.input(document.querySelector('input[type=range]')!, { target: { value: '35' } });
    await user.click(screen.getByRole('button', { name: 'Поиск' }));

    await waitFor(() => {
      expect(cards()).toHaveLength(1);
    });
    expect(screen.getByText('Показатель 2')).toBeInTheDocument();
  });
});
