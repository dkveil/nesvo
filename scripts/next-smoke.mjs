import { ensureDisplay } from './next-smoke-support.mjs';
import {
  smokeConnectionError,
  smokeWindowSettings,
} from './next-smoke-scaffold.mjs';

ensureDisplay();
await smokeWindowSettings();
await smokeConnectionError();
console.log('next smoke passed');
