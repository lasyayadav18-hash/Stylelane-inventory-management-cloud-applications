import { spawn } from 'node:child_process';
import process from 'node:process';

const isWin = process.platform === 'win32';

const server = spawn(process.execPath, ['--watch', 'server/index.js'], {
  stdio: 'inherit',
  env: { ...process.env, NODE_ENV: 'development' },
});

const vite = spawn(
  isWin ? 'npx.cmd' : 'npx',
  ['vite', '--port', '5173'],
  { stdio: 'inherit', shell: isWin }
);

const shutdown = () => {
  server.kill('SIGTERM');
  vite.kill('SIGTERM');
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
server.on('exit', (code) => {
  if (code && code !== 0) {
    console.error(`Server exited with code ${code}`);
  }
});
vite.on('exit', (code) => {
  if (code && code !== 0) {
    console.error(`Vite exited with code ${code}`);
  }
});
