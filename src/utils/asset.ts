/**
 * Формирует URL статического файла с учётом базового пути приложения.
 * На GitHub Pages приложение живёт в подкаталоге (например, /INI-frontend/),
 * поэтому абсолютные пути вида /images/... там не работают.
 */
export function assetUrl(path: string): string {
  if (/^(?:[a-z]+:)?\/\//i.test(path) || path.startsWith('data:') || path.startsWith('blob:')) {
    return path;
  }
  const base = import.meta.env.BASE_URL || '/';
  return `${base}${path.replace(/^\/+/, '')}`;
}
