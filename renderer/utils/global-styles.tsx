import {useState, useEffect, useMemo} from 'react';
import useDarkMode from '../hooks/dark-mode';
import remote from './remote';

const GlobalStyles = () => {
  const [accentColor, setAccentColor] = useState(remote.systemPreferences.getAccentColor());
  const isDarkMode = useDarkMode();

  const systemColors = useMemo(() => {
    return remote.require('./utils/system-colors').getSystemColorsCss(systemColorNames);
  }, [isDarkMode]);

  const updateAccentColor = (_, accentColor) => {
    setAccentColor(accentColor);
  };

  useEffect(() => {
    remote.systemPreferences.on('accent-color-changed', updateAccentColor);

    // Kap never removed this main-process listener, so every closed window (each cropper open created
    // new ones) left a dead listener behind.
    const remove = () => {
      remote.systemPreferences.removeListener('accent-color-changed', updateAccentColor);
    };

    window.addEventListener('beforeunload', remove);
    return () => {
      window.removeEventListener('beforeunload', remove);
      remove();
    };
  }, []);

  return (
    <style jsx global>{`
      html {
        font-size: 62.5%;
      }

      body,
      .cover-window {
        margin: 0;
        width: 100vw;
        height: 100vh;
        font-family: -apple-system, BlinkMacSystemFont, 'Helvetica Neue', sans-serif;
        -webkit-font-smoothing: antialiased;
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }

      :root {
            /* Kaptin shares Theseus's look: ink and glass surfaces, rounded blocks, capsule controls,
               one brand colour (the red record light) and springy motion. */
            --kaptin-red: #ff3b30;
            --kaptin-red-light: #ff6159;
            --ink-top: #2a2a2c;
            --ink-bottom: #111112;

            --radius-card: 22px;
            --radius-group: 14px;
            --radius-tile: 10px;
            --radius-control: 8px;

            --spring: cubic-bezier(0.34, 1.56, 0.64, 1);
            --ease-out: cubic-bezier(0.22, 1, 0.36, 1);

            --kap-blue: #007aff;
            --kap-blue-dark: #006be0;
            --kap-blue-light: #3287ff;

            --accent: #${accentColor};
            --kap: var(--accent);

            --red: var(--kaptin-red);
            --black: #000000;
            --dust: #606060;
            --storm: #808080;
            --cloud: #dddddd;
            --smoke: #f1f1f1;
            --white: #ffffff;

            /* Surfaces */
            --window-background-color: #f5f5f7;
            --group-background: #ffffff;
            --group-border: rgba(0, 0, 0, 0.07);
            --glass-background: linear-gradient(180deg, rgba(255, 255, 255, 0.94) 0%, rgba(242, 242, 245, 0.94) 100%);
            --glass-edge: inset 0 1px 0 rgba(255, 255, 255, 0.9), 0 0 0 0.5px rgba(0, 0, 0, 0.12);
            --glass-shadow: 0 14px 28px rgba(0, 0, 0, 0.22);
            --tile-hover: rgba(0, 0, 0, 0.06);
            --tile-active: rgba(0, 0, 0, 0.1);
            --segment-selected: #ffffff;

            /* Capsule ("pill") controls */
            --pill-background: rgba(0, 0, 0, 0.06);
            --pill-hover-background: rgba(0, 0, 0, 0.1);
            --pill-border: rgba(0, 0, 0, 0.08);
            --pill-prominent-background: linear-gradient(180deg, color-mix(in srgb, var(--accent) 82%, white) 0%, var(--accent) 100%);

            --window-header-background: transparent;
            --window-header-box-shadow: inset 0 -0.5px 0 rgba(0, 0, 0, 0.08);

            --title-color: #1d1d1f;
            --subtitle-color: rgba(0, 0, 0, 0.5);
            --link-color: var(--accent);

            --row-divider-color: rgba(0, 0, 0, 0.07);
            --input-background-color: var(--pill-background);
            --input-border-color: transparent;
            --input-hover-border-color: var(--pill-border);
            --input-shadow: none;

            --icon-focus-background-color: var(--tile-hover);
            --icon-color: rgba(0, 0, 0, 0.5);
            --icon-hover-color: rgba(0, 0, 0, 0.78);
            --switch-box-shadow: none;
            --switch-disabled-color: #ccc;
            --shortcut-key-background: #fff;
            --shortcut-key-border: rgba(0, 0, 0, 0.1);
            --shortcut-box-shadow: 0 0.5px 1px rgba(0, 0, 0, 0.12);
            --input-focus-border-color: color-mix(in srgb, var(--accent) 70%, transparent);
            --cropper-button-background-color: transparent;

            ${systemColors}
          }

          .dark {
            --kap: #fff;

            --window-background-color: rgba(28, 28, 30, 0.55);
            --group-background: rgba(255, 255, 255, 0.05);
            --group-border: rgba(255, 255, 255, 0.08);
            --glass-background: linear-gradient(180deg, rgba(44, 44, 46, 0.96) 0%, rgba(20, 20, 21, 0.97) 100%);
            --glass-edge: inset 0 1px 0 rgba(255, 255, 255, 0.2), 0 0 0 0.5px rgba(0, 0, 0, 0.7);
            --glass-shadow: 0 14px 28px rgba(0, 0, 0, 0.45);
            --tile-hover: rgba(255, 255, 255, 0.1);
            --tile-active: rgba(255, 255, 255, 0.16);
            --segment-selected: rgba(255, 255, 255, 0.22);

            --pill-background: rgba(255, 255, 255, 0.12);
            --pill-hover-background: rgba(255, 255, 255, 0.2);
            --pill-border: rgba(255, 255, 255, 0.18);

            --window-header-background: transparent;
            --window-header-box-shadow: inset 0 -0.5px 0 rgba(255, 255, 255, 0.08);

            --title-color: rgba(255, 255, 255, 0.92);
            --subtitle-color: rgba(255, 255, 255, 0.55);

            --cropper-button-background-color: var(--input-background-color);
            --row-divider-color: rgba(255, 255, 255, 0.08);
            --input-background-color: var(--pill-background);
            --input-border-color: transparent;
            --input-shadow: none;

            --icon-focus-background-color: var(--tile-hover);
            --icon-color: rgba(255, 255, 255, 0.6);
            --icon-hover-color: rgba(255, 255, 255, 0.9);
            --switch-box-shadow: inset 0 0.5px 0 rgba(255, 255, 255, 0.1);
            --switch-disabled-color: #555;
            --shortcut-key-border: rgba(255, 255, 255, 0.12);
            --shortcut-key-background: rgba(255, 255, 255, 0.14);
            --shortcut-box-shadow: none;
            --input-hover-border-color: var(--pill-border);
            --input-focus-border-color: rgba(255, 255, 255, 0.35);
          }

          /* Shared Theseus-style building blocks */
          /* Since Electron 45's Chromium, -webkit-app-region is inherited: anything inside a window-drag
             area drags the window instead of taking clicks unless it opts out. */
          button,
          input,
          select,
          textarea,
          a,
          video,
          [role='button'],
          [tabindex] {
            -webkit-app-region: no-drag;
          }

          .glass {
            background: var(--glass-background);
            box-shadow: var(--glass-edge), var(--glass-shadow);
          }

          .pill {
            appearance: none;
            border: 0.5px solid var(--pill-border);
            background: var(--pill-background);
            color: var(--title-color);
            border-radius: 999px;
            padding: 0 14px;
            height: 28px;
            font-size: 12.5px;
            font-weight: 600;
            font-family: inherit;
            line-height: 1;
            white-space: nowrap;
            outline: none;
            transition: transform 0.25s var(--spring), background 0.15s ease-out, filter 0.15s ease-out;
          }

          .pill:hover {
            background: var(--pill-hover-background);
            transform: scale(1.03);
          }

          .pill:active {
            transform: scale(0.92);
            filter: brightness(1.12);
          }

          .pill:focus-visible {
            box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 45%, transparent);
          }

          .pill.prominent {
            color: #fff;
            border-color: rgba(255, 255, 255, 0.18);
            background: var(--pill-prominent-background);
          }

          .pill:disabled {
            opacity: 0.45;
            transform: none;
          }

          @keyframes glass-in {
            from {
              opacity: 0;
              transform: translateY(18px) scale(0.86);
              filter: blur(10px);
            }

            to {
              opacity: 1;
              transform: none;
              filter: none;
            }
          }

          @keyframes shake-left {
            10%,
            90% {
              transform: translate3d(-1px, 0, 0);
            }

            20%,
            80% {
              transform: translate3d(0, 0, 0);
            }

            30%,
            50%,
            70% {
              transform: translate3d(-4px, 0, 0);
            }

            40%,
            60% {
              transform: translate3d(0, 0, 0);
            }
          }

          @keyframes shake-right {
            10%,
            90% {
              transform: translate3d(1px, 0, 0);
            }

            20%,
            80% {
              transform: translate3d(0, 0, 0);
            }

            30%,
            50%,
            70% {
              transform: translate3d(4px, 0, 0);
            }

            40%,
            60% {
              transform: translate3d(0, 0, 0);
            }
          }

          .shake-left {
            transform: translate3d(0, 0, 0);
            backface-visibility: hidden;
            perspective: 1000px;
            animation: shake-left 0.82s cubic-bezier(0.36, 0.07, 0.19, 0.97) both;
          }

          .shake-right {
            transform: translate3d(0, 0, 0);
            backface-visibility: hidden;
            perspective: 1000px;
            animation: shake-right 0.82s cubic-bezier(0.36, 0.07, 0.19, 0.97) both;
          }

          @keyframes shake {
            10%,
            90% {
              transform: translate3d(-1px, 0, 0);
            }

            20%,
            80% {
              transform: translate3d(2px, 0, 0);
            }

            30%,
            50%,
            70% {
              transform: translate3d(-4px, 0, 0);
            }

            40%,
            60% {
              transform: translate3d(4px, 0, 0);
            }
          }

          .shake {
            transform: translate3d(0, 0, 0);
            backface-visibility: hidden;
            perspective: 1000px;
            animation: shake 0.82s cubic-bezier(0.36, 0.07, 0.19, 0.97) both;
          }

          * { box-sizing: border-box; }
    `}</style>
  );
};

export default GlobalStyles;

const systemColorNames = [
  'control-background',
  'control',
  'control-text',
  'disabled-control-text',
  'find-highlight',
  'grid',
  'header-text',
  'highlight',
  'keyboard-focus-indicator',
  'label',
  'link',
  'placeholder-text',
  'quaternary-label',
  'scrubber-textured-background',
  'secondary-label',
  'selected-content-background',
  'selected-control',
  'selected-control-text',
  'selected-menu-item-text',
  'selected-text-background',
  'selected-text',
  'separator',
  'shadow',
  'tertiary-label',
  'text-background',
  'text',
  'under-page-background',
  'unemphasized-selected-content-background',
  'unemphasized-selected-text-background',
  'unemphasized-selected-text',
  'window-background',
  'window-frame-text'
];
