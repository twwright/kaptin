import React from 'react';
import PropTypes from 'prop-types';
import classNames from 'classnames';
import Linkify from 'react-linkify';
import {HelpIcon} from '../../../vectors';
import remote from '../../../utils/remote';

export const Link = ({href, children}) => (
  <span onClick={async () => remote.shell.openExternal(href)}>
    {children}
    <style jsx>{`
      span {
        color: var(--kap);
        text-decoration: none;
        cursor: pointer;
      }

      span:hover {
        text-decoration: underline;
      }
    `}</style>
  </span>
);

Link.propTypes = {
  href: PropTypes.string,
  children: PropTypes.oneOfType([
    PropTypes.arrayOf(PropTypes.node),
    PropTypes.node
  ])
};

class Item extends React.Component {
  static defaultProps = {
    subtitle: [],
    errors: []
  };

  render() {
    const {
      title,
      subtitle,
      experimental,
      tooltip,
      children,
      id,
      vertical,
      errors,
      onSubtitleClick,
      warning,
      onClick,
      last,
      parentItem,
      small,
      help
    } = this.props;

    const subtitleArray = Array.isArray(subtitle) ? subtitle : [subtitle];

    const className = classNames('title', {experimental});
    // Rows are drawn as Theseus-style grouped cards: a titled row starts a group (see the global styles below).
    const containerClassName = classNames('container', 'pref-row', {parent: parentItem, 'pref-group-start': Boolean(title)});
    const subtitleClassName = classNames('subtitle', {link: Boolean(onSubtitleClick)});

    return (
      <div className={containerClassName} onClick={onClick}>
        <div className="item" id={id}>
          {warning}
          <div className="content">
            <div className={className}>
              {title}
              {
                help && (
                  <div title={help}>
                    <HelpIcon hoverFill="var(--icon-color)" size="16px"/>
                  </div>
                )
              }
            </div>
            <div className={subtitleClassName} title={tooltip} onClick={onSubtitleClick}>
              { subtitleArray.map(s => <div key={s}><Linkify component={Link}>{s}</Linkify></div>) }
            </div>
          </div>
          <div className="input">
            {children}
          </div>
        </div>
        {errors && errors.length > 0 && (
          <div className="errors">{errors.map(error => <div key={error}>{error}</div>)}</div>
        )}
        <style jsx>{`
          .container {
            display: flex;
            padding: ${small || onClick ? '10px' : '12px'} 14px;
            margin-bottom: ${last ? '16px' : '0'};
            flex-direction: column;
            ${onClick ? 'cursor: pointer;' : ''}
          }

          .item {
            display: flex;
            flex-direction: ${vertical ? 'column' : 'row'};
          }

          .title {
            font-size: 13px;
            line-height: 1.6rem;
            font-weight: 600;
            color: var(--title-color);
            display: flex;
          }

          .title div {
            margin-left: 8px;
          }

          .content {
            flex: 1;
            display: flex;
            flex-direction: column;
            justify-content: center;
          }

          .subtitle {
            color: var(--${onClick ? 'link-color' : (title ? 'subtitle-color' : 'title-color')});
            font-weight: ${onClick ? '500' : 'normal'};
            font-size: ${title ? '11.5px' : '13px'};
            line-height: 1.6rem;
            margin-top: ${title ? '2px' : '0'};
            width: 100%;
            padding-right: 16px;
            box-sizing: border-box;
          }

          .input {
            display: flex;
            align-items: center;
            margin-left: ${vertical ? '0px' : '8px'};
          }

          .experimental {
            display: flex;
            align-items: center;
          }

          .errors {
            padding-top: 8px;
            color: #ff6059;
            font-size: 1.2rem;
            line-height: 1.2rem;
          }

          .link {
            color: var(--kap);
            cursor: pointer;
          }

          .experimental:after {
            border: 0.5px solid var(--pill-border);
            background: var(--pill-background);
            color: var(--subtitle-color);
            content: 'experimental';
            display: inline-block;
            font-size: 0.8rem;
            font-weight: 500;
            margin: 0 1rem;
            border-radius: 999px;
            padding: 3px 7px;
            text-transform: uppercase;
            width: max-content;
            line-height: 1;
          }
        `}</style>
        <style jsx global>{`
          .pref-row {
            position: relative;
            margin-left: 16px;
            margin-right: 16px;
            background: var(--group-background);
            border-left: 0.5px solid var(--group-border);
            border-right: 0.5px solid var(--group-border);
          }

          .pref-row.pref-group-start,
          .pref-row:first-child {
            margin-top: 14px;
            border-top: 0.5px solid var(--group-border);
            border-top-left-radius: var(--radius-group);
            border-top-right-radius: var(--radius-group);
          }

          .pref-row:not(.pref-group-start):not(:first-child)::before {
            content: '';
            position: absolute;
            top: 0;
            left: 14px;
            right: 0;
            height: 0.5px;
            background: var(--row-divider-color);
          }

          .pref-row:has(+ .pref-group-start),
          .pref-row:not(:has(+ .pref-row)) {
            border-bottom: 0.5px solid var(--group-border);
            border-bottom-left-radius: var(--radius-group);
            border-bottom-right-radius: var(--radius-group);
          }
        `}</style>
      </div>
    );
  }
}

Item.propTypes = {
  help: PropTypes.string,
  id: PropTypes.string,
  title: PropTypes.oneOfType([
    PropTypes.string,
    PropTypes.arrayOf(PropTypes.node),
    PropTypes.node
  ]),
  experimental: PropTypes.bool,
  tooltip: PropTypes.string,
  subtitle: PropTypes.oneOfType([
    PropTypes.string,
    PropTypes.arrayOf(PropTypes.string)
  ]),
  children: PropTypes.oneOfType([
    PropTypes.arrayOf(PropTypes.node),
    PropTypes.node
  ]),
  vertical: PropTypes.bool,
  errors: PropTypes.arrayOf(PropTypes.string),
  onSubtitleClick: PropTypes.elementType,
  warning: PropTypes.oneOfType([
    PropTypes.arrayOf(PropTypes.node),
    PropTypes.node
  ]),
  onClick: PropTypes.elementType,
  last: PropTypes.bool,
  parentItem: PropTypes.bool,
  small: PropTypes.bool
};

export default Item;
