import React, {FunctionComponent} from 'react';
import classNames from 'classnames';

import {handleKeyboardActivation} from '../utils/inputs';

const defaultProps: SvgProps = {
  fill: 'var(--icon-color)',
  activeFill: 'var(--kap)',
  hoverFill: 'var(--icon-hover-color)',
  size: '24px',
  active: false,
  viewBox: '0 0 24 24',
  tabIndex: -1
};

const stopPropagation = event => {
  event.stopPropagation();
};

const Svg: FunctionComponent<React.PropsWithChildren<SvgProps>> = props => {
  const {
    fill,
    size,
    activeFill,
    hoverFill,
    active,
    onClick,
    children,
    viewBox,
    shadow,
    tabIndex,
    isMenu
  } = {
    ...defaultProps,
    ...props
  };

  const className = classNames({active, shadow, focusable: tabIndex >= 0});

  return (
    <div tabIndex={tabIndex} className={classNames({focusable: tabIndex >= 0})} onKeyDown={tabIndex >= 0 ? handleKeyboardActivation(onClick, {isMenu}) : undefined}>
      <svg
        viewBox={viewBox}
        className={className}
        onClick={onClick}
        onMouseDown={stopPropagation}
      >
        {children}
      </svg>
      <style jsx>{`
            svg {
              fill: ${fill};
              width: ${size};
              height: ${size};
              transition: fill 0.12s ease-out, transform 0.25s var(--spring);
            }

            svg:hover,
            div:focus svg {
              fill: ${hoverFill};
            }

            div {
              position: relative;
              width: ${size};
              height: ${size};
              outline: none;
            }

            /* Interactive icons sit on a rounded tile that lights up on hover, as in Theseus. */
            div.focusable::before {
              content: '';
              position: absolute;
              left: 0;
              right: 0;
              width: 100%;
              height: 100%;
              transform: scale(1.5);
              background: transparent;
              z-index: -1;
              border-radius: 6px;
              transition: background 0.15s ease-out;
            }

            div.focusable:hover::before,
            div.focusable:focus-visible::before {
              background: var(--icon-focus-background-color);
            }

            div.focusable svg:active {
              transform: scale(0.88);
            }

            .shadow {
              filter: drop-shadow(0 1px 2px rgba(0,0,0,.1));
            }

            .active,
            .active:hover,
            div.focusable:focus svg {
              fill: ${activeFill};
            }
        `}</style>
    </div>
  );
};

export interface SvgProps {
  fill?: string;
  size?: string;
  activeFill?: string;
  hoverFill?: string;
  active?: boolean;
  viewBox?: string;
  onClick?: () => void;
  shadow?: boolean;
  tabIndex?: number;
  isMenu?: boolean;
}

export default Svg;
