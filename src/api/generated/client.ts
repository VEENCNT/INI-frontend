import { BiochemicalIndicatorApi } from './biochemicalIndicatorApi';
import { http } from '../http';

/**
 * Единственный экземпляр сгенерированного клиента.
 *
 * Конструктор класса создаёт собственный axios-экземпляр, поэтому сразу
 * подменяем его на общий http: так сгенерированный клиент получает
 * общие интерсепторы (Bearer-токен) и общий mock-адаптер демо-режима.
 */
export const biochemicalIndicatorApi = new BiochemicalIndicatorApi();
biochemicalIndicatorApi.instance = http;
