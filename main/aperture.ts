import {windowManager} from './windows/manager';
import {setRecordingTray, setPausedTray, disableTray, resetTray} from './tray';
import {setCropperShortcutAction} from './global-accelerators';
import {settings} from './common/settings';
import {track} from './common/analytics';
import {plugins} from './plugins';
import {getAudioDevices, getSelectedInputDeviceId} from './utils/devices';
import {showError} from './utils/errors';
import {RecordServiceContext, RecordServiceState} from './plugins/service-context';
import {setCurrentRecording, updatePluginState, stopCurrentRecording} from './recording-history';
import {Recording} from './video';
import {ApertureOptions, StartRecordingOptions} from './common/types';
import {InstalledPlugin} from './plugins/plugin';
import {RecordService, RecordServiceHook} from './plugins/service';
import {getCurrentDurationStart, getOverallDuration, setCurrentDurationStart, setOverallDuration} from './utils/track-duration';
import {loadAperture} from './utils/aperture-module';
import {hasScreenCaptureAccess, ensureScreenCapturePermissions} from './common/system-permissions';

type ApertureRecorder = Awaited<ReturnType<typeof loadAperture>>['recorder'];
type ApertureRecordingOptions = Parameters<ApertureRecorder['startRecording']>[0];

const getRecorder = async () => (await loadAperture()).recorder;

let recordingPlugins: Array<{plugin: InstalledPlugin; service: RecordService}> = [];
const serviceState = new Map<string, RecordServiceState>();
let apertureOptions: ApertureOptions;
let recordingName: string | undefined;
let past: number | undefined;

const setRecordingName = (name: string) => {
  recordingName = name;
};

const serializeEditPluginState = () => {
  const result: Record<string, Record<string, Record<string, unknown> | undefined>> = {};

  for (const {plugin, service} of recordingPlugins) {
    if (!result[plugin.name]) {
      result[plugin.name] = {};
    }

    result[plugin.name][service.title] = serviceState.get(service.title)?.persistedState;
  }

  return result;
};

const callPlugins = async (method: RecordServiceHook) => Promise.all(recordingPlugins.map(async ({plugin, service}) => {
  if (service[method] && typeof service[method] === 'function') {
    try {
      await service[method]?.(
        new RecordServiceContext({
          plugin,
          apertureOptions,
          state: serviceState.get(service.title) ?? {},
          setRecordingName
        })
      );
    } catch (error) {
      showError(error as any, {title: `Something went wrong while using the plugin “${plugin.prettyName}”`, plugin});
    }
  }
}));

// Without Screen Recording access, AVFoundation fails with a bare "Cannot Record" (-11805). Bring up the
// permission card for that instead of showing the raw recorder error.
const reportRecordingError = (error: any) => {
  if (!hasScreenCaptureAccess()) {
    ensureScreenCapturePermissions();
    return;
  }

  showError(error, {title: 'Recording error', plugin: undefined});
};

const cleanup = async () => {
  windowManager.cropper?.close();
  resetTray();

  await callPlugins('didStopRecording');
  serviceState.clear();

  setCropperShortcutAction();
};

// The recorder can be slow to report that it started, especially the first time after a macOS update
// or permission change (wulkano/kap#921, #1063). Kaptin's aperture patch allows 20 s instead of 5 s,
// and a start that still times out is retried once before showing an error.
const startApertureWithRetry = async (recorder: ApertureRecorder, apertureOptions: ApertureRecordingOptions) => {
  try {
    return await recorder.startRecording(apertureOptions);
  } catch (error: any) {
    if (error?.code !== 'RECORDER_TIMEOUT') {
      throw error;
    }

    console.log('Recorder did not start in time, retrying once');
    return recorder.startRecording(apertureOptions);
  }
};

export const startRecording = async (options: StartRecordingOptions) => {
  if (past) {
    return;
  }

  past = Date.now();
  recordingName = undefined;

  windowManager.preferences?.close();
  windowManager.cropper?.disable();
  disableTray();

  const {cropperBounds, screenBounds, displayId} = options;

  cropperBounds.y = screenBounds.height - (cropperBounds.y + cropperBounds.height);

  const {
    record60fps,
    showCursor,
    highlightClicks,
    recordAudio
  } = settings.store;

  apertureOptions = {
    fps: record60fps ? 60 : 30,
    cropArea: cropperBounds,
    showCursor,
    highlightClicks,
    screenId: displayId
  };

  if (recordAudio) {
    // In case for some reason the default audio device is not set
    // use the first available device for recording
    const audioInputDeviceId = getSelectedInputDeviceId({fresh: true});
    if (audioInputDeviceId) {
      apertureOptions.audioDeviceId = audioInputDeviceId;
    } else {
      const [defaultAudioDevice] = await getAudioDevices();
      apertureOptions.audioDeviceId = defaultAudioDevice?.id;
    }
  }

  // TODO: figure out how to correctly process hevc videos with ffmpeg
  // if (recordHevc) {
  //   apertureOptions.videoCodec = 'hevc';
  // }

  console.log(`Collected settings after ${(Date.now() - past) / 1000}s`);

  recordingPlugins = plugins
    .recordingPlugins
    .flatMap(
      plugin => {
        const validServices = plugin.config.validServices;
        return plugin.recordServicesWithStatus
          // Make sure service is valid and enabled
          .filter(({title, isEnabled}) => isEnabled && validServices.includes(title))
          .map(service => ({plugin, service}));
      }
    );

  for (const {service, plugin} of recordingPlugins) {
    serviceState.set(service.title, {persistedState: {}});
    track(`plugins/used/record/${plugin.name}`);
  }

  await callPlugins('willStartRecording');

  let recorder: ApertureRecorder;

  try {
    recorder = await getRecorder();
    const filePath = await startApertureWithRetry(recorder, apertureOptions);
    setOverallDuration(0);
    setCurrentDurationStart(Date.now());

    setCurrentRecording({
      filePath,
      name: recordingName,
      apertureOptions,
      plugins: serializeEditPluginState()
    });
  } catch (error) {
    track('recording/stopped/error');
    reportRecordingError(error);
    past = undefined;
    cleanup();
    return;
  }

  const startTime = (Date.now() - past) / 1000;
  if (startTime > 3) {
    track(`recording/started/${startTime}`);
  } else {
    track('recording/started');
  }

  console.log(`Started recording after ${startTime}s`);
  windowManager.cropper?.setRecording();
  setRecordingTray();
  setCropperShortcutAction(stopRecording);
  past = Date.now();

  // Track aperture errors after recording has started, to avoid kap freezing if something goes wrong
  (recorder as any).recorder?.catch((error: any) => {
    // Make sure it doesn't catch the error of ending the recording
    if (past) {
      track('recording/stopped/error');
      reportRecordingError(error);
      past = undefined;
      cleanup();
    }
  });

  await callPlugins('didStartRecording');
  updatePluginState(serializeEditPluginState());
};

export const stopRecording = async () => {
  // Ensure we only stop recording once
  if (!past) {
    return;
  }

  console.log(`Stopped recording after ${(Date.now() - past) / 1000}s`);
  past = undefined;

  let filePath;

  try {
    filePath = await (await getRecorder()).stopRecording();
    setOverallDuration(0);
    setCurrentDurationStart(0);
  } catch (error) {
    track('recording/stopped/error');
    reportRecordingError(error);
    cleanup();
    return;
  }

  try {
    cleanup();
  } finally {
    track('editor/opened/recording');

    const recording = new Recording({
      filePath,
      title: recordingName,
      apertureOptions
    });
    await recording.openEditorWindow();

    stopCurrentRecording(recordingName);
  }
};

export const stopRecordingWithNoEdit = async () => {
  // Ensure we only stop recording once
  if (!past) {
    return;
  }

  console.log(`Stopped recording after ${(Date.now() - past) / 1000}s`);
  past = undefined;

  try {
    await (await getRecorder()).stopRecording();
    setOverallDuration(0);
    setCurrentDurationStart(0);
  } catch (error) {
    track('recording/quit/error');
    reportRecordingError(error);
    cleanup();
    return;
  }

  try {
    cleanup();
  } finally {
    track('recording/quit');
    stopCurrentRecording(recordingName);
  }
};

export const pauseRecording = async () => {
  // Ensure we only pause if there's a recording in progress and if it's currently not paused
  const recorder = await getRecorder();
  const isPaused = await recorder.isPaused();
  if (!past || isPaused) {
    return;
  }

  try {
    await recorder.pause();
    setOverallDuration(getOverallDuration() + (Date.now() - getCurrentDurationStart()));
    setCurrentDurationStart(0);
    setPausedTray();
    track('recording/paused');
    console.log(`Paused recording after ${(Date.now() - past) / 1000}s`);
  } catch (error) {
    track('recording/paused/error');
    reportRecordingError(error);
    cleanup();
  }
};

export const resumeRecording = async () => {
  // Ensure we only resume if there's a recording in progress and if it's currently paused
  const recorder = await getRecorder();
  const isPaused = await recorder.isPaused();
  if (!past || !isPaused) {
    return;
  }

  try {
    await recorder.resume();
    setCurrentDurationStart(Date.now());
    setRecordingTray();
    track('recording/resumed');
    console.log(`Resume recording after ${(Date.now() - past) / 1000}s`);
  } catch (error) {
    track('recording/resumed/error');
    reportRecordingError(error);
    cleanup();
  }
};
