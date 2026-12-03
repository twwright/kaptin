import {systemPreferences} from 'electron';

// One IPC round trip for every system colour. Kap's renderer asked for them one at a time over the
// synchronous `remote` module, about 34 blocking calls each time any window (including croppers) mounted.
export const getSystemColorsCss = (names: string[]) => names
  .map(name => `--system-${name}: ${systemPreferences.getColor(name as any)};`)
  .join('\n');
