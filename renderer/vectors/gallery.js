import React from 'react';
import Svg from './svg';

// Previous recordings: a 2x2 grid of rounded blocks, in the brand's block style.
const GalleryIcon = props => (
  <Svg {...props}>
    <rect x="3" y="3" width="8" height="8" rx="2"/>
    <rect x="13" y="3" width="8" height="8" rx="2"/>
    <rect x="3" y="13" width="8" height="8" rx="2"/>
    <rect x="13" y="13" width="8" height="8" rx="2"/>
  </Svg>
);

export default GalleryIcon;
