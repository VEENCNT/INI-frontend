import { Route, Routes } from 'react-router-dom';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import BiochemicalIndicatorDraftPage from './BiochemicalIndicatorDraftPage';
import { ROUTES } from '../routes';
import { selectDraft } from '../features/indicators/selectors';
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

function renderDraft() {
  renderWithProviders(
    <Routes>
      <Route path={ROUTES.draft} element={<BiochemicalIndicatorDraftPage />} />
      <Route path={ROUTES.grid} element={<div>экран плитки</div>} />
    </Routes>,
    { store, route: ROUTES.draft },
  );
}

async function waitForDraftLoaded() {
  await waitFor(() => {
    expect(selectDraft(store.getState()).loaded).toBe(true);
  });
  await waitFor(() => {
    expect(document.querySelector('.loading-overlay')).toBeNull();
  });
}

const titleInput = () => screen.getByPlaceholderText('Например: Крайне низкий Альбумин');
const numberInputs = () => document.querySelectorAll<HTMLInputElement>('form input[type=number]');

describe('страница «Добавление»', () => {
  it('на первом шаге показывает загрузку медиа и не показывает поля публикации', async () => {
    renderDraft();
    await waitForDraftLoaded();

    expect(screen.getAllByRole('button', { name: /Загрузить/ })).toHaveLength(2);
    expect(document.querySelector('textarea')).toBeNull();
    expect(numberInputs()).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Далее' })).toBeInTheDocument();
  });

  it('после «Далее» появляются описание и границы', async () => {
    const user = userEvent.setup();
    renderDraft();
    await waitForDraftLoaded();

    await user.type(titleInput(), 'Новый показатель');
    await user.click(screen.getByRole('button', { name: 'Далее' }));

    await waitFor(() => {
      expect(document.querySelector('textarea')).not.toBeNull();
    });
    expect(numberInputs()).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Отправить' })).toBeInTheDocument();
  });

  it('публикует черновик и переходит в плитку', async () => {
    const user = userEvent.setup();
    backend.indicators = [];
    renderDraft();
    await waitForDraftLoaded();

    await user.type(titleInput(), 'Новый показатель');
    await user.click(screen.getByRole('button', { name: 'Далее' }));
    const textarea = await waitFor(() => {
      const element = document.querySelector('textarea');
      expect(element).not.toBeNull();
      return element!;
    });
    await user.type(textarea, 'Описание показателя');

    const inputs = numberInputs();
    await user.clear(inputs[0]);
    await user.type(inputs[0], '11');
    await user.clear(inputs[1]);
    await user.type(inputs[1], '22');

    await user.click(screen.getByRole('button', { name: 'Отправить' }));

    await waitFor(() => {
      expect(screen.getByText('экран плитки')).toBeInTheDocument();
    });
    expect(backend.indicators[0].title).toBe('Новый показатель');
    expect(backend.indicators[0].description).toBe('Описание показателя');
    expect(backend.indicators[0].lowerReferenceLimit).toBe(11);
    expect(backend.indicators[0].upperReferenceLimit).toBe(22);
  });
});
