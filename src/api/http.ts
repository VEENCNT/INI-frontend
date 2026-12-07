import axios from 'axios';
import { getAuthToken } from './authToken';

/**
 * Единственный HTTP-клиент приложения.
 *
 * Через него идут и запросы сгенерированного клиента (см. ./generated/client.ts),
 * и служебные запросы авторизации (./authApi.ts). Раньше это были два
 * независимых axios-клиента, из-за чего интерсепторы и mock-адаптер
 * настраивались в двух местах и легко расходились.
 *
 * baseURL пустой: все пути относительные. В dev-режиме их проксирует Vite
 * (см. vite.config.ts), в демо-режиме обслуживает mock-адаптер
 * (см. ./mockApi.ts).
 */
export const http = axios.create();

// Токен текущей сессии подставляется в каждый запрос, включая те, что
// сгенерированный клиент выполняет через этот же экземпляр.
http.interceptors.request.use((config) => {
  const token = getAuthToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});
