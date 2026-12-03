import execa from 'execa';

// Electron removed `clipboard.writeBuffer`, which Kap used to put an `NSFilenamesPboardType` plist on the
// clipboard. Write file URLs through NSPasteboard instead, so Finder, Mail, Slack and others paste the file.
const script = `
ObjC.import('AppKit');
function run(paths) {
  const pasteboard = $.NSPasteboard.generalPasteboard;
  pasteboard.clearContents;
  const urls = $.NSMutableArray.array;
  for (const path of paths) {
    urls.addObject($.NSURL.fileURLWithPath(path));
  }

  if (!pasteboard.writeObjects(urls)) {
    throw new Error('NSPasteboard refused the file URLs');
  }

  // Read the URL back before exiting. Without this round trip to the pasteboard server, the write was
  // lost about a third of the time when osascript exited straight away (macOS 26).
  if (pasteboard.stringForType('public.file-url').js === undefined) {
    throw new Error('The file URLs did not reach the pasteboard');
  }
}
`;

export const copyFilesToClipboard = async (filePaths: string[]) => {
  await execa('osascript', ['-l', 'JavaScript', '-e', script, ...filePaths]);
};
