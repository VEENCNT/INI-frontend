/**
 * Демонстрационные данные приложения.
 *
 * Один и тот же стартовый набор используется и в демо-режиме на GitHub Pages
 * (`mockApi.ts`), и как офлайн-fallback для гостя, если бэкенд недоступен.
 * Поэтому плитка и лента в этих режимах показывают одинаковые показатели.
 */
import type { BiochemicalIndicator } from '../types';
import { assetUrl } from '../utils/asset';

/** Показатель демо-набора: модель фронтенда + идентификатор автора. */
export interface MockIndicator extends BiochemicalIndicator {
  creatorId: number;
}

/**
 * Единый стартовый набор: больше 100 карточек, чтобы работали пагинация
 * и лента из 100 карточек — как в Redis на реальном бэкенде.
 */
const MOCK_NAMES = [
  'Альбумин',
  'Холестерин',
  'Лимфоциты',
  'Глюкоза',
  'Инсулин',
  'Тиреотропный гормон',
  'С-реактивный белок',
  'Ферритин',
  'Гемоглобин',
  'Эритроциты',
  'Лейкоциты',
  'Тромбоциты',
  'Креатинин',
  'Мочевина',
  'Билирубин',
  'АЛТ',
  'АСТ',
  'Амилаза',
  'Кальций',
  'Железо',
  'Магний',
  'Калий',
  'Натрий',
  'Витамин D',
];

const MOCK_LEVELS = [
  'Крайне низкий',
  'Низкий',
  'Нижняя граница нормы',
  'Нормальный',
  'Верхняя граница нормы',
];

const MOCK_MEDIA: Array<[string, string]> = [
  ['albumin.webp', 'albumin.mp4'],
  ['cholesterol.webp', 'cholesterol.mp4'],
  ['lymphocytes.webp', 'lymphocytes.mp4'],
];

export const MOCK_FEED_SIZE = 100;

/** Перемешивание копии массива (как ORDER BY random() на бэкенде). */
export function shuffleItems<T>(items: readonly T[]): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [result[index], result[randomIndex]] = [result[randomIndex], result[index]];
  }
  return result;
}

/** Случайный набор id для ленты: 100 уникальных карточек из общего набора. */
export function createMockFeedIds(indicators: readonly { indicatorId: number }[]): number[] {
  return shuffleItems(indicators.map((indicator) => indicator.indicatorId)).slice(0, MOCK_FEED_SIZE);
}

export function seedMockIndicators(): MockIndicator[] {
  const count = MOCK_NAMES.length * MOCK_LEVELS.length; // 120 карточек
  return Array.from({ length: count }, (_, index) => {
    const name = MOCK_NAMES[index % MOCK_NAMES.length];
    const level = MOCK_LEVELS[Math.floor(index / MOCK_NAMES.length)];
    const lower = 100 + ((index * 137) % 4700);
    const upper = lower + 30 + ((index * 53) % 270);
    const [image, video] = MOCK_MEDIA[index % MOCK_MEDIA.length];

    return {
      indicatorId: index + 1,
      title: `${level} ${name} (${index + 1})`,
      description: `${name}: показатель крови, уровень — ${level.toLowerCase()}. Используется для оценки питания и расчёта индекса нутритивной недостаточности.`,
      lowerReferenceLimit: lower,
      upperReferenceLimit: upper,
      imageUrl: assetUrl(`images/${image}`),
      videoUrl: assetUrl(`videos/${video}`),
      likesCount: (index * 7) % 150,
      isLiked: index === 1,
      isOwner: false,
      creatorId: 2,
    };
  });
}

/**
 * Офлайн-fallback: тот же стартовый набор, что и в демо-режиме.
 * Используется, если реальный бэкенд недоступен.
 */
export const mockIndicators: BiochemicalIndicator[] = seedMockIndicators();
