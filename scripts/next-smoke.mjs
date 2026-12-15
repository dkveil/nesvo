import { ensureDisplay } from './next-smoke-support.mjs';
import {
  smokeConnectionError,
  smokeWindowSettings,
} from './next-smoke-scaffold.mjs';
import { smokeSessions } from './next-smoke-sessions.mjs';

ensureDisplay();
await smokeWindowSettings();
await smokeConnectionError();
await smokeSessions();
console.log('next smoke passed');
