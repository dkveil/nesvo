import type { NesvoNextApi } from './index.ts';

declare global {
  interface Window {
    nesvoNext: NesvoNextApi;
  }
}
