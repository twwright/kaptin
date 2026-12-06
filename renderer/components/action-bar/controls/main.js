import PropTypes from 'prop-types';
import React from 'react';
import css from 'styled-jsx/css';

import IconMenu from '../../icon-menu';
import {
  MoreIcon,
  CropIcon,
  ApplicationsIcon,
  FullscreenIcon,
  ExitFullscreenIcon,
  CancelIcon,
  GalleryIcon
} from '../../../vectors';
import {connect, ActionBarContainer, CropperContainer} from '../../../containers';
import remote from '../../../utils/remote';

// The bar's controls (close, crop, window | record | full screen, recordings, more) sit at even gaps:
// each half spaces its three icons evenly, and action-bar/index.js sizes the halves to match.
// (Kap used fixed margins of 32, 64, 56 and 64 px, which left them uneven.)
const mainStyle = css`
  .main {
    height: 64px;
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: space-evenly;
  }
`;

const MainControls = {};

class Left extends React.Component {
  // Kap listed every window (and spawned a helper per app icon) whenever the cropper mounted, even if
  // the menu was never opened. Kaptin builds the list when the menu opens, so it is also never stale.
  openWindowsMenu = async position => {
    const {buildWindowsMenu} = remote.require('./utils/windows');
    const menu = await buildWindowsMenu(this.props.selectedApp);
    menu.popup(position);
  };

  render() {
    const {toggleAdvanced, selectedApp, advanced} = this.props;

    return (
      <div className="main">
        <div className="icon-slot" title="Close (Esc)">
          <CancelIcon tabIndex={advanced ? -1 : 0} onClick={() => remote.getCurrentWindow().close()}/>
        </div>
        <div className="crop">
          <CropIcon tabIndex={advanced ? -1 : 0} onClick={toggleAdvanced}/>
        </div>
        <IconMenu isMenu icon={ApplicationsIcon} tabIndex={advanced ? -1 : 0} active={Boolean(selectedApp)} onOpen={this.openWindowsMenu}/>
        <style jsx>{mainStyle}</style>
        <style jsx>{`
          .icon-slot,
          .crop {
            width: 24px;
            height: 24px;
            display: flex;
            align-items: center;
            justify-content: center;
          }
        `}</style>
      </div>
    );
  }
}

Left.propTypes = {
  toggleAdvanced: PropTypes.elementType.isRequired,
  selectedApp: PropTypes.string,
  advanced: PropTypes.bool
};

MainControls.Left = connect(
  [CropperContainer, ActionBarContainer],
  ({selectedApp}, {advanced}) => ({selectedApp, advanced}),
  (_, {toggleAdvanced}) => ({toggleAdvanced})
)(Left);

class Right extends React.Component {
  // The folder Save to Disk uses (Preferences › Save to). Opening it closes the capture screen.
  openRecordings = async () => {
    const {settings} = remote.require('./common/settings');
    const directory = settings.get('kapturesDir');
    await remote.require('make-dir')(directory);
    await remote.shell.openPath(directory);
    remote.getCurrentWindow().close();
  };

  onCogMenuClick = async () => {
    const cogMenu = await remote.require('./menus/cog').getCogMenu();
    cogMenu.popup();
  };

  render() {
    const {enterFullscreen, exitFullscreen, isFullscreen, advanced} = this.props;

    return (
      <div className="main">
        <div className="fullscreen">
          {
            isFullscreen ?
              <ExitFullscreenIcon active tabIndex={advanced ? -1 : 0} onClick={exitFullscreen}/> :
              <FullscreenIcon tabIndex={advanced ? -1 : 0} onClick={enterFullscreen}/>
          }
        </div>
        <div className="icon-slot" title="Show recordings in Finder">
          <GalleryIcon tabIndex={advanced ? -1 : 0} onClick={this.openRecordings}/>
        </div>
        <IconMenu isMenu icon={MoreIcon} tabIndex={advanced ? -1 : 0} onOpen={this.onCogMenuClick}/>
        <style jsx>{mainStyle}</style>
        <style jsx>{`
          .fullscreen,
          .icon-slot {
            width: 24px;
            height: 24px;
            display: flex;
            align-items: center;
            justify-content: center;
          }
        `}</style>
      </div>
    );
  }
}

Right.propTypes = {
  enterFullscreen: PropTypes.elementType.isRequired,
  exitFullscreen: PropTypes.elementType.isRequired,
  isFullscreen: PropTypes.bool,
  advanced: PropTypes.bool
};

MainControls.Right = connect(
  [CropperContainer, ActionBarContainer],
  ({isFullscreen}, {advanced}) => ({isFullscreen, advanced}),
  ({enterFullscreen, exitFullscreen}) => ({enterFullscreen, exitFullscreen})
)(Right);

export default MainControls;
