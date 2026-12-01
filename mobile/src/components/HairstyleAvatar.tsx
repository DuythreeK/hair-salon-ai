import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  ImageSourcePropType,
} from 'react-native';

interface HairstyleAvatarProps {
  type?: string | null;
  uri?: string | null;
  size?: number;
}

const HAIRSTYLE_IMAGES: Record<string, ImageSourcePropType> = {
  layer_nu: require('../assets/hairstyles/layer_nu.jpg'),
  bob_ngan: require('../assets/hairstyles/bob_ngan.jpg'),
  pixie: require('../assets/hairstyles/pixie.jpg'),
  uon_xoan_song: require('../assets/hairstyles/uon_xoan_song.jpg'),
  undercut: require('../assets/hairstyles/undercut.jpg'),
  layer_nam: require('../assets/hairstyles/layer_nam.jpg'),
  bui_cao: require('../assets/hairstyles/bui_cao.jpg'),
  toc_dai_gon_song: require('../assets/hairstyles/toc_dai_gon_song.jpg'),
  fade_nam: require('../assets/hairstyles/fade_nam.jpg'),
};

export const HairstyleAvatar: React.FC<HairstyleAvatarProps> = ({
  type,
  uri,
  size = 120,
}) => {
  const [hasError, setHasError] = useState<boolean>(false);

  useEffect(() => {
    setHasError(false);
  }, [type, uri]);

  const source: ImageSourcePropType | null =
    uri !== undefined
      ? uri && uri.trim() !== ''
        ? { uri: uri.trim() }
        : null
      : type && HAIRSTYLE_IMAGES[type]
      ? HAIRSTYLE_IMAGES[type]
      : null;

  const borderRadius = Math.round(size * 0.14);
  const fontSize = size < 70 ? 9.5 : size < 110 ? 11.5 : 13;

  return (
    <View
      style={[
        styles.container,
        {
          width: size,
          height: size,
          borderRadius,
        },
      ]}
    >
      {source && !hasError ? (
        <Image
          source={source}
          style={styles.image}
          resizeMode="cover"
          onError={() => setHasError(true)}
        />
      ) : (
        <View style={styles.placeholderBox}>
          <Text style={[styles.placeholderText, { fontSize }]}>
            Chưa có hình ảnh
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    backgroundColor: '#162847',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#1E3254',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  placeholderBox: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  placeholderText: {
    color: '#8E9CAE',
    fontWeight: '600',
    textAlign: 'center',
  },
});
