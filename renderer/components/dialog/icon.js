import React from 'react';
import KaptinIcon from '../kaptin-icon';

const Icon = () => {
  return (
    <div>
      <KaptinIcon size={68}/>
      <style jsx>{`
        div {
          padding: 24px;
          pointer-events: none;
        }

        div :global(svg) {
          display: block;
          margin: -5px;
        }
      `}</style>
    </div>
  );
};

export default Icon;
