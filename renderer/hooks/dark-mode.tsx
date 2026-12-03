import {useState, useEffect} from 'react';

// Chromium's `prefers-color-scheme` follows Electron's nativeTheme, so this needs no round trip to the
// main process. (Kap read it through electron-util, which relied on the `remote` module.)
const darkModeQuery = () => window.matchMedia('(prefers-color-scheme: dark)');

const useDarkMode = () => {
  const [isDarkMode, setIsDarkMode] = useState(() => typeof window !== 'undefined' && darkModeQuery().matches);

  useEffect(() => {
    const query = darkModeQuery();
    const onChange = () => {
      setIsDarkMode(query.matches);
    };

    query.addEventListener('change', onChange);
    onChange();

    return () => {
      query.removeEventListener('change', onChange);
    };
  }, []);

  return isDarkMode;
};

export default useDarkMode;
