import TrackPlayer, { Event } from 'react-native-track-player';
import { handleTrackChanged, handleProgressUpdated } from '../listening/playbackTracker';

export const PlaybackService = async function () {
  TrackPlayer.addEventListener(Event.RemotePlay, () => TrackPlayer.play());
  TrackPlayer.addEventListener(Event.RemotePause, () => TrackPlayer.pause());
  TrackPlayer.addEventListener(Event.RemoteNext, () => TrackPlayer.skipToNext());
  TrackPlayer.addEventListener(Event.RemotePrevious, () => TrackPlayer.skipToPrevious());
  TrackPlayer.addEventListener(Event.RemoteSeek, ({ position }) => TrackPlayer.seekTo(position));

  TrackPlayer.addEventListener(Event.PlaybackActiveTrackChanged, ({ index, track }) => {
    // track?.id is available if track object is passed, otherwise we can get it via TrackPlayer.getActiveTrack()
    // but the payload usually contains it.
    handleTrackChanged(track?.id ?? null);
  });

  TrackPlayer.addEventListener(Event.PlaybackProgressUpdated, ({ position, duration }) => {
    handleProgressUpdated(position, duration);
  });
};
