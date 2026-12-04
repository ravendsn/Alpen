const { spawnSync } = require('node:child_process');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');

function run(script, env) {
  const result = spawnSync(process.execPath, [path.join(__dirname, script)], { env, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${script} failed (${result.signal || result.status})`);
}

const directory = mkdtempSync(path.join(tmpdir(), 'order-pulse-test-'));
try {
  for (const milestone of [2, 3]) {
    const env = {
      ...process.env,
      DB_PATH: path.join(directory, `m${milestone}.db`),
      DATABASE_URL: '',
      NODE_ENV: 'test',
      SESSION_SECRET: 'order-pulse-local-smoke-fixture',
    };
    run('seed.js', env);
    run(`smoke-milestone${milestone}.js`, env);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  rmSync(directory, { recursive: true, force: true });
}
