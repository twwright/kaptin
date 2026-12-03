import React from 'react';
import PropTypes from 'prop-types';

import {connect, PreferencesContainer} from '../../../../containers';
import {handleKeyboardActivation} from '../../../../utils/inputs';
import Category from '../category';
import Tab, {EmptyTab} from './tab';

class Plugins extends React.Component {
  static defaultProps = {
    pluginsInstalled: [],
    pluginsFromNpm: [],
    category: 'general'
  };

  render() {
    const {
      pluginsInstalled,
      pluginsFromNpm,
      pluginBeingInstalled,
      pluginBeingUninstalled,
      togglePlugin,
      onTransitionEnd,
      tab,
      selectTab,
      npmError,
      fetchFromNpm,
      openPluginsConfig,
      category
    } = this.props;

    const tabIndex = category === 'plugins' ? 0 : -1;
    const allPlugins = [
      ...pluginsInstalled,
      ...pluginsFromNpm
    ].sort((a, b) => {
      if (a.isCompatible !== b.isCompatible) {
        return b.isCompatible - a.isCompatible;
      }

      return a.prettyName.localeCompare(b.prettyName);
    });

    return (
      <Category>
        <div className="container">
          <nav className="plugins-nav">
            <div
              tabIndex={tabIndex}
              className={tab === 'discover' ? 'selected' : ''}
              onClick={() => selectTab('discover')}
              onKeyDown={handleKeyboardActivation(() => selectTab('discover'))}
            >
              Discover
            </div>
            <div
              tabIndex={tabIndex}
              className={tab === 'installed' ? 'selected' : ''}
              onClick={() => selectTab('installed')}
              onKeyDown={handleKeyboardActivation(() => selectTab('installed'))}
            >
              Installed
            </div>
          </nav>
          <div className="tab-container">
            <div className="switcher"/>
            <div className="tab" id="discover">
              {
                npmError ? (
                  <EmptyTab
                    showIcon
                    title="Oops!"
                    subtitle="Something went wrong…"
                    link="Refresh"
                    onClick={fetchFromNpm}/>
                ) : (
                  <Tab
                    tabIndex={tabIndex === 0 && tab === 'discover' ? 0 : -1}
                    current={pluginBeingInstalled || pluginBeingUninstalled}
                    plugins={allPlugins}
                    openConfig={openPluginsConfig}
                    disabled={Boolean(pluginBeingInstalled || pluginBeingUninstalled)}
                    onTransitionEnd={onTransitionEnd}
                    onClick={togglePlugin}/>
                )
              }
            </div>
            <div className="tab" id="installed">
              {
                pluginsInstalled.length === 0 ? (
                  <EmptyTab
                    showIcon
                    title="No plugins yet"
                    subtitle="Customize Kaptin to your liking with plugins."
                    link="Browse"
                    onClick={() => selectTab('discover')}/>
                ) : (
                  <Tab
                    tabIndex={tabIndex === 0 && tab === 'installed' ? 0 : -1}
                    disabled={Boolean(pluginBeingInstalled)}
                    current={pluginBeingUninstalled}
                    plugins={pluginsInstalled}
                    openConfig={openPluginsConfig}
                    onClick={togglePlugin}
                    onTransitionEnd={onTransitionEnd}/>
                )
              }
            </div>
          </div>
        </div>
        <style jsx>{`
          .container {
            height: 100%;
            width: 100%;
            display: flex;
            flex-direction: column;
          }

          /* A segmented capsule, as in Theseus's settings. */
          .plugins-nav {
            align-self: center;
            margin: 12px 0 2px;
            height: 28px;
            padding: 2px;
            box-sizing: border-box;
            border-radius: 999px;
            background: var(--pill-background);
            display: flex;
            align-items: center;
            z-index: 10;
          }

          .plugins-nav div {
            height: 100%;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 0 16px;
            border-radius: 999px;
            font-size: 12.5px;
            font-weight: 600;
            color: var(--subtitle-color);
            outline: none;
            transition: background 0.2s ease-out, color 0.2s ease-out, box-shadow 0.2s ease-out;
          }

          .plugins-nav div:hover {
            color: var(--title-color);
          }

          .plugins-nav div:focus-visible {
            box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 45%, transparent);
          }

          .plugins-nav .selected {
            color: var(--title-color);
            background: var(--segment-selected);
            box-shadow: 0 0.5px 2px rgba(0, 0, 0, 0.2);
          }

          .tab-container {
            flex: 1;
            display: flex;
            overflow-x: hidden;
          }

          .tab {
            overflow-y: auto;
            width: 100%;
            height: 100%;
            flex-shrink: 0;
          }

          .switcher {
            margin-left: ${tab === 'discover' ? 0 : -100}%;
            transition: margin 0.42s var(--ease-out);
          }
        `}</style>
      </Category>
    );
  }
}

Plugins.propTypes = {
  pluginsInstalled: PropTypes.array,
  pluginsFromNpm: PropTypes.array,
  pluginBeingInstalled: PropTypes.string,
  pluginBeingUninstalled: PropTypes.string,
  togglePlugin: PropTypes.elementType.isRequired,
  onTransitionEnd: PropTypes.elementType,
  tab: PropTypes.string,
  selectTab: PropTypes.elementType.isRequired,
  npmError: PropTypes.bool,
  fetchFromNpm: PropTypes.func.isRequired,
  openPluginsConfig: PropTypes.func.isRequired,
  category: PropTypes.string
};

export default connect(
  [PreferencesContainer],
  ({
    pluginsInstalled,
    pluginsFromNpm,
    pluginBeingInstalled,
    pluginBeingUninstalled,
    onTransitionEnd,
    tab,
    npmError,
    category
  }) => ({
    pluginsInstalled,
    pluginsFromNpm,
    pluginBeingInstalled,
    pluginBeingUninstalled,
    onTransitionEnd,
    tab,
    npmError,
    category
  }), ({
    togglePlugin,
    selectTab,
    fetchFromNpm,
    openPluginsConfig
  }) => ({
    togglePlugin,
    selectTab,
    fetchFromNpm,
    openPluginsConfig
  })
)(Plugins);
