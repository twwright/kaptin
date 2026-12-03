import React from 'react';

const Icon = () => {
  return (
    <div>
      <img src="/static/kaptin-icon.svg" alt=""/>
      <style jsx>{`
        img {
          width: 68px;
          height: 68px;
          margin: -5px;
        }

        div {
          padding: 24px;
          pointer-events: none;
        }
      `}</style>
    </div>
  );
};

export default Icon;
