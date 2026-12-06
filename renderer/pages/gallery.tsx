import React, {useCallback, useEffect, useRef, useState} from 'react';
import {ipcRenderer} from 'electron';
import WindowHeader from '../components/window-header';
import KaptinIcon from '../components/kaptin-icon';
import {useShowWindow} from '../hooks/use-show-window';

// The Recordings window (main/windows/gallery.ts): saved recordings as a grid, newest first. Hover a
// card to play a muted preview; click it to open it in the editor (GIFs open in their default app).

type GalleryItem = {
  path: string;
  name: string;
  extension: string;
  size: number;
  modified: number;
  editable: boolean;
};

type Listing = {directory: string; items: GalleryItem[]};

const formatSize = (bytes: number) => {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }

  const mb = bytes / (1024 * 1024);
  return mb < 1024 ? `${mb.toFixed(mb < 10 ? 1 : 0)} MB` : `${(mb / 1024).toFixed(1)} GB`;
};

const formatDate = (ms: number) => {
  const date = new Date(ms);
  const time = date.toLocaleTimeString(undefined, {hour: 'numeric', minute: '2-digit'});
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const day = 24 * 60 * 60 * 1000;
  if (ms >= startOfToday.getTime()) {
    return `Today ${time}`;
  }

  if (ms >= startOfToday.getTime() - day) {
    return `Yesterday ${time}`;
  }

  return date.toLocaleDateString(undefined, {day: 'numeric', month: 'short', year: date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric'});
};

const prettyDirectory = (directory: string) => directory.replace(/^\/Users\/[^/]+/, '~');

const fileUrl = (file: string) => `file://${file}`;

const act = async (action: 'open' | 'reveal' | 'copy' | 'folder', file?: string) => ipcRenderer.invoke('gallery:action', action, file);

const FolderGlyph = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M3 6.5A2.5 2.5 0 0 1 5.5 4h4l2 2.5h7A2.5 2.5 0 0 1 21 9v8.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z" fill="currentColor"/>
  </svg>
);

const CopyGlyph = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="8" y="8" width="12" height="12" rx="2.5" fill="none" stroke="currentColor" strokeWidth="2.2"/>
    <path d="M16 5.5V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"/>
  </svg>
);

const Card = ({item}: {item: GalleryItem}) => {
  const [thumbnail, setThumbnail] = useState<string>();
  const [hovered, setHovered] = useState(false);
  const [copied, setCopied] = useState(false);
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    let live = true;
    ipcRenderer.invoke('gallery:thumbnail', item.path, item.modified).then((url: string) => {
      if (live) {
        setThumbnail(url);
      }
    });
    return () => {
      live = false;
    };
  }, [item.path, item.modified]);

  useEffect(() => {
    if (hovered) {
      video.current?.play().catch(() => {});
    } else if (video.current) {
      video.current.pause();
      video.current.currentTime = 0;
    }
  }, [hovered]);

  const isGif = item.extension === 'gif' || item.extension === 'apng';

  const copy = async (event: React.MouseEvent) => {
    event.stopPropagation();
    await act('copy', item.path);
    setCopied(true);
    setTimeout(() => {
      setCopied(false);
    }, 1400);
  };

  const reveal = async (event: React.MouseEvent) => {
    event.stopPropagation();
    await act('reveal', item.path);
  };

  return (
    <div
      className="card"
      role="button"
      tabIndex={0}
      title={item.editable ? `Open ${item.name} in the editor` : `Open ${item.name}`}
      onClick={async () => act('open', item.path)}
      onKeyDown={async event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          await act('open', item.path);
        }
      }}
      onMouseEnter={() => {
        setHovered(true);
      }}
      onMouseLeave={() => {
        setHovered(false);
      }}
    >
      <div className="thumb">
        {thumbnail ? <img src={thumbnail} alt=""/> : <div className="placeholder"/>}
        {hovered && (isGif ?
          <img className="live" src={fileUrl(item.path)} alt=""/> :
          <video ref={video} muted loop playsInline className="live" src={fileUrl(item.path)}/>)}
        <span className="badge">{item.extension.toUpperCase()}</span>
        <div className="tools">
          <button type="button" className="tool" title="Show in Finder" onClick={reveal}><FolderGlyph/></button>
          <button type="button" className="tool" title="Copy" onClick={copy}><CopyGlyph/></button>
        </div>
        {copied && <div className="toast">Copied</div>}
      </div>
      <div className="name">{item.name}</div>
      <div className="meta">{formatDate(item.modified)} · {formatSize(item.size)}</div>
      <style jsx>{`
        .card {
          display: flex;
          flex-direction: column;
          padding: 8px;
          border-radius: var(--radius-group);
          cursor: pointer;
          outline: none;
          transition: background 0.15s ease-out, transform 0.3s var(--spring);
        }

        .card:hover,
        .card:focus-visible {
          background: var(--tile-hover);
        }

        .card:active {
          transform: scale(0.97);
        }

        .thumb {
          position: relative;
          aspect-ratio: 16 / 10;
          border-radius: var(--radius-tile);
          overflow: hidden;
          background: #111112;
          box-shadow: 0 0 0 0.5px var(--group-border), 0 4px 10px rgba(0, 0, 0, 0.18);
        }

        img,
        video,
        .placeholder {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .placeholder {
          background: linear-gradient(180deg, var(--ink-top), var(--ink-bottom));
        }

        .badge {
          position: absolute;
          left: 8px;
          bottom: 8px;
          padding: 2px 7px;
          border-radius: 999px;
          font-size: 10px;
          font-weight: 600;
          letter-spacing: 0.02em;
          color: #fff;
          background: rgba(0, 0, 0, 0.55);
          backdrop-filter: blur(8px);
        }

        .tools {
          position: absolute;
          top: 8px;
          right: 8px;
          display: flex;
          gap: 6px;
          opacity: 0;
          transform: translateY(-4px);
          transition: opacity 0.15s ease-out, transform 0.3s var(--spring);
        }

        .card:hover .tools,
        .card:focus-within .tools {
          opacity: 1;
          transform: none;
        }

        .tool {
          width: 26px;
          height: 26px;
          border-radius: 999px;
          border: 0.5px solid rgba(255, 255, 255, 0.25);
          background: rgba(0, 0, 0, 0.55);
          backdrop-filter: blur(8px);
          color: #fff;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 0;
          cursor: pointer;
          outline: none;
          transition: background 0.15s ease-out, transform 0.2s var(--spring);
        }

        .tool:hover {
          background: rgba(0, 0, 0, 0.75);
        }

        .tool:active {
          transform: scale(0.9);
        }

        .toast {
          position: absolute;
          left: 50%;
          top: 50%;
          transform: translate(-50%, -50%);
          padding: 6px 12px;
          border-radius: 999px;
          font-size: 12px;
          font-weight: 600;
          color: #fff;
          background: rgba(0, 0, 0, 0.7);
          backdrop-filter: blur(10px);
          animation: glass-in 0.3s var(--spring);
        }

        .name {
          margin-top: 8px;
          font-size: 13px;
          font-weight: 600;
          color: var(--title-color);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .meta {
          margin-top: 2px;
          font-size: 11.5px;
          color: var(--subtitle-color);
          white-space: nowrap;
        }
      `}</style>
    </div>
  );
};

const GalleryPage = () => {
  const [listing, setListing] = useState<Listing>();

  const load = useCallback(async () => {
    setListing(await ipcRenderer.invoke('gallery:list'));
  }, []);

  useEffect(() => {
    load();
    const onChanged = () => {
      load();
    };

    ipcRenderer.on('gallery-changed', onChanged);
    window.addEventListener('focus', onChanged);
    return () => {
      ipcRenderer.removeListener('gallery-changed', onChanged);
      window.removeEventListener('focus', onChanged);
    };
  }, [load]);

  // KapWindow shows the window once the page says it has mounted.
  useShowWindow(Boolean(listing));

  const count = listing?.items.length ?? 0;

  return (
    <div className="cover-window">
      <WindowHeader title="Recordings">
        {listing && (
          <div className="header-actions">
            <span className="count">{count === 1 ? '1 recording' : `${count} recordings`}</span>
            <button type="button" className="pill" title={prettyDirectory(listing.directory)} onClick={async () => act('folder')}>Open Folder</button>
          </div>
        )}
      </WindowHeader>
      <div className="body">
        {listing && count === 0 && (
          <div className="empty">
            <KaptinIcon size={72}/>
            <div className="empty-title">No recordings yet</div>
            <div className="empty-detail">Recordings you save land in {prettyDirectory(listing.directory)}.</div>
            <button type="button" className="pill" onClick={async () => act('folder')}>Open Folder</button>
          </div>
        )}
        {listing && count > 0 && (
          <div className="grid">
            {listing.items.map(item => <Card key={item.path} item={item}/>)}
          </div>
        )}
      </div>
      <style jsx global>{`
        :root,
        .dark {
          --background-color: transparent;
        }
      `}</style>
      <style jsx>{`
        .cover-window {
          display: flex;
          flex-direction: column;
          height: 100vh;
        }

        .header-actions {
          position: absolute;
          right: 14px;
          top: 0;
          height: 3.6rem;
          display: flex;
          align-items: center;
          gap: 10px;
          -webkit-app-region: no-drag;
        }

        .count {
          font-size: 11.5px;
          color: var(--subtitle-color);
        }

        .pill {
          height: 24px;
          padding: 0 12px;
          border-radius: 999px;
          font: 600 12px -apple-system, sans-serif;
          color: var(--title-color);
          background: var(--pill-background);
          border: 0.5px solid var(--pill-border);
          cursor: pointer;
          outline: none;
          white-space: nowrap;
          transition: background 0.15s ease-out, transform 0.2s var(--spring);
        }

        .pill:hover {
          background: var(--pill-hover-background);
        }

        .pill:active {
          transform: scale(0.95);
        }

        .body {
          flex: 1;
          overflow-y: auto;
          padding: 12px 14px 18px;
        }

        .grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
          gap: 6px;
        }

        .empty {
          height: 100%;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
          gap: 6px;
          padding-bottom: 30px;
        }

        .empty-title {
          margin-top: 10px;
          font-size: 15px;
          font-weight: 600;
          color: var(--title-color);
        }

        .empty-detail {
          font-size: 12px;
          color: var(--subtitle-color);
          margin-bottom: 10px;
        }
      `}</style>
    </div>
  );
};

export default GalleryPage;
