import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import BiochemicalIndicatorGridPage from './BiochemicalIndicatorGridPage';
import { setCredentials } from '../features/auth/authSlice';
import { fetchIndicators } from '../features/indicators/indicatorsSlice';
import { ROUTES } from '../routes';
import { FakeBackend, makeIndicator } from '../test/fakeBackend';
import { createTestStore, renderWithProviders, type TestStore } from '../test/testStore';

let backend: FakeBackend;
let store: TestStore;

/** Заглушка страницы ленты: показывает, на какой URL перешли. */
const FeedLocationSpy = () => {
  const location = useLocation();
  return <div data-testid="feed-location">{`${location.pathname}${location.search}`}</div>;
};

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
  await waitFor(() => {
    expect(document.querySelector('.loading-overlay')).toBeNull();
  });
}

describe('страница «Плитка»', () => {
  it('рисует карточку для каждого показателя', async () => {
    backend.indicators = [makeIndicator(1), makeIndicator(2), makeIndicator(3)];

    await renderGrid();

    expect(cards()).toHaveLength(3);
    expect(screen.getByText('Показатель 1')).toBeInTheDocument();
  });

  it('показывает число записей на текущей странице и номер страницы', async () => {
    backend.indicators = Array.from({ length: 45 }, (_, index) => makeIndicator(index + 1));

    await renderGrid();

    const summary = screen.getByText(/Найдено на странице:/);
    expect(summary).toHaveTextContent('Найдено на странице: 20');
    expect(summary).toHaveTextContent('страница 1');
    // Общее количество записей и общее число страниц на странице не выводятся.
    expect(summary).not.toHaveTextContent('45');
    expect(screen.queryByText(/из 3/)).toBeNull();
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

  it('фильтрует показатели по кнопке «Поиск» и сбрасывает страницу на первую', async () => {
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
    expect(backend.requests.at(-1)?.params).toBe('indicatorConcentration=35&page=1&limit=20');
  });

  it('при возврате на страницу сохраняет фильтр и страницу', async () => {
    const user = userEvent.setup();
    backend.indicators = [
      makeIndicator(1, { lowerReferenceLimit: 10, upperReferenceLimit: 20 }),
      makeIndicator(2, { lowerReferenceLimit: 30, upperReferenceLimit: 40 }),
    ];

    const first = renderWithProviders(<BiochemicalIndicatorGridPage />, {
      store,
      route: ROUTES.grid,
    });
    await waitFor(() => {
      expect(document.querySelector('.loading-overlay')).toBeNull();
    });

    fireEvent.input(document.querySelector('input[type=range]')!, { target: { value: '35' } });
    await user.click(screen.getByRole('button', { name: 'Поиск' }));
    await waitFor(() => {
      expect(cards()).toHaveLength(1);
    });

    // Уводим со страницы и возвращаемся с тем же Redux-состоянием.
    first.unmount();
    renderWithProviders(<BiochemicalIndicatorGridPage />, { store, route: ROUTES.grid });

    await waitFor(() => {
      expect(document.querySelector('.loading-overlay')).toBeNull();
    });
    expect(cards()).toHaveLength(1);
    expect(screen.getByText('Показатель 2')).toBeInTheDocument();
    expect(screen.getByText('Фильтр: 35 ед.')).toBeInTheDocument();
    expect(document.querySelector<HTMLInputElement>('input[type=range]')?.value).toBe('35');
  });

  it('переходит вперёд и назад по кнопкам пагинации', async () => {
    const user = userEvent.setup();
    backend.indicators = Array.from({ length: 25 }, (_, index) => makeIndicator(index + 1));
    await renderGrid();
    expect(cards()).toHaveLength(20);
    expect(screen.getByText('Страница 1')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Следующая страница' }));

    await waitFor(() => {
      expect(cards()).toHaveLength(5);
    });
    expect(screen.getByText('Показатель 21')).toBeInTheDocument();
    expect(screen.getByText('Страница 2')).toBeInTheDocument();
    expect(backend.requests.at(-1)?.params).toBe('page=2&limit=20');

    await user.click(screen.getByRole('button', { name: 'Предыдущая страница' }));

    await waitFor(() => {
      expect(cards()).toHaveLength(20);
    });
    expect(screen.getByText('Страница 1')).toBeInTheDocument();
    expect(backend.requests.at(-1)?.params).toBe('page=1&limit=20');
  });

  it('меняет размер страницы и запрашивает сервер с новым limit', async () => {
    backend.indicators = Array.from({ length: 25 }, (_, index) => makeIndicator(index + 1));
    await renderGrid();

    fireEvent.change(screen.getByLabelText('Карточек на странице'), { target: { value: '50' } });

    await waitFor(() => {
      expect(cards()).toHaveLength(25);
    });
    expect(backend.requests.at(-1)?.params).toBe('page=1&limit=50');
  });

  it('показывает время последнего запроса в сводке', async () => {
    backend.indicators = [makeIndicator(1)];

    await renderGrid();

    expect(document.querySelector('.query-time-badge')?.textContent).toMatch(/мс/);
    // Отдельной плашки с замером на странице больше нет.
    expect(document.querySelector('.benchmark-card')).toBeNull();
  });

  it('«Подробнее» открывает выбранный показатель на странице «Лента»', async () => {
    backend.indicators = [makeIndicator(1)];
    await store.dispatch(fetchIndicators({}));
    renderWithProviders(
      <Routes>
        <Route path={ROUTES.grid} element={<BiochemicalIndicatorGridPage />} />
        <Route path={ROUTES.feed} element={<FeedLocationSpy />} />
      </Routes>,
      { store, route: ROUTES.grid },
    );
    await waitFor(() => {
      expect(document.querySelector('.loading-overlay')).toBeNull();
    });

    await userEvent.setup().click(screen.getByRole('button', { name: 'Подробнее' }));

    expect(screen.getByTestId('feed-location').textContent).toBe(
      `${ROUTES.feed}?indicatorId=1`,
    );
  });
});
