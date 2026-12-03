const path = require('path');

module.exports = {
  // Static HTML in renderer/out, loaded by the windows over file:// (main/utils/routes.ts).
  output: 'export',
  // Keep Next from tracing up to a lockfile outside the repository.
  outputFileTracingRoot: path.join(__dirname, '..'),
  webpack(config, options) {
    config.module.rules.push({
      test: /\.+(js|jsx|mjs|ts|tsx)$/,
      use: options.defaultLoaders.babel,
      include: [
        path.join(__dirname, '..', 'main', 'common'),
        path.join(__dirname, '..', 'main', 'remote-states', 'use-remote-state.ts')
      ]
    });

    config.devtool = 'cheap-module-source-map';

    if (!options.isServer) {
      // Pages run with nodeIntegration, so `electron` and Node built-ins are required at runtime.
      config.target = 'electron-renderer';

      // @electron/remote talks to the main process through Electron's internal bindings, so it is loaded
      // from node_modules at runtime instead of being bundled (see utils/remote.ts).
      const externals = config.externals ? [].concat(config.externals) : [];
      config.externals = [...externals, {'@electron/remote': 'commonjs @electron/remote'}];
    }

    return config;
  }
};
