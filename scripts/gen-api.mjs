// pnpm gen:api: pulls the backend's OpenAPI document (URL or file path in OPENAPI_SOURCE),
// writes it to src/generated/openapi.json (form schemas at runtime) and generates TS types.
import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';

const source = process.env.OPENAPI_SOURCE ?? '../upasona-backend/docs/openapi.json';
const text = /^https?:/.test(source) ? await (await fetch(source)).text() : await readFile(source, 'utf8');
const doc = JSON.parse(text);
await writeFile('src/generated/openapi.json', JSON.stringify(doc));
// Run the CLI through node so it also works on Windows (node_modules/.bin holds shell shims there).
execFileSync(process.execPath, ['node_modules/openapi-typescript/bin/cli.js', 'src/generated/openapi.json', '-o', 'src/generated/api.d.ts'], { stdio: 'inherit' });
console.log(`OpenAPI: ${Object.keys(doc.paths).length} paths from ${source}`);
