import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Image } from 'react-native';

interface StaffAvatarProps {
  type?: 'minhanh' | 'quocbao' | 'thuha' | 'hoangnam' | 'ngoclan' | 'tuankiet' | 'default';
  avatarUrl?: string | null;
  size?: number;
}

export const StaffAvatar: React.FC<StaffAvatarProps> = ({
  type = 'default',
  avatarUrl,
  size = 72,
}) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [avatarUrl]);

  const isValidRemoteUrl =
    Boolean(avatarUrl) &&
    avatarUrl!.startsWith('http') &&
    !avatarUrl!.includes('example.com') &&
    !imgError;

  // If remote avatar image is provided and valid, display it
  if (isValidRemoteUrl) {
    return (
      <View style={[styles.container, { width: size, height: size, borderRadius: size / 2 }]}>
        <Image
          source={{ uri: avatarUrl! }}
          style={[styles.img, { width: size, height: size, borderRadius: size / 2 }]}
          resizeMode="cover"
          onError={() => setImgError(true)}
        />
      </View>
    );
  }

  // Render vector character avatar matching UI design
  const headSize = size * 0.46;
  const hairColor =
    type === 'minhanh'
      ? '#4A2E18'
      : type === 'quocbao'
      ? '#5C381E'
      : type === 'thuha'
      ? '#261F1D'
      : type === 'hoangnam'
      ? '#936138'
      : type === 'ngoclan'
      ? '#B8652D'
      : type === 'tuankiet'
      ? '#E8A317'
      : '#4A3B32';

  const skinColor = '#FAD0A8';
  const shirtColor = '#3B82F6';

  return (
    <View
      style={[
        styles.container,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: '#1E3A66',
        },
      ]}
    >
      {/* Background Hair for long styles */}
      {(type === 'minhanh' || type === 'thuha' || type === 'ngoclan') && (
        <View
          style={[
            styles.backHair,
            {
              backgroundColor: hairColor,
              width: size * 0.65,
              height: size * 0.65,
              borderRadius: type === 'ngoclan' ? 24 : 16,
              top: size * 0.16,
            },
          ]}
        />
      )}

      {/* Head / Face */}
      <View
        style={[
          styles.face,
          {
            width: headSize,
            height: headSize,
            borderRadius: headSize / 2,
            backgroundColor: skinColor,
            top: size * 0.22,
          },
        ]}
      >
        {/* Eyes */}
        <View style={styles.eyeRow}>
          <View style={[styles.eye, { width: size * 0.07, height: size * 0.07 }]} />
          <View style={[styles.eye, { width: size * 0.07, height: size * 0.07 }]} />
        </View>
        {/* Smile */}
        <View style={[styles.smile, { width: size * 0.14, height: size * 0.07 }]} />
      </View>

      {/* Front Hair */}
      <View
        style={[
          styles.frontHair,
          {
            backgroundColor: hairColor,
            width: headSize * 1.08,
            height: headSize * 0.48,
            borderTopLeftRadius: headSize * 0.54,
            borderTopRightRadius: headSize * 0.54,
            top: size * 0.19,
          },
        ]}
      />

      {/* Shoulders / Shirt */}
      <View
        style={[
          styles.shirt,
          {
            width: size * 0.72,
            height: size * 0.35,
            borderTopLeftRadius: size * 0.36,
            borderTopRightRadius: size * 0.36,
            backgroundColor: shirtColor,
            bottom: -2,
          },
        ]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#294B7E',
  },
  img: {
    width: '100%',
    height: '100%',
  },
  backHair: {
    position: 'absolute',
  },
  face: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  eyeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '58%',
    marginTop: 2,
  },
  eye: {
    backgroundColor: '#1C2534',
    borderRadius: 999,
  },
  smile: {
    borderBottomWidth: 2,
    borderBottomColor: '#6B4125',
    borderRadius: 8,
    marginTop: 3,
  },
  frontHair: {
    position: 'absolute',
    zIndex: 3,
  },
  shirt: {
    position: 'absolute',
    zIndex: 1,
  },
});
