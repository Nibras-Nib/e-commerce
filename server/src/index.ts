// Server entry point. Importing the app loads and validates env first (config/env.ts).
import { createApp } from './app.js';
import { env } from './config/env.js';

process.on('unhandledRejection', (reason: unknown) => {
  console.error('Unhandled promise rejection', reason);
  process.exit(1);
});

process.on('uncaughtException', (error: Error) => {
  console.error('Uncaught exception', error);
  process.exit(1);
});

const app = createApp();

app.listen(env.PORT, () => {
  console.log(`API listening on http://localhost:${env.PORT}`);
});
