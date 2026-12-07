/**
 * Маршруты приложения.
 *
 * Единый источник строк вместо литералов, разбросанных по роутеру,
 * навигации и кнопкам перехода: опечатка в пути теперь ловится типами.
 */
export const ROUTES = {
  root: '/',
  feed: '/biochemical-indicator/feed',
  grid: '/biochemical-indicator/grid',
  draft: '/biochemical-indicator/draft',
  login: '/user/login',
} as const;
