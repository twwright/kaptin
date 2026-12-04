import React, {useEffect, useState} from 'react';
import {ipcRenderer} from 'electron';
import KaptinIcon from '../components/kaptin-icon';

// The card Kaptin floats beside System Settings when it needs a permission with an app list
// (main/windows/permission-card.ts). Drag the icon into the list; the card notices the grant.
// Same design as Theseus's PermissionHelper.

type CardData = {title: string; shortTitle: string; granted: boolean; needsRelaunch: boolean};

const Permission = () => {
  const [data, setData] = useState<CardData>();
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const onData = (_: unknown, next: CardData) => {
      setData(next);
    };

    ipcRenderer.on('permission-card-data', onData);
    ipcRenderer.send('permission-card-ready');
    return () => {
      ipcRenderer.removeListener('permission-card-data', onData);
    };
  }, []);

  if (!data) {
    return null;
  }

  const startDrag = (event: React.DragEvent) => {
    // A real file drag of Kaptin.app, started by the main process.
    event.preventDefault();
    setDragging(true);
    setTimeout(() => {
      setDragging(false);
    }, 600);
    ipcRenderer.send('permission-card-drag');
  };

  const send = (action: 'reopen' | 'close') => () => {
    ipcRenderer.send('permission-card-action', action);
  };

  return (
    <div className="stage">
      <div className="card glass">
        <div className="hero">
          <div className={`glow${data.granted ? ' gone' : ''}`}/>
          {data.granted ? (
            <svg className="check" width="54" height="54" viewBox="0 0 54 54" aria-label="Allowed">
              <circle cx="27" cy="27" r="27" fill="#30D158"/>
              <path d="M15.5 27.5l7.5 7.5 15.5-16" fill="none" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          ) : (
            <div
              draggable
              className={`icon${dragging ? ' dragging' : ''}`}
              title={`Drag me into the ${data.title} list`}
              onDragStart={startDrag}
            >
              <KaptinIcon size={72}/>
            </div>
          )}
        </div>
        <div className="headline">{data.granted ? `${data.shortTitle} allowed` : 'Drag Kaptin into the list'}</div>
        <div className="detail">
          {data.granted ?
            (data.needsRelaunch ? 'Reopen Kaptin to start recording.' : 'You’re all set.') :
            `In ${data.title}, drop the icon onto the app list, then switch it on.`}
        </div>
        {!data.granted && (
          // Each new build is signed afresh, so an entry from an older Kaptin can sit there switched on
          // without counting. It has to be removed and added again.
          <div className="hint">Already listed and on? Select Kaptin, click&nbsp;−, then drag it in again.</div>
        )}
        <div className="buttons">
          {data.needsRelaunch && (
            <button type="button" className={`pill${data.granted ? ' prominent' : ''}`} title="macOS applies Screen Recording after Kaptin restarts" onClick={send('reopen')}>
              Reopen Kaptin
            </button>
          )}
          <button type="button" className="pill" onClick={send('close')}>Close</button>
        </div>
      </div>
      <style jsx global>{`
        html,
        body,
        .cover-window {
          background: transparent !important;
        }
      `}</style>
      <style jsx>{`
        .stage {
          width: 100vw;
          height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          -webkit-user-select: none;
          user-select: none;
          -webkit-app-region: drag;
        }

        .card {
          width: 290px;
          box-sizing: border-box;
          padding: 20px;
          border-radius: 26px;
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          animation: glass-in 0.4s var(--spring);
        }

        .hero {
          position: relative;
          height: 96px;
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          margin-bottom: 14px;
        }

        .glow {
          position: absolute;
          width: 86px;
          height: 86px;
          border-radius: 50%;
          background: var(--kaptin-red);
          opacity: 0.35;
          filter: blur(18px);
          animation: breathe 2.6s ease-in-out infinite;
          transition: opacity 0.3s ease-out;
        }

        .glow.gone {
          opacity: 0;
        }

        .icon {
          position: relative;
          width: 72px;
          height: 72px;
          cursor: grab;
          filter: drop-shadow(0 4px 8px rgba(0, 0, 0, 0.35));
          animation: bob 2.6s ease-in-out infinite;
          transition: transform 0.2s var(--spring);
          -webkit-app-region: no-drag;
        }

        .icon.dragging {
          transform: scale(0.92);
        }

        .check {
          position: relative;
          animation: pop 0.45s var(--spring);
        }

        .headline {
          font-size: 14px;
          font-weight: 600;
          color: var(--title-color);
        }

        .hint {
          margin-top: 8px;
          padding: 6px 10px;
          border-radius: 10px;
          font-size: 11px;
          line-height: 1.35;
          color: var(--subtitle-color);
          background: var(--pill-background);
          max-width: 240px;
        }

        .detail {
          margin-top: 4px;
          font-size: 12px;
          line-height: 1.4;
          color: var(--subtitle-color);
          max-width: 240px;
        }

        .buttons {
          display: flex;
          gap: 8px;
          margin-top: 14px;
          -webkit-app-region: no-drag;
        }

        .pill {
          height: 26px;
          padding: 0 14px;
          border-radius: 999px;
          font: 600 12.5px -apple-system, sans-serif;
          color: var(--title-color);
          background: var(--pill-background);
          border: 0.5px solid var(--pill-border);
          white-space: nowrap;
          outline: none;
          transition: background 0.15s ease-out, transform 0.2s var(--spring);
        }

        .pill:hover {
          background: var(--pill-hover-background);
        }

        .pill:active {
          transform: scale(0.95);
        }

        .pill.prominent {
          color: #fff;
          background: var(--pill-prominent-background);
          border-color: transparent;
        }

        @keyframes bob {
          0%,
          100% {
            translate: 0 4px;
          }

          50% {
            translate: 0 -5px;
          }
        }

        @keyframes breathe {
          0%,
          100% {
            scale: 0.9;
          }

          50% {
            scale: 1.15;
          }
        }

        @keyframes pop {
          from {
            scale: 0.3;
            opacity: 0;
          }
        }
      `}</style>
    </div>
  );
};

export default Permission;
