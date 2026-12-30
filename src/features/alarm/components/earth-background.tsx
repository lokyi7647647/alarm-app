import { Image } from 'expo-image';
import { useDeferredValue, type Ref } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { getSky } from '../earth/day-sky';
import { placeEarth, type SceneLayout } from '../earth/earth-layout';
import EarthScene, { type EarthSceneRef } from '../earth/earth-scene';

/** The still picture's Earth is this much of the picture's width. */
const POSTER_RADIUS = 0.485;

type Props = {
  ref: Ref<EarthSceneRef>;
  minute: number;
  layout: SceneLayout;
  onReady: () => void;
  onZoomIn: () => void;
};

/** The live Earth, with a still picture behind it that shows while the Earth loads. */
export function EarthBackground({ ref, minute, layout, onReady, onZoomIn }: Props) {
  const { width, height } = useWindowDimensions();
  const { x, y, radius } = placeEarth(width, height, layout, 0, 1);
  const { gradient, night } = getSky(minute);
  const size = radius / POSTER_RADIUS;
  // Expo (58.1.5) sends the props in an effect. When the screen opens, that effect runs before the
  // web view exists and logs "Unable to find the 'DomWebView' view". Adding the web view in a
  // deferred render, just after the picture, makes the effect wait for it.
  const showScene = useDeferredValue(true, false);

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundImage: gradient }]}>
      <Image
        source={require('@/assets/images/earth-poster.webp')}
        accessible={false}
        style={{
          position: 'absolute',
          left: x - size / 2,
          top: y - size / 2,
          width: size,
          height: size,
          opacity: 1 - night * 0.8,
        }}
      />
      {showScene ? (
        <EarthScene
          ref={ref}
          minute={minute}
          {...layout}
          onReady={async () => onReady()}
          onZoomIn={async () => onZoomIn()}
          dom={{
            scrollEnabled: false,
            bounces: false,
            contentInsetAdjustmentBehavior: 'never',
            containerStyle: StyleSheet.absoluteFill,
            style: styles.web,
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ web: { flex: 1, backgroundColor: 'transparent' } });
