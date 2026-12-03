import React from 'react';
import PropTypes from 'prop-types';

const Button = ({title, onClick, tabIndex}) => (
  <button type="button" tabIndex={tabIndex} onClick={onClick}>
    {title}
    <style jsx>{`
      button {
        appearance: none;
        border: 0.5px solid var(--pill-border);
        background: var(--pill-background);
        transition: transform 0.25s var(--spring), background 0.15s ease-out;
        height: 2.6rem;
        padding: 0 1.2rem;
        border-radius: 999px;
        color: var(--title-color);
        font-size: 12.5px;
        font-weight: 600;
        font-family: inherit;
        text-align: center;
        line-height: 2.6rem;
        outline: none;
      }

      button:hover {
        background: var(--pill-hover-background);
      }

      button:active {
        transform: scale(0.92);
      }

      button:focus-visible {
        box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 45%, transparent);
      }
    `}</style>
  </button>
);

Button.propTypes = {
  title: PropTypes.string,
  onClick: PropTypes.func.isRequired,
  tabIndex: PropTypes.number.isRequired
};

export default Button;
