import React from 'react';

// Kap sent renderer errors to Wulkano's Sentry project. Kaptin only logs them locally
// (main/utils/renderer-console.ts copies renderer console output to the main-process log).
class SentryErrorBoundary extends React.Component<{children: React.ReactNode}> {
  componentDidCatch(error, errorInfo) {
    console.error(error, errorInfo);

    // This is needed to render errors correctly in development / production
    super.componentDidCatch?.(error, errorInfo);
  }

  render() {
    return this.props.children;
  }
}

export default SentryErrorBoundary;
