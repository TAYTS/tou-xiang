import { expect, test } from 'vitest';

const sources = import.meta.glob<string>(['./*.ts', '!./*.test.ts'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

test('src/sim imports only itself and touches no DOM', () => {
  expect(Object.keys(sources).length).toBeGreaterThan(5);
  for (const [file, source] of Object.entries(sources)) {
    for (const [, path] of source.matchAll(/(?:from|import\()\s*['"]([^'"]+)['"]/g)) {
      expect(path, file).toMatch(/^\.\/\w+$/);
    }
    const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    expect(code, file).not.toMatch(
      /\b(window|document|navigator|performance|requestAnimationFrame)\b/,
    );
  }
});
