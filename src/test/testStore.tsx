import React from 'react';
import { render } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import authReducer from '../features/auth/authSlice';
import indicatorsReducer from '../features/indicators/indicatorsSlice';

/** Стор с той же формой состояния, что и в приложении, но изолированный для теста. */
export const createTestStore = () =>
  configureStore({
    reducer: {
      auth: authReducer,
      indicators: indicatorsReducer,
    },
  });

export type TestStore = ReturnType<typeof createTestStore>;

interface RenderOptions {
  store?: TestStore;
  route?: string;
}

export function renderWithProviders(
  ui: React.ReactElement,
  { store = createTestStore(), route = '/' }: RenderOptions = {},
) {
  const view = render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
    </Provider>,
  );

  return { store, ...view };
}
