import React, { useEffect, useState } from 'react';
import { View, Text, Button, StyleSheet } from 'react-native';
import TrackPlayer, { State, usePlaybackState, useProgress } from 'react-native-track-player';
import { setupPlayer } from '../player/playerSetup';

export default function TestPlayerScreen() {
  const [isPlayerReady, setIsPlayerReady] = useState(false);
  const playbackState = usePlaybackState();
  const progress = useProgress();

  useEffect(() => {
    async function init() {
      const isSetup = await setupPlayer();
      if (isSetup) {
        await TrackPlayer.add([
          {
            id: 'dummy1',
            url: require('../../assets/audio/dummy1.mp3'),
            title: 'Test Song 1',
            artist: 'Dummy Artist',
            artwork: 'https://picsum.photos/200',
          },
        ]);
        setIsPlayerReady(true);
      }
    }
    init();
  }, []);

  if (!isPlayerReady) {
    return (
      <View style={styles.container}>
        <Text>Loading Track Player...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Noctis Test Player</Text>
      <Text>State: {playbackState.state}</Text>
      <Text>
        Progress: {Math.floor(progress.position)}s / {Math.floor(progress.duration)}s
      </Text>

      <View style={styles.controls}>
        <Button title="Prev" onPress={() => TrackPlayer.skipToPrevious()} />
        <Button title="Play" onPress={() => TrackPlayer.play()} />
        <Button title="Pause" onPress={() => TrackPlayer.pause()} />
        <Button title="Next" onPress={() => TrackPlayer.skipToNext()} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  title: {
    fontSize: 24,
    marginBottom: 20,
  },
  controls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    marginTop: 20,
  },
});
