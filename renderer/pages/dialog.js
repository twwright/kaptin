import Actions from '../components/dialog/actions';
import Icon from '../components/dialog/icon';
import Body from '../components/dialog/body';
import React, {useState, useEffect, useRef, useCallback} from 'react';
import {ipcRenderer as ipc} from 'electron-better-ipc';

let measureResolve;

const Dialog = () => {
  const [data, setData] = useState();
  const [measureSize, setMeasureSize] = useState(false);
  const [isDisabled, setIsDisabled] = useState(false);
  const container = useRef(null);

  const performAction = useCallback(async index => {
    if (!isDisabled || data.cancelId === index) {
      setIsDisabled(true);
      return ipc.callMain(`dialog-action-${data.id}`, index);
    }
  }, [data, isDisabled, setIsDisabled]);

  useEffect(() => {
    return ipc.answerMain('data', async newData => new Promise(resolve => {
      setData(newData);
      setMeasureSize(true);
      measureResolve = resolve;
    }));
  }, []);

  useEffect(() => {
    if (data) {
      setIsDisabled(false);
    }

    if (data && data.cancelId) {
      const handler = event => {
        if (event.code === 'Escape') {
          performAction(data.cancelId);
        }
      };

      document.addEventListener('keydown', handler);

      return () => {
        document.removeEventListener('keydown', handler);
      };
    }
  }, [data, performAction, isDisabled, setIsDisabled]);

  useEffect(() => {
    if (measureSize && measureResolve) {
      const {offsetWidth, offsetHeight} = container.current;
      measureResolve({width: offsetWidth, height: offsetHeight});
      measureResolve = undefined;
      setMeasureSize(false);
    }
  }, [measureSize]);

  if (!data) {
    return null;
  }

  return (
    <div ref={container} className="dialog-container">
      <Icon/>
      <div className="dialog-content">
        <Body title={data.title} message={data.message} detail={data.detail}/>
        <Actions buttons={data.buttons} performAction={performAction} defaultId={data.defaultId}/>
      </div>
      <style jsx global>{`
        html {
          font-size: 62.5%;
        }

        html,
        body {
          margin: 0;
          width: 100vw;
          height: 100vh;
          font-family: system-ui, 'Helvetica Neue', sans-serif;
          background: transparent;
        }

        .dialog-container {
          display: flex;
          width: ${measureSize ? 'max-content' : '100%'};
          height: ${measureSize ? 'max-content' : '100%'};
        }

        .dialog-content {
          display: flex;
          flex-direction: column;
          width: min-content;
          flex: 1;
        }

        button {
          appearance: none;
          border: 0.5px solid var(--pill-border);
          background: var(--pill-background);
          font-weight: 600;
          font-family: inherit;
          outline: none;
          transition: transform 0.25s var(--spring), background 0.15s ease-out;
        }

        button:hover {
          background: var(--pill-hover-background);
        }

        button:active {
          transform: scale(0.92);
        }

        /* The default button is the prominent one, as in Theseus. */
        button:focus {
          color: #fff;
          border-color: rgba(255, 255, 255, 0.18);
          background: var(--pill-prominent-background);
        }
      `}</style>
    </div>
  );
};

export default Dialog;
