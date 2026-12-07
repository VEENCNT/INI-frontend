/**
 * Bearer-токен текущей сессии.
 *
 * Хранится только в памяти, а не в localStorage: после перезагрузки страницы
 * интерфейс намеренно возвращается в состояние гостя (см. authSlice), а
 * сессия пользователя при этом остаётся на сервере в cookie. Если бы токен
 * переживал F5, общий интерсептор авторизовал бы запросы, которые интерфейс
 * считает гостевыми — состояние Redux и заголовки разошлись бы.
 */
let authToken: string | null = null;

export function getAuthToken(): string | null {
  return authToken;
}

export function setAuthToken(token: string | null): void {
  authToken = token;
}
