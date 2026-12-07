/** Миллисекунды в русской записи: 15.9 -> «15,9». */
export function formatMs(value: number): string {
  return value.toFixed(1).replace('.', ',');
}
