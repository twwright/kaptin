import {hasMicrophoneAccess} from '../common/system-permissions';
import * as audioDevices from 'macos-audio-devices';
import {settings} from '../common/settings';
import {defaultInputDeviceId} from '../common/constants';
import Sentry from './sentry';
import {loadAperture} from './aperture-module';

const {showError} = require('./errors');

// Kap spawned the audio-devices helper on every cropper load and every menu click, the default-device
// lookup synchronously on the main thread. Kaptin serves the last answer and refreshes it in the
// background, so a device change shows up by the next time a menu or cropper opens.
type Device = {id: string; name: string};
let cachedDevices: Device[] | undefined;
let devicesRefresh: Promise<Device[]> | undefined;
let cachedDefaultDevice: {value: Device | undefined; at: number} | undefined;
let defaultDeviceRefreshing = false;
const DEFAULT_DEVICE_MAX_AGE_MS = 2000;

export const getAudioDevices = async (): Promise<Device[]> => {
  if (!hasMicrophoneAccess()) {
    return [];
  }

  const refresh = devicesRefresh ?? (devicesRefresh = fetchAudioDevices().then(devices => {
    cachedDevices = devices;
    return devices;
  }).finally(() => {
    devicesRefresh = undefined;
  }));

  return cachedDevices ?? refresh;
};

const fetchAudioDevices = async (): Promise<Device[]> => {

  try {
    const devices = await audioDevices.getInputDevices();

    return devices.sort((a, b) => {
      if (a.transportType === b.transportType) {
        return a.name.localeCompare(b.name);
      }

      if (a.transportType === 'builtin') {
        return -1;
      }

      if (b.transportType === 'builtin') {
        return 1;
      }

      return 0;
    }).map(device => ({id: device.uid, name: device.name}));
  } catch (error) {
    try {
      const {audioDevices: getApertureAudioDevices} = await loadAperture();
      const devices = await getApertureAudioDevices();

      if (!Array.isArray(devices)) {
        Sentry.captureException(new Error(`devices is not an array: ${JSON.stringify(devices)}`));
        showError(error);
        return [];
      }

      return devices;
    } catch (error) {
      showError(error);
      return [];
    }
  }
};

const toDevice = (device: {uid: string; name: string}) => ({id: device.uid, name: device.name});

const refreshDefaultInputDevice = () => {
  if (defaultDeviceRefreshing) {
    return;
  }

  defaultDeviceRefreshing = true;
  audioDevices.getDefaultInputDevice()
    .then(device => {
      cachedDefaultDevice = {value: toDevice(device), at: Date.now()};
    })
    .catch(() => {
      cachedDefaultDevice = {value: undefined, at: Date.now()};
    })
    .finally(() => {
      defaultDeviceRefreshing = false;
    });
};

export const getDefaultInputDevice = ({fresh = false} = {}) => {
  if (cachedDefaultDevice && !fresh) {
    if (Date.now() - cachedDefaultDevice.at > DEFAULT_DEVICE_MAX_AGE_MS) {
      refreshDefaultInputDevice();
    }

    return cachedDefaultDevice.value;
  }

  try {
    const device = toDevice(audioDevices.getDefaultInputDevice.sync());
    cachedDefaultDevice = {value: device, at: Date.now()};
    return device;
  } catch {
    cachedDefaultDevice = {value: undefined, at: Date.now()};
    return undefined;
  }
};

// `fresh` skips the cache; recording start uses it so a just-changed default microphone is honoured.
export const getSelectedInputDeviceId = ({fresh = false} = {}) => {
  const audioInputDeviceId = settings.get('audioInputDeviceId', defaultInputDeviceId);

  if (audioInputDeviceId === defaultInputDeviceId) {
    const device = getDefaultInputDevice({fresh});
    return device?.id;
  }

  return audioInputDeviceId;
};

export const initializeDevices = async () => {
  refreshDefaultInputDevice();

  const audioInputDeviceId = settings.get('audioInputDeviceId');

  if (hasMicrophoneAccess()) {
    const devices = await getAudioDevices();

    if (!devices.some((device: any) => device.id === audioInputDeviceId)) {
      settings.set('audioInputDeviceId', defaultInputDeviceId);
    }
  }
};
