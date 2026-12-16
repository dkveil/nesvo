import { ensureDisplay } from './next-smoke-support.mjs';
import {
  smokeConnectionError,
  smokeWindowSettings,
} from './next-smoke-scaffold.mjs';
import { smokeModes } from './next-smoke-modes.mjs';
import { smokeSessions } from './next-smoke-sessions.mjs';

ensureDisplay();
await smokeWindowSettings();
await smokeConnectionError();
await smokeSessions();
await smokeModes();
console.log('next smoke passed');
