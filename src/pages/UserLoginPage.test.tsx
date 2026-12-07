import { Route, Routes } from 'react-router-dom';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import UserLoginPage from './UserLoginPage';
import { ROUTES } from '../routes';
import { FakeBackend } from '../test/fakeBackend';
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

function renderLogin() {
  renderWithProviders(
    <Routes>
      <Route path={ROUTES.login} element={<UserLoginPage />} />
      <Route path={ROUTES.grid} element={<div>экран плитки</div>} />
    </Routes>,
    { store, route: ROUTES.login },
  );
}

async function submit(login = 'alex_k', password = 'user2026') {
  const user = userEvent.setup();
  await user.type(screen.getByPlaceholderText('Введите логин'), login);
  await user.type(screen.getByPlaceholderText('Введите пароль'), password);
  await user.click(screen.getByRole('button', { name: 'Войти' }));
}

describe('страница «Вход»', () => {
  it('после успешного входа переходит в плитку и сохраняет пользователя', async () => {
    renderLogin();

    await submit();

    await waitFor(() => {
      expect(screen.getByText('экран плитки')).toBeInTheDocument();
    });
    const auth = store.getState().auth;
    expect(auth.isAuthenticated).toBe(true);
    expect(auth.user?.login).toBe('alex_k');
    expect(backend.authenticated).toBe(true);
  });

  it('при ошибке показывает сообщение и остаётся гостем', async () => {
    backend.failRequests = true;
    renderLogin();

    await submit();

    await waitFor(() => {
      expect(screen.getByText('Неверный логин или пароль')).toBeInTheDocument();
    });
    expect(store.getState().auth.isAuthenticated).toBe(false);
  });
});
