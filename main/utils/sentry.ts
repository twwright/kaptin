'use strict';

// Kap reported errors to Wulkano's Sentry project. Kaptin does not send telemetry anywhere,
// so this keeps the call sites' API and only logs locally (electron-log captures console output).
export const isSentryEnabled = false;

const Sentry = {
  captureException(error: unknown) {
    console.error(error);
    return '';
  }
};

export default Sentry;
