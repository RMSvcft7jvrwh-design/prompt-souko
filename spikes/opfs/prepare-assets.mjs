import { copyFile, mkdir } from 'node:fs/promises';

const packageDir = new URL('./node_modules/@sqlite.org/sqlite-wasm/dist/', import.meta.url);
const vendorDir = new URL('./public/vendor/', import.meta.url);
await mkdir(vendorDir, { recursive: true });
for (const name of ['index.mjs', 'sqlite3.wasm']) {
  await copyFile(new URL(name, packageDir), new URL(name, vendorDir));
}
