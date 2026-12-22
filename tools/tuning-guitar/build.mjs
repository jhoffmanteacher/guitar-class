/* Builds tuning-guitar.js (the site's root) from guitar.src.js. npm i once, then npm run build. */
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
/* The source's fingerprint goes in the built file, so checks.mjs 1gp can tell when the build is behind its source. */
const mark = createHash('sha256');
for (const f of ['guitar.src.js', 'pose.json', 'right.glb']) mark.update(readFileSync(f));
await build({ entryPoints: ['guitar.src.js'], bundle: true, minify: true, format: 'iife', globalName: 'TuningGuitar', loader: { '.glb': 'base64' },
  legalComments: 'none', banner: { js: readFileSync('banner.txt', 'utf8').replace('*/', `   Source: ${mark.digest('hex').slice(0, 16)} */`) }, outfile: '../../tuning-guitar.js' });
