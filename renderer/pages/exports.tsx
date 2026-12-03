import React from 'react';

import WindowHeader from '../components/window-header';
import Exports from '../components/exports';

const ExportsPage = () => (
  <div className="cover-window">
    <WindowHeader title="Exports"/>
    <Exports/>
    <style jsx global>{`
        :root {
          --thumbnail-overlay-color: rgba(0, 0, 0, 0.4);
          --row-hover-color: #f9f9f9;
          --background-color: transparent;
        }

        .dark {
          --thumbnail-overlay-color: rgba(0, 0, 0, 0.2);
          --row-hover-color: rgba(255, 255, 255, 0.1);
          --background-color: transparent;
        }
    `}</style>
  </div>
);

export default ExportsPage;
