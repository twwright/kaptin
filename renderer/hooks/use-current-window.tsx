import remote from '../utils/remote';

export const useCurrentWindow = () => {
  return remote.getCurrentWindow();
};
