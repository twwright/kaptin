// aperture 7 is ESM-only, and its dependency graph (tempy → temp-dir) uses top-level await, so Node's
// require(esm) cannot load it from this CommonJS main process. `module: node16` keeps this a real
// dynamic import(). The module is loaded once and shared.
type ApertureModule = typeof import('aperture', {with: {'resolution-mode': 'import'}});

let aperturePromise: Promise<ApertureModule> | undefined;

export const loadAperture = async (): Promise<ApertureModule> => {
  aperturePromise ??= import('aperture');
  return aperturePromise;
};
