import { spawnSync } from 'node:child_process';

const result = spawnSync(
  'npx',
  [
    '@capacitor/assets',
    'generate',
    '--android',
    '--assetPath',
    'resources',
    '--iconBackgroundColor',
    '#F3AE24',
    '--iconBackgroundColorDark',
    '#F3AE24',
    '--splashBackgroundColor',
    '#F3AE24',
    '--splashBackgroundColorDark',
    '#F3AE24',
  ],
  { stdio: 'inherit', shell: true },
);

process.exit(result.status ?? 1);
