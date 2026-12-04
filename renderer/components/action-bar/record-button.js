import React, {useState, useEffect} from 'react';
import PropTypes from 'prop-types';
import classNames from 'classnames';

import {connect, CropperContainer} from '../../containers';
import {handleKeyboardActivation} from '../../utils/inputs';
import remote from '../../utils/remote';

// The Kaptin mark on a 96-unit grid: 12-unit blocks on a 14-unit pitch, as in design/kaptin/final.
// Four corner brackets round a 3x3 core of separate blocks, the same mark as the menu bar icon.
const BRACKET_BLOCKS = [
  [0, 0], [14, 0], [0, 14],
  [70, 0], [84, 0], [84, 14],
  [0, 70], [0, 84], [14, 84],
  [84, 70], [70, 84], [84, 84]
];

// The core: all red, as separate blocks, so the button reads as "record". (The menu bar's idle
// icon has a single red block; this button is the moment before recording.)
const CORE_BLOCKS = [
  [28, 28], [42, 28], [56, 28], [28, 42], [42, 42], [56, 42], [28, 56], [42, 56], [56, 56]
];

const getMediaNode = async deviceId => new Promise((resolve, reject) => {
  navigator.getUserMedia({
    audio: {deviceId}
  }, stream => {
    const audioContext = new AudioContext();
    const analyser = audioContext.createAnalyser();
    const microphone = audioContext.createMediaStreamSource(stream);
    const javascriptNode = audioContext.createScriptProcessor(2048, 1, 1);

    analyser.smoothingTimeConstant = 0.8;
    analyser.fftSize = 1024;

    microphone.connect(analyser);
    analyser.connect(javascriptNode);
    javascriptNode.connect(audioContext.destination);

    resolve({javascriptNode, analyser});
  }, reject);
});

const RecordButton = ({
  cropperExists,
  x,
  y,
  width,
  height,
  screenWidth,
  screenHeight,
  displayId,
  willStartRecording,
  recordAudio,
  audioInputDeviceId
}) => {
  const [showFirstRipple, setShowFirstRipple] = useState(false);
  const [showSecondRipple, setShowSecondRipple] = useState(false);
  const [shouldStop, setShouldStop] = useState(false);

  useEffect(() => {
    let node;

    const connectToDevice = async () => {
      try {
        const {javascriptNode, analyser} = await getMediaNode(audioInputDeviceId);

        javascriptNode.onaudioprocess = () => {
          const array = new Uint8Array(analyser.frequencyBinCount);
          analyser.getByteFrequencyData(array);
          // eslint-disable-next-line unicorn/no-array-reduce
          const avg = array.reduce((p, c) => p + c) / array.length;
          if (avg >= 36) {
            setShowFirstRipple(true);
            setShowSecondRipple(true);
            setShouldStop(false);
          } else {
            setShouldStop(true);
          }
        };

        node = javascriptNode;
      } catch (error) {
        console.error('An error occurred when trying to get audio levels:', error);
      }
    };

    if (recordAudio && audioInputDeviceId) {
      connectToDevice();
    }

    return () => {
      if (node && typeof node.disconnect === 'function') {
        node.disconnect();
      }
    };
  }, [recordAudio, audioInputDeviceId]);

  const shouldFirstStop = () => {
    if (shouldStop) {
      setShowFirstRipple(false);
    }
  };

  const shouldSecondStop = () => {
    if (shouldStop) {
      setShowSecondRipple(false);
    }
  };

  const startRecording = event => {
    event.stopPropagation();

    if (cropperExists) {
      const {startRecording} = remote.require('./aperture');

      willStartRecording();

      startRecording({
        cropperBounds: {
          x,
          y,
          width,
          height
        },
        screenBounds: {
          width: screenWidth,
          height: screenHeight
        },
        displayId
      });
    }
  };

  return (
    <div
      className={classNames('container', {'cropper-exists': cropperExists})}
      tabIndex={cropperExists ? 0 : -1}
      title={cropperExists ? 'Record' : 'Select an area to record'}
      onKeyDown={handleKeyboardActivation(startRecording)}
    >
      <div className="outer" onMouseDown={startRecording}>
        {/* The Kaptin mark: bracket corners round a core of red blocks, dimmed until there's an area to record. */}
        <svg className="mark" viewBox="-4 -4 104 104" aria-hidden="true">
          <g className="brackets">
            {BRACKET_BLOCKS.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="12" height="12" rx="3"/>)}
          </g>
          <g className="core">
            {CORE_BLOCKS.map(([x, y]) => <rect key={`${x}-${y}`} className="dot" x={x} y={y} width="12" height="12" rx="3"/>)}
          </g>
        </svg>
        {showFirstRipple && <div className="ripple first" onAnimationIteration={shouldFirstStop}/>}
        {showSecondRipple && <div className="ripple second" onAnimationIteration={shouldSecondStop}/>}
      </div>
      <style jsx>{`
            .container {
              width: 64px;
              height: 64px;
              display: flex;
              align-items: center;
              justify-content: center;
              outline: none;
            }

            .outer {
              width: 46px;
              height: 46px;
              border-radius: 14px;
              background: linear-gradient(180deg, var(--ink-top) 0%, var(--ink-bottom) 100%);
              box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16), 0 0 0 0.5px rgba(0, 0, 0, 0.6), 0 4px 10px rgba(0, 0, 0, 0.25);
              display: flex;
              align-items: center;
              justify-content: center;
              box-sizing: border-box;
              position: relative;
              transition: transform 0.3s var(--spring), box-shadow 0.2s ease-out;
            }

            .mark {
              width: 30px;
              height: 30px;
              overflow: visible;
            }

            .brackets {
              fill: #fff;
              opacity: 0.5;
              transform-origin: 48px 48px;
              transition: transform 0.35s var(--spring), opacity 0.2s ease-out;
            }

            .core {
              opacity: 0.4;
              transition: opacity 0.2s ease-out, filter 0.2s ease-out;
            }

            .dot {
              fill: var(--kaptin-red);
              transition: fill 0.12s ease-out;
            }

            .cropper-exists .brackets,
            .cropper-exists .core {
              opacity: 1;
            }

            .cropper-exists .core {
              filter: drop-shadow(0 0 4px rgba(255, 59, 48, 0.6));
            }

            .cropper-exists .outer:hover {
              transform: scale(1.04);
            }

            .cropper-exists .outer:hover .brackets {
              transform: scale(0.86);
            }

            .cropper-exists .outer:hover .dot {
              fill: var(--kaptin-red-light);
            }

            .cropper-exists .outer:active {
              transform: scale(0.9);
            }

            .container.cropper-exists:focus-visible .outer {
              box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16), 0 0 0 3px color-mix(in srgb, var(--accent) 55%, transparent);
            }

            .ripple {
              box-sizing: border-box;
              border-radius: 14px;
              border: 1.5px solid var(--kaptin-red);
              background: transparent;
              position: absolute;
              inset: 0;
              pointer-events: none;
            }

            .first {
              animation: ripple 1.8s var(--ease-out) infinite;
            }

            .second {
              animation: ripple 1.8s var(--ease-out) 0.9s infinite;
            }

            @keyframes ripple {
              0% {
                transform: scale(1);
              }

              100% {
                transform: scale(1.35);
                opacity: 0;
              }
            }
        `}</style>
    </div>
  );
};

RecordButton.propTypes = {
  cropperExists: PropTypes.bool,
  x: PropTypes.number,
  y: PropTypes.number,
  width: PropTypes.number,
  height: PropTypes.number,
  screenWidth: PropTypes.number,
  screenHeight: PropTypes.number,
  displayId: PropTypes.number,
  willStartRecording: PropTypes.elementType,
  recordAudio: PropTypes.bool,
  audioInputDeviceId: PropTypes.string
};

export default connect(
  [CropperContainer],
  ({x, y, width, height, screenWidth, screenHeight, displayId, recordAudio, audioInputDeviceId}) => ({x, y, width, height, screenWidth, screenHeight, displayId, recordAudio, audioInputDeviceId}),
  ({willStartRecording}) => ({willStartRecording})
)(RecordButton);
