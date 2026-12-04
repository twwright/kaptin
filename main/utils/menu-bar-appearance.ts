import {nativeTheme} from 'electron';

// The tray icon is drawn in colour, so macOS can't tint it: its plain blocks have to be white on a
// dark menu bar and black on a light one. The menu bar follows the wallpaper, not just Dark Mode,
// and Electron doesn't expose its appearance, so read it the way an AppKit app would: from the
// effective appearance of the app's own NSStatusBarWindow (Electron's Tray lives in one), through
// the Objective-C runtime via koffi. Electron's main process runs on the Cocoa main thread.

type Call = (...args: any[]) => any;

let readAppearance: (() => string | undefined) | null | undefined;

const makeReader = () => {
  const koffi = require('koffi');
  const objc = koffi.load('/usr/lib/libobjc.A.dylib');
  const getClass: Call = objc.func('void *objc_getClass(const char *)');
  const sel: Call = objc.func('void *sel_registerName(const char *)');
  const send: Call = objc.func('void *objc_msgSend(void *, void *)');
  const sendIndex: Call = objc.func('void *objc_msgSend(void *, void *, unsigned long)');
  const sendCount: Call = objc.func('unsigned long objc_msgSend(void *, void *)');
  const sendString: Call = objc.func('const char *objc_msgSend(void *, void *)');
  const sendIsKind: Call = objc.func('bool objc_msgSend(void *, void *, void *)');

  const application = getClass('NSApplication');
  const statusBarWindow = getClass('NSStatusBarWindow');
  if (!application || !statusBarWindow) {
    throw new Error('NSStatusBarWindow is not available');
  }

  const s = {
    shared: sel('sharedApplication'),
    windows: sel('windows'),
    count: sel('count'),
    objectAtIndex: sel('objectAtIndex:'),
    isKindOfClass: sel('isKindOfClass:'),
    effectiveAppearance: sel('effectiveAppearance'),
    name: sel('name'),
    utf8: sel('UTF8String')
  };

  return () => {
    const windows = send(send(application, s.shared), s.windows);
    const count = Number(sendCount(windows, s.count));
    for (let i = 0; i < count; i++) {
      const window = sendIndex(windows, s.objectAtIndex, i);
      if (sendIsKind(window, s.isKindOfClass, statusBarWindow)) {
        const appearance = send(window, s.effectiveAppearance);
        return appearance ? sendString(send(appearance, s.name), s.utf8) as string : undefined;
      }
    }

    return undefined;
  };
};

/** Whether the menu bar the tray icon sits in is dark. Falls back to Dark Mode if it can't be read. */
export const isMenuBarDark = (): boolean => {
  if (readAppearance === undefined) {
    try {
      readAppearance = makeReader();
    } catch (error) {
      console.warn('Menu bar appearance unavailable, following Dark Mode instead:', error);
      readAppearance = null;
    }
  }

  try {
    const name = readAppearance?.();
    if (name) {
      return name.includes('Dark');
    }
  } catch (error) {
    console.warn('Could not read the menu bar appearance:', error);
    readAppearance = null;
  }

  return nativeTheme.shouldUseDarkColors;
};
