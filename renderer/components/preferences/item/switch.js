import React from 'react';
import PropTypes from 'prop-types';
import classNames from 'classnames';

import {SpinnerIcon} from '../../../vectors';
import {handleKeyboardActivation} from '../../../utils/inputs';

class Switch extends React.Component {
  render() {
    const {checked, onClick, disabled, loading, onTransitionEnd, tabIndex} = this.props;
    const className = classNames('switch', {checked, disabled, loading});

    return (
      <div
        tabIndex={disabled ? -1 : tabIndex}
        className={className}
        onClick={disabled ? undefined : onClick}
        onKeyDown={disabled ? undefined : handleKeyboardActivation(onClick)}
      >
        <div className="toggle" onTransitionEnd={onTransitionEnd}>
          {loading && <SpinnerIcon/>}
        </div>
        <style jsx>{`
          .switch {
            display: inline-block;
            width: 3.8rem;
            height: 2.2rem;
            border: 0.5px solid var(--pill-border);
            border-radius: 999px;
            position: relative;
            background-color: var(--pill-background);
            transition: background-color 0.2s ease-out, border-color 0.2s ease-out;
            box-sizing: border-box;
            outline: none;
            box-shadow: var(--switch-box-shadow);
          }

          .switch.checked {
            background-color: var(--accent);
            border-color: transparent;
          }

          .switch:not(.disabled):focus-visible {
            box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 45%, transparent);
          }

          .toggle {
            content: '';
            display: block;
            width: 1.8rem;
            height: 1.8rem;
            border-radius: 50%;
            margin-top: 0.15rem;
            margin-left: 0.15rem;
            position: absolute;
            top: 0;
            left: 0;
            background: #fff;
            box-shadow: 0 0.5px 1px rgba(0, 0, 0, 0.25), 0 2px 4px rgba(0, 0, 0, 0.15);
            transition: left 0.3s var(--spring), transform 0.2s var(--spring);
          }

          .switch:not(.disabled):active .toggle {
            transform: scaleX(1.15);
          }

          .checked .toggle {
            left: calc(100% - 2.1rem);
          }

          .disabled {
            cursor: not-allowed;
            opacity: 0.45;
          }

          .loading .toggle {
            border: none;
            background: transparent;
            background-size: 100%;
            animation: spin 3s linear infinite;
          }

          @keyframes spin {
            0% {
              transform: rotate(0deg);
            }

            50% {
              transform: rotate(720deg);
            }

            100% {
              transform: rotate(1080deg);
            }
          }
        `}</style>
      </div>
    );
  }
}

Switch.propTypes = {
  checked: PropTypes.bool,
  disabled: PropTypes.bool,
  loading: PropTypes.bool,
  onClick: PropTypes.func.isRequired,
  onTransitionEnd: PropTypes.func,
  tabIndex: PropTypes.number.isRequired
};

export default Switch;
