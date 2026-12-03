/* eslint-disable array-element-newline */

import path from 'path';
import execa from 'execa';
import tempy from 'tempy';
import {track} from '../common/analytics';
import ffmpegPath from './ffmpeg-path';

export const getEncoding = async (filePath: string) => {
  try {
    await execa(ffmpegPath, ['-i', filePath]);
    return undefined;
  } catch (error) {
    return /.*: Video: (.*?) \(.*/.exec((error as any)?.stderr)?.[1];
  }
};

// Makes an H.264 copy of a non-H.264 file (such as HEVC) so the editor can preview it.
// Kaptin encodes it on the Apple silicon media engine (h264_videotoolbox), several times faster than
// Kap's software libx264 and without loading the CPU. It falls back to libx264 if that is unavailable.
export const convertToH264 = async (inputPath: string) => {
  const outputPath = tempy.file({extension: path.extname(inputPath)});

  track('encoding/converted/hevc');

  try {
    await execa(ffmpegPath, [
      '-i', inputPath,
      '-c:v', 'h264_videotoolbox',
      '-q:v', '65',
      '-allow_sw', '1',
      '-c:a', 'copy',
      '-y',
      outputPath
    ]);
  } catch (error) {
    console.log('Hardware H.264 encode failed, using libx264', error);
    await execa(ffmpegPath, [
      '-i', inputPath,
      '-vcodec', 'libx264',
      '-crf', '27',
      '-preset', 'veryfast',
      '-c:a', 'copy',
      '-y',
      outputPath
    ]);
  }

  return outputPath;
};
