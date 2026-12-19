/**
 * Run the TypeORM CLI without relying on node_modules/.bin.
 * Workspace installs hoist typeorm to the repo root, and the .bin symlink
 * can point at a missing backend/node_modules copy.
 */
const { existsSync } = require('node:fs');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const backendRoot = path.resolve(__dirname, '..');
const moduleRoots = [
  path.join(backendRoot, 'node_modules'),
  path.join(backendRoot, '..', 'node_modules'),
];
const moduleRoot = moduleRoots.find((dir) =>
  existsSync(path.join(dir, 'typeorm', 'cli-ts-node-commonjs.js')),
);

if (!moduleRoot) {
  console.error(
    'typeorm CLI not found. Install dependencies from the repo root, then retry.',
  );
  process.exit(1);
}

const cli = path.join(moduleRoot, 'typeorm', 'cli-ts-node-commonjs.js');
const result = spawnSync(process.execPath, [cli, ...process.argv.slice(2)], {
  cwd: backendRoot,
  stdio: 'inherit',
  env: {
    ...process.env,
    NODE_PATH: [moduleRoot, process.env.NODE_PATH].filter(Boolean).join(path.delimiter),
  },
});

process.exit(result.status ?? 1);
