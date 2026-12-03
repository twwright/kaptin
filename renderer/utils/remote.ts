import type * as Remote from '@electron/remote';

// Electron 14 removed `electron.remote`; @electron/remote is the extracted module (enabled for every window
// in main/utils/remote.ts). It throws outside an Electron renderer, and Next prerenders each page in Node
// during `next export`, so this is `undefined` there, as `electron.remote` was.
// next.config.js keeps it out of the bundle, so it is loaded from node_modules at runtime.
const remote: typeof Remote | undefined = typeof process !== 'undefined' && process.type === 'renderer' ?
  require('@electron/remote') :
  undefined;

export default remote;
