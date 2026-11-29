import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

// Every checked-in product behavior suite is part of the required mobile CI job.
// Keep discovery restricted to executable tests, excluding fixtures and helpers.
const directory = path.dirname(fileURLToPath(import.meta.url));
const files = fs.readdirSync(directory).filter(name => /^product-.+\.test\.mjs$/.test(name)).sort();
if (!files.includes('product-ui.test.mjs') || files.length === 0) throw new Error('The native product suite is missing.');
for (const file of files) {
  console.log('\nNative product suite:', file);
  const result = spawnSync(process.execPath, [path.join(directory, file)], {stdio: 'inherit', env: process.env});
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}
console.log(JSON.stringify({scope: 'ALL_NATIVE_PRODUCT_SUITES', suites: files.length, files}));
