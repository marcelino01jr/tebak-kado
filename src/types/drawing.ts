export const palette = ['#20334b', '#c42d52', '#16835c', '#ed9524', '#3280ce', '#9856c6'];
export const brushes = [4, 10, 20];
export const paperWidth = 480;
export const paperHeight = 320;
export const maxPoints = 1400;
export const maxLines = 120;
export const drawingRounds = 6;

// Each stroke contains a palette index, brush width, then x/y pairs.
export type Stroke = number[];
export interface Drawing {
  id: string;
  artist: string;
  answer?: string;
  options?: string[];
  lines?: Stroke[];
  misses: string[];
  score?: number;
}

export function validLines(lines: unknown): lines is Stroke[] {
  if (!Array.isArray(lines) || !lines.length || lines.length > maxLines) return false;
  let points = 0;
  return lines.every(line => {
    if (!Array.isArray(line) || line.length < 4 || line.length % 2 !== 0) return false;
    points += line.length / 2 - 1;
    return points <= maxPoints && brushes.includes(line[1]) && line.every((n, i) =>
      Number.isInteger(n) && n >= 0 && (i === 0 ? n < palette.length : n <= (i % 2 ? paperHeight : paperWidth)));
  });
}
