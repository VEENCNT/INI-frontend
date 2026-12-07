import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import Navigation from './Navigation';
import { ROUTES } from '../routes';
import { setCredentials } from '../features/auth/authSlice';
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

const labels = () => [...document.querySelectorAll('.nav-label')].map((node) => node.textContent);
const hrefs = () =>
  [...document.querySelectorAll('.bottom-navbar a')].map((node) => node.getAttribute('href'));

describe('нижняя навигация', () => {
  it('гостю показывает «Вход» и блокирует «Добавить»', () => {
    renderWithProviders(<Navigation />, { store, route: ROUTES.grid });

    expect(labels()).toEqual(['Лента', 'Добавить', 'Плитка', 'Вход']);
    expect(hrefs()).toEqual([ROUTES.feed, ROUTES.grid, ROUTES.login]);
    expect(document.querySelector('.nav-item.disabled .nav-label')?.textContent).toBe('Добавить');
    expect(document.querySelector('.nav-item.active .nav-label')?.textContent).toBe('Плитка');
  });

  it('авторизованному показывает «Выход» и выполняет выход', async () => {
    const user = userEvent.setup();
    store.dispatch(setCredentials({ user: { userId: 1, login: 'doctor' }, token: 'test-token' }));

    renderWithProviders(<Navigation />, { store, route: ROUTES.grid });

    expect(labels()).toEqual(['Лента', 'Добавить', 'Плитка', 'Выход']);

    await user.click(screen.getByText('Выход'));

    await waitFor(() => {
      expect(store.getState().auth.isAuthenticated).toBe(false);
    });
    expect(backend.authenticated).toBe(false);
  });
});
