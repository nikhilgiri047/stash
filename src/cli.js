import { createApp } from './server.js';
import { parseArgs } from 'node:util';

const args = process.argv.slice(2);
const cmd = args[0];

if (cmd === 'serve') {
  const portIdx = args.indexOf('--port');
  const port = portIdx >= 0 ? Number(args[portIdx + 1]) : 8030;
  const host = '0.0.0.0';
  const server = createApp();
  server.listen(port, host, () => {
    console.log(`Stash listening on http://127.0.0.1:${port}`);
  });
} else {
  console.log('Usage: stash serve [--port 8030]');
  process.exit(cmd ? 1 : 0);
}
