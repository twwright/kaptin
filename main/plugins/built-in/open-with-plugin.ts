import {ShareServiceContext} from '../service-context';
import path from 'path';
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

// Kap ran these six LaunchServices queries synchronously while importing this module, which delayed
// the menu bar icon at launch. Kaptin warms the cache asynchronously after startup instead, and only
// falls back to a synchronous lookup if the editor needs the list before the warm-up has finished.
let cache: Map<Format, App[]> | undefined;

const getApps = () => {
  if (!cache) {
    cache = toMap(FORMATS.map(format => toApps(format, getAppsThatOpenExtension.sync(getFormatExtension(format)) as App[])));
  }

  return cache;
};

export const prefetchApps = async () => {
  const entries = await Promise.all(FORMATS.map(async format =>
    toApps(format, await getAppsThatOpenExtension(getFormatExtension(format)) as App[])
  ));
  cache = toMap(entries);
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
