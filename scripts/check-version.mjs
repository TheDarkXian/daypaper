import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const packageJson = JSON.parse(await readFile(new URL('package.json', root), 'utf8'));
const tauriConfig = JSON.parse(await readFile(new URL('src-tauri/tauri.conf.json', root), 'utf8'));
const cargoToml = await readFile(new URL('src-tauri/Cargo.toml', root), 'utf8');
const cargoVersion = cargoToml.match(/^version\s*=\s*"([^"]+)"/m)?.[1];
const versions = { package: packageJson.version, tauri: tauriConfig.version, cargo: cargoVersion };

if (new Set(Object.values(versions)).size !== 1) {
  console.error('版本号不一致：', versions);
  process.exit(1);
}
console.log(`版本号一致：v${packageJson.version}`);
