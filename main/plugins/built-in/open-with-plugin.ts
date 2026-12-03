import {ShareServiceContext} from '../service-context';
import path from 'path';
import {EventEmitter} from 'events';
import {getFormatExtension} from '../../common/constants';
import {Format} from '../../common/types';

const {getAppsThatOpenExtension, openFileWithApp} = require('mac-open-with');

const action = async (context: ShareServiceContext & {appUrl: string}) => {
  const filePath = await context.filePath();
  openFileWithApp(filePath, context.appUrl);
};

export interface App {
  url: string;
  isDefault: boolean;
  icon: string;
  name: string;
}

const FORMATS = [Format.mp4, Format.gif, Format.apng, Format.webm, Format.av1, Format.hevc];

const toApps = (format: Format, found: App[]) => ({
  format,
  apps: found
    .map(app => ({...app, name: decodeURI(path.parse(app.url).name)}))
    .filter(app => !['Kap', 'Kap Beta', 'Kaptin'].includes(app.name))
    .sort((a, b) => {
      if (a.isDefault !== b.isDefault) {
        return Number(b.isDefault) - Number(a.isDefault);
      }

      return Number(b.name === 'Gifski') - Number(a.name === 'Gifski');
    })
});

const toMap = (entries: Array<{format: Format; apps: App[]}>) =>
  new Map(entries.filter(({apps}) => apps.length > 0).map(({format, apps}) => [format, apps]));

// Kap ran these six LaunchServices queries synchronously at start-up (editor options read them while
// the app was still launching). Kaptin looks the apps up asynchronously; until the answer arrives the
// list is empty, and listeners (editor options) are told to rebuild once it is ready.
let cache: Map<Format, App[]> | undefined;
let pending: Promise<void> | undefined;
export const appsEvents = new EventEmitter();

export const prefetchApps = async () => {
  pending = pending ?? (async () => {
    const entries = await Promise.all(FORMATS.map(async format =>
      toApps(format, await getAppsThatOpenExtension(getFormatExtension(format)) as App[])
    ));
    cache = toMap(entries);
    appsEvents.emit('updated');
  })().finally(() => {
    pending = undefined;
  });

  return pending;
};

const getApps = () => {
  if (!cache) {
    prefetchApps().catch(error => {
      console.log('Could not list apps for Open With', error);
    });
    return new Map<Format, App[]>();
  }

  return cache;
};

export const apps = {
  get: (format: Format) => getApps().get(format)
};

export const shareServices = [{
  title: 'Open With',
  get formats() {
    return [...getApps().keys()];
  },
  action
}];
