import React from 'react';
import { View, StyleSheet } from 'react-native';

interface HairstyleAvatarProps {
  type: string;
  size?: number;
}

export const HairstyleAvatar: React.FC<HairstyleAvatarProps> = ({
  type,
  size = 120,
}) => {
  const scale = size / 120;

  const getColors = () => {
    switch (type) {
      case 'layer_nu':
        return { hair: '#3E2723', skin: '#F8C7A0', shirt: '#3B82F6' };
      case 'bob_ngan':
        return { hair: '#A06E35', skin: '#F8C7A0', shirt: '#3B82F6' };
      case 'pixie':
        return { hair: '#881337', skin: '#E8A77E', shirt: '#3B82F6' };
      case 'uon_xoan_song':
        return { hair: '#5C3317', skin: '#FAD4B2', shirt: '#3B82F6' };
      case 'undercut':
        return { hair: '#B45309', skin: '#FCD5B5', shirt: '#3B82F6' };
      case 'bui_cao':
        return { hair: '#6B21A8', skin: '#F8C7A0', shirt: '#3B82F6' };
      case 'toc_dai_gon_song':
        return { hair: '#171717', skin: '#DCA57C', shirt: '#3B82F6' };
      case 'fade_nam':
        return { hair: '#CA8A04', skin: '#FBE0C8', shirt: '#3B82F6' };
      default:
        return { hair: '#3E2723', skin: '#F8C7A0', shirt: '#3B82F6' };
    }
  };

  const { hair, skin, shirt } = getColors();

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      {/* Hair Behind */}
      {(type === 'layer_nu' ||
        type === 'bob_ngan' ||
        type === 'toc_dai_gon_song' ||
        type === 'uon_xoan_song') && (
        <View
          style={[
            styles.hairBack,
            {
              backgroundColor: hair,
              width: 82 * scale,
              height: 95 * scale,
              top: 15 * scale,
              borderRadius: type === 'bob_ngan' ? 36 * scale : 42 * scale,
            },
          ]}
        />
      )}

      {/* Top Bun for bui_cao */}
      {type === 'bui_cao' && (
        <View
          style={[
            styles.topBun,
            {
              backgroundColor: hair,
              width: 28 * scale,
              height: 28 * scale,
              top: 2 * scale,
              borderRadius: 14 * scale,
            },
          ]}
        />
      )}

      {/* Shirt */}
      <View
        style={[
          styles.shirt,
          {
            backgroundColor: shirt,
            width: 80 * scale,
            height: 30 * scale,
            bottom: 0,
            borderTopLeftRadius: 30 * scale,
            borderTopRightRadius: 30 * scale,
          },
        ]}
      />

      {/* Neck */}
      <View
        style={[
          styles.neck,
          {
            backgroundColor: skin,
            width: 24 * scale,
            height: 18 * scale,
            bottom: 18 * scale,
          },
        ]}
      />

      {/* Face */}
      <View
        style={[
          styles.face,
          {
            backgroundColor: skin,
            width: 62 * scale,
            height: 68 * scale,
            top: 24 * scale,
            borderRadius: 31 * scale,
          },
        ]}
      >
        {/* Eyes */}
        <View style={[styles.eyesRow, { top: 28 * scale }]}>
          <View
            style={[
              styles.eye,
              { width: 7 * scale, height: 7 * scale, borderRadius: 3.5 * scale },
            ]}
          />
          <View
            style={[
              styles.eye,
              { width: 7 * scale, height: 7 * scale, borderRadius: 3.5 * scale },
            ]}
          />
        </View>

        {/* Smile */}
        <View
          style={[
            styles.smile,
            {
              width: 18 * scale,
              height: 9 * scale,
              top: 36 * scale,
              borderBottomWidth: 2.4 * scale,
              borderBottomColor: '#A15535',
            },
          ]}
        />
      </View>

      {/* Hair Front / Cap */}
      <View
        style={[
          styles.hairFront,
          {
            backgroundColor: hair,
            width: 66 * scale,
            height:
              type === 'undercut' || type === 'fade_nam'
                ? 30 * scale
                : type === 'pixie'
                ? 36 * scale
                : 40 * scale,
            top: 15 * scale,
            borderTopLeftRadius: 34 * scale,
            borderTopRightRadius: 34 * scale,
            borderBottomLeftRadius: type === 'pixie' ? 12 * scale : 6 * scale,
            borderBottomRightRadius: type === 'pixie' ? 12 * scale : 6 * scale,
          },
        ]}
      />

      {/* Hair Strands Left/Right for long/layer */}
      {(type === 'layer_nu' || type === 'toc_dai_gon_song') && (
        <>
          <View
            style={[
              styles.strandLeft,
              {
                backgroundColor: hair,
                width: 14 * scale,
                height: 52 * scale,
                left: 20 * scale,
                top: 36 * scale,
                borderRadius: 7 * scale,
              },
            ]}
          />
          <View
            style={[
              styles.strandRight,
              {
                backgroundColor: hair,
                width: 14 * scale,
                height: 52 * scale,
                right: 20 * scale,
                top: 36 * scale,
                borderRadius: 7 * scale,
              },
            ]}
          />
        </>
      )}

      {/* Curls for uon_xoan_song */}
      {type === 'uon_xoan_song' && (
        <View
          style={[
            styles.curlsHalo,
            {
              width: 78 * scale,
              height: 70 * scale,
              top: 16 * scale,
              borderRadius: 39 * scale,
              borderWidth: 6 * scale,
              borderColor: hair,
            },
          ]}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  hairBack: {
    position: 'absolute',
  },
  topBun: {
    position: 'absolute',
  },
  shirt: {
    position: 'absolute',
  },
  neck: {
    position: 'absolute',
    borderRadius: 6,
  },
  face: {
    position: 'absolute',
    alignItems: 'center',
    zIndex: 2,
  },
  eyesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '52%',
    position: 'absolute',
  },
  eye: {
    backgroundColor: '#262626',
  },
  smile: {
    position: 'absolute',
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
  },
  hairFront: {
    position: 'absolute',
    zIndex: 3,
  },
  strandLeft: {
    position: 'absolute',
    zIndex: 4,
  },
  strandRight: {
    position: 'absolute',
    zIndex: 4,
  },
  curlsHalo: {
    position: 'absolute',
    zIndex: 1,
  },
});
