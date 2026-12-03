import classNames from 'classnames';
import React from 'react';
import PropTypes from 'prop-types';

import {connect, PreferencesContainer} from '../../containers';
import {SettingsIcon, PluginsIcon} from '../../vectors';

import {handleKeyboardActivation} from '../../utils/inputs';

// Each pane gets a tinted icon chip, as in Theseus's settings.
const CATEGORIES = [
  {
    name: 'general',
    icon: SettingsIcon,
    tint: 'linear-gradient(180deg, #8e8e93 0%, #636366 100%)'
  }, {
    name: 'plugins',
    icon: PluginsIcon,
    tint: 'linear-gradient(180deg, #ff6159 0%, #ff3b30 100%)'
  }
];

class PreferencesNavigation extends React.Component {
  static defaultProps = {
    category: 'general'
  };

  render() {
    const {selectCategory, category} = this.props;

    return (
      <nav className="prefs-nav">
        {
          CATEGORIES.map(
            ({name, icon: Icon, tint}) => (
              <div
                key={name}
                tabIndex={0}
                className={classNames('nav-item', {active: category === name})}
                onClick={() => selectCategory(name)}
                onKeyDown={handleKeyboardActivation(() => selectCategory(name))}
              >
                <span className="chip" style={{background: tint}}>
                  <Icon size="1.6rem" fill="#fff" hoverFill="#fff" activeFill="#fff"/>
                </span>
                <span className="label">{name}</span>
              </div>
            )
          )
        }
        <style jsx>{`
          .prefs-nav {
            height: 4.4rem;
            padding: 0 12px;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 6px;
          }

          .nav-item {
            display: flex;
            align-items: center;
            height: 28px;
            padding: 0 12px 0 4px;
            color: var(--subtitle-color);
            border-radius: 999px;
            font-size: 12.5px;
            font-weight: 600;
            text-transform: capitalize;
            outline: none;
            -webkit-app-region: no-drag;
            transition: background 0.15s ease-out, color 0.15s ease-out, transform 0.25s var(--spring);
          }

          .nav-item:hover {
            color: var(--title-color);
            background: var(--tile-hover);
          }

          .nav-item:active {
            transform: scale(0.94);
          }

          .nav-item.active {
            color: var(--title-color);
            background: var(--tile-active);
          }

          .nav-item:focus-visible {
            box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 45%, transparent);
          }

          .chip {
            width: 20px;
            height: 20px;
            border-radius: 6px;
            display: flex;
            align-items: center;
            justify-content: center;
            box-shadow: inset 0 0.5px 0 rgba(255, 255, 255, 0.35);
          }

          .label {
            margin-left: 7px;
          }
        `}</style>
      </nav>
    );
  }
}

PreferencesNavigation.propTypes = {
  category: PropTypes.string,
  selectCategory: PropTypes.elementType.isRequired
};

export default connect(
  [PreferencesContainer],
  ({category}) => ({category}),
  ({selectCategory}) => ({selectCategory})
)(PreferencesNavigation);
