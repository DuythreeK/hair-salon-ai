import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export type IconName =
  | 'home'
  | 'calendar'
  | 'scissors'
  | 'services'
  | 'sparkle'
  | 'user'
  | 'users'
  | 'logout'
  | 'bell'
  | 'clock'
  | 'arrow-right'
  | 'chevron-left'
  | 'check'
  | 'alert'
  | 'trash'
  | 'close'
  | 'camera'
  | 'image'
  | 'refresh'
  | 'lock'
  | 'bookmark'
  | 'menu'
  | 'star'
  | 'pricetag'
  | 'hair'
  | 'search'
  | 'chart'
  | 'receipt'
  | 'shield';

interface AppIconProps {
  name: IconName;
  size?: number;
  color?: string;
  focused?: boolean;
}

export const AppIcon: React.FC<AppIconProps> = ({
  name,
  size = 20,
  color = '#94A3B8',
  focused = false,
}) => {
  const activeColor = focused ? '#38BDF8' : color;
  const strokeWidth = 1.75;

  const renderIcon = () => {
    switch (name) {
      case 'home':
        return (
          <View style={[styles.center, { width: size, height: size }]}>
            {/* Roof chevron */}
            <View
              style={{
                width: size * 0.72,
                height: size * 0.72,
                borderTopWidth: strokeWidth,
                borderLeftWidth: strokeWidth,
                borderColor: activeColor,
                transform: [{ rotate: '45deg' }],
                position: 'absolute',
                top: size * 0.1,
                borderTopLeftRadius: 3,
              }}
            />
            {/* House body */}
            <View
              style={{
                width: size * 0.65,
                height: size * 0.48,
                borderLeftWidth: strokeWidth,
                borderRightWidth: strokeWidth,
                borderBottomWidth: strokeWidth,
                borderColor: activeColor,
                position: 'absolute',
                bottom: size * 0.1,
                borderBottomLeftRadius: 3,
                borderBottomRightRadius: 3,
                alignItems: 'center',
                justifyContent: 'flex-end',
              }}
            >
              {/* Door */}
              <View
                style={{
                  width: size * 0.22,
                  height: size * 0.26,
                  borderTopWidth: strokeWidth,
                  borderLeftWidth: strokeWidth,
                  borderRightWidth: strokeWidth,
                  borderColor: activeColor,
                  borderTopLeftRadius: 2,
                  borderTopRightRadius: 2,
                }}
              />
            </View>
          </View>
        );

      case 'calendar':
        return (
          <View style={[styles.center, { width: size, height: size }]}>
            {/* Top hooks */}
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                width: size * 0.5,
                position: 'absolute',
                top: size * 0.08,
                zIndex: 2,
              }}
            >
              <View
                style={{
                  width: strokeWidth + 0.5,
                  height: size * 0.18,
                  backgroundColor: activeColor,
                  borderRadius: 1,
                }}
              />
              <View
                style={{
                  width: strokeWidth + 0.5,
                  height: size * 0.18,
                  backgroundColor: activeColor,
                  borderRadius: 1,
                }}
              />
            </View>
            {/* Calendar Box */}
            <View
              style={{
                width: size * 0.82,
                height: size * 0.76,
                borderWidth: strokeWidth,
                borderColor: activeColor,
                borderRadius: 5,
                position: 'absolute',
                bottom: size * 0.08,
                overflow: 'hidden',
              }}
            >
              {/* Header stripe */}
              <View
                style={{
                  width: '100%',
                  height: size * 0.22,
                  borderBottomWidth: strokeWidth,
                  borderColor: activeColor,
                  backgroundColor: focused ? 'rgba(56, 189, 248, 0.2)' : 'transparent',
                }}
              />
              {/* Grid dots */}
              <View
                style={{
                  flex: 1,
                  flexDirection: 'row',
                  justifyContent: 'space-around',
                  alignItems: 'center',
                  paddingHorizontal: 2,
                }}
              >
                <View style={{ width: 2.5, height: 2.5, borderRadius: 1.5, backgroundColor: activeColor }} />
                <View style={{ width: 2.5, height: 2.5, borderRadius: 1.5, backgroundColor: activeColor }} />
                <View style={{ width: 2.5, height: 2.5, borderRadius: 1.5, backgroundColor: activeColor }} />
              </View>
            </View>
          </View>
        );

      case 'scissors':
      case 'services':
        return (
          <View style={[styles.center, { width: size, height: size }]}>
            {/* Left loop */}
            <View
              style={{
                position: 'absolute',
                bottom: size * 0.12,
                left: size * 0.12,
                width: size * 0.35,
                height: size * 0.35,
                borderRadius: size * 0.18,
                borderWidth: strokeWidth,
                borderColor: activeColor,
              }}
            />
            {/* Right loop */}
            <View
              style={{
                position: 'absolute',
                bottom: size * 0.12,
                right: size * 0.12,
                width: size * 0.35,
                height: size * 0.35,
                borderRadius: size * 0.18,
                borderWidth: strokeWidth,
                borderColor: activeColor,
              }}
            />
            {/* Blade 1 */}
            <View
              style={{
                position: 'absolute',
                width: strokeWidth,
                height: size * 0.65,
                backgroundColor: activeColor,
                top: size * 0.1,
                left: size * 0.48,
                transform: [{ rotate: '25deg' }],
                borderRadius: 1,
              }}
            />
            {/* Blade 2 */}
            <View
              style={{
                position: 'absolute',
                width: strokeWidth,
                height: size * 0.65,
                backgroundColor: activeColor,
                top: size * 0.1,
                left: size * 0.48,
                transform: [{ rotate: '-25deg' }],
                borderRadius: 1,
              }}
            />
          </View>
        );

      case 'sparkle':
        return (
          <View style={[styles.center, { width: size, height: size }]}>
            {/* Diamond vertical */}
            <View
              style={{
                position: 'absolute',
                width: strokeWidth + 0.5,
                height: size * 0.82,
                backgroundColor: activeColor,
                borderRadius: 1,
              }}
            />
            {/* Diamond horizontal */}
            <View
              style={{
                position: 'absolute',
                width: size * 0.82,
                height: strokeWidth + 0.5,
                backgroundColor: activeColor,
                borderRadius: 1,
              }}
            />
            {/* Core glow */}
            <View
              style={{
                width: size * 0.32,
                height: size * 0.32,
                backgroundColor: activeColor,
                transform: [{ rotate: '45deg' }],
                borderRadius: 1,
              }}
            />
          </View>
        );

      case 'user':
        return (
          <View style={[styles.center, { width: size, height: size }]}>
            {/* Head */}
            <View
              style={{
                width: size * 0.38,
                height: size * 0.38,
                borderRadius: (size * 0.38) / 2,
                borderWidth: strokeWidth,
                borderColor: activeColor,
                position: 'absolute',
                top: size * 0.1,
              }}
            />
            {/* Shoulders */}
            <View
              style={{
                width: size * 0.72,
                height: size * 0.38,
                borderTopLeftRadius: size * 0.36,
                borderTopRightRadius: size * 0.36,
                borderWidth: strokeWidth,
                borderBottomWidth: 0,
                borderColor: activeColor,
                position: 'absolute',
                bottom: size * 0.12,
              }}
            />
          </View>
        );

      case 'logout':
        return (
          <View style={[styles.center, { width: size, height: size }]}>
            {/* Door Frame */}
            <View
              style={{
                position: 'absolute',
                left: size * 0.12,
                width: size * 0.45,
                height: size * 0.78,
                borderTopWidth: strokeWidth,
                borderBottomWidth: strokeWidth,
                borderLeftWidth: strokeWidth,
                borderColor: activeColor,
                borderTopLeftRadius: 4,
                borderBottomLeftRadius: 4,
              }}
            />
            {/* Exit Arrow Shaft */}
            <View
              style={{
                position: 'absolute',
                right: size * 0.15,
                width: size * 0.45,
                height: strokeWidth,
                backgroundColor: activeColor,
                borderRadius: 1,
              }}
            />
            {/* Exit Arrow Head */}
            <View
              style={{
                position: 'absolute',
                right: size * 0.15,
                width: size * 0.22,
                height: size * 0.22,
                borderTopWidth: strokeWidth,
                borderRightWidth: strokeWidth,
                borderColor: activeColor,
                transform: [{ rotate: '45deg' }],
              }}
            />
          </View>
        );

      case 'bell':
        return (
          <View style={[styles.center, { width: size, height: size }]}>
            {/* Dome */}
            <View
              style={{
                width: size * 0.65,
                height: size * 0.65,
                borderTopLeftRadius: size * 0.35,
                borderTopRightRadius: size * 0.35,
                borderWidth: strokeWidth,
                borderBottomWidth: 0,
                borderColor: activeColor,
                position: 'absolute',
                top: size * 0.12,
              }}
            />
            {/* Bottom Rim */}
            <View
              style={{
                width: size * 0.85,
                height: strokeWidth,
                backgroundColor: activeColor,
                position: 'absolute',
                bottom: size * 0.22,
                borderRadius: 1,
              }}
            />
            {/* Clapper */}
            <View
              style={{
                width: size * 0.2,
                height: size * 0.15,
                backgroundColor: activeColor,
                borderBottomLeftRadius: size * 0.1,
                borderBottomRightRadius: size * 0.1,
                position: 'absolute',
                bottom: size * 0.08,
              }}
            />
          </View>
        );

      case 'clock':
        return (
          <View style={[styles.center, { width: size, height: size }]}>
            <View
              style={{
                width: size * 0.85,
                height: size * 0.85,
                borderRadius: (size * 0.85) / 2,
                borderWidth: strokeWidth,
                borderColor: activeColor,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {/* Hour hand */}
              <View
                style={{
                  position: 'absolute',
                  width: strokeWidth,
                  height: size * 0.26,
                  backgroundColor: activeColor,
                  top: size * 0.16,
                  borderRadius: 1,
                }}
              />
              {/* Minute hand */}
              <View
                style={{
                  position: 'absolute',
                  width: size * 0.22,
                  height: strokeWidth,
                  backgroundColor: activeColor,
                  right: size * 0.18,
                  borderRadius: 1,
                }}
              />
            </View>
          </View>
        );

      case 'arrow-right':
        return (
          <View style={[styles.center, { width: size, height: size }]}>
            <View
              style={{
                width: size * 0.35,
                height: size * 0.35,
                borderTopWidth: strokeWidth + 0.25,
                borderRightWidth: strokeWidth + 0.25,
                borderColor: activeColor,
                transform: [{ rotate: '45deg' }],
              }}
            />
          </View>
        );

      case 'check':
        return (
          <View style={[styles.center, { width: size, height: size }]}>
            <View
              style={{
                width: size * 0.42,
                height: size * 0.24,
                borderLeftWidth: strokeWidth + 0.5,
                borderBottomWidth: strokeWidth + 0.5,
                borderColor: activeColor,
                transform: [{ rotate: '-45deg' }],
                marginBottom: size * 0.1,
              }}
            />
          </View>
        );

      case 'alert':
        return (
          <View style={[styles.center, { width: size, height: size }]}>
            {/* Triangular outline */}
            <View
              style={{
                width: size * 0.8,
                height: size * 0.72,
                borderWidth: strokeWidth,
                borderColor: activeColor,
                borderRadius: 4,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {/* Exclamation vertical bar */}
              <View
                style={{
                  width: strokeWidth + 0.5,
                  height: size * 0.24,
                  backgroundColor: activeColor,
                  borderRadius: 1,
                  marginBottom: 3,
                }}
              />
              {/* Exclamation dot */}
              <View
                style={{
                  width: strokeWidth + 0.5,
                  height: strokeWidth + 0.5,
                  backgroundColor: activeColor,
                  borderRadius: 2,
                }}
              />
            </View>
          </View>
        );

      case 'trash':
        return (
          <View style={[styles.center, { width: size, height: size }]}>
            {/* Lid */}
            <View
              style={{
                width: size * 0.65,
                height: strokeWidth,
                backgroundColor: activeColor,
                position: 'absolute',
                top: size * 0.2,
              }}
            />
            {/* Handle */}
            <View
              style={{
                width: size * 0.28,
                height: size * 0.12,
                borderTopWidth: strokeWidth,
                borderLeftWidth: strokeWidth,
                borderRightWidth: strokeWidth,
                borderColor: activeColor,
                position: 'absolute',
                top: size * 0.1,
                borderTopLeftRadius: 2,
                borderTopRightRadius: 2,
              }}
            />
            {/* Bin Body */}
            <View
              style={{
                width: size * 0.48,
                height: size * 0.5,
                borderLeftWidth: strokeWidth,
                borderRightWidth: strokeWidth,
                borderBottomWidth: strokeWidth,
                borderColor: activeColor,
                position: 'absolute',
                top: size * 0.25,
                borderBottomLeftRadius: 3,
                borderBottomRightRadius: 3,
              }}
            />
          </View>
        );

      case 'close':
        return (
          <View style={[styles.center, { width: size, height: size }]}>
            <View
              style={{
                position: 'absolute',
                width: size * 0.6,
                height: strokeWidth,
                backgroundColor: activeColor,
                transform: [{ rotate: '45deg' }],
              }}
            />
            <View
              style={{
                position: 'absolute',
                width: size * 0.6,
                height: strokeWidth,
                backgroundColor: activeColor,
                transform: [{ rotate: '-45deg' }],
              }}
            />
          </View>
        );

      case 'menu':
        return (
          <View
            style={{
              width: size,
              height: size * 0.72,
              justifyContent: 'space-between',
              alignItems: 'flex-start',
            }}
          >
            <View
              style={{
                width: size * 0.9,
                height: strokeWidth,
                backgroundColor: activeColor,
                borderRadius: 1,
              }}
            />
            <View
              style={{
                width: size * 0.68,
                height: strokeWidth,
                backgroundColor: activeColor,
                borderRadius: 1,
              }}
            />
            <View
              style={{
                width: size * 0.9,
                height: strokeWidth,
                backgroundColor: activeColor,
                borderRadius: 1,
              }}
            />
          </View>
        );

      case 'chevron-left':
        return (
          <View style={[styles.center, { width: size, height: size }]}>
            <View
              style={{
                width: size * 0.42,
                height: size * 0.42,
                borderLeftWidth: strokeWidth + 0.25,
                borderBottomWidth: strokeWidth + 0.25,
                borderColor: activeColor,
                transform: [{ rotate: '45deg' }],
                marginLeft: size * 0.14,
              }}
            />
          </View>
        );

      case 'camera':
        return (
          <View style={[styles.center, { width: size, height: size }]}>
            {/* Top viewfinder bump */}
            <View
              style={{
                position: 'absolute',
                top: size * 0.14,
                width: size * 0.34,
                height: size * 0.16,
                borderTopWidth: strokeWidth,
                borderLeftWidth: strokeWidth,
                borderRightWidth: strokeWidth,
                borderColor: activeColor,
                borderTopLeftRadius: 3,
                borderTopRightRadius: 3,
              }}
            />
            {/* Body */}
            <View
              style={{
                position: 'absolute',
                bottom: size * 0.14,
                width: size * 0.86,
                height: size * 0.58,
                borderWidth: strokeWidth,
                borderColor: activeColor,
                borderRadius: 4,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {/* Lens */}
              <View
                style={{
                  width: size * 0.32,
                  height: size * 0.32,
                  borderRadius: size * 0.16,
                  borderWidth: strokeWidth,
                  borderColor: activeColor,
                }}
              />
            </View>
          </View>
        );

      case 'image':
        return (
          <View style={[styles.center, { width: size, height: size }]}>
            <View
              style={{
                width: size * 0.84,
                height: size * 0.72,
                borderWidth: strokeWidth,
                borderColor: activeColor,
                borderRadius: 4,
                overflow: 'hidden',
              }}
            >
              {/* Sun dot */}
              <View
                style={{
                  position: 'absolute',
                  top: size * 0.12,
                  left: size * 0.14,
                  width: size * 0.15,
                  height: size * 0.15,
                  borderRadius: size * 0.08,
                  backgroundColor: activeColor,
                }}
              />
              {/* Mountain peak */}
              <View
                style={{
                  position: 'absolute',
                  bottom: -size * 0.16,
                  right: size * 0.06,
                  width: size * 0.44,
                  height: size * 0.44,
                  borderTopWidth: strokeWidth,
                  borderLeftWidth: strokeWidth,
                  borderColor: activeColor,
                  transform: [{ rotate: '45deg' }],
                }}
              />
            </View>
          </View>
        );

      case 'refresh':
        return (
          <View style={[styles.center, { width: size, height: size }]}>
            <View
              style={{
                width: size * 0.74,
                height: size * 0.74,
                borderRadius: size * 0.37,
                borderWidth: strokeWidth,
                borderColor: activeColor,
                borderTopColor: 'transparent',
                transform: [{ rotate: '35deg' }],
              }}
            />
            <View
              style={{
                position: 'absolute',
                top: size * 0.12,
                right: size * 0.14,
                width: size * 0.24,
                height: size * 0.24,
                borderTopWidth: strokeWidth,
                borderRightWidth: strokeWidth,
                borderColor: activeColor,
                transform: [{ rotate: '15deg' }],
              }}
            />
          </View>
        );

      case 'lock':
        return (
          <View style={[styles.center, { width: size, height: size }]}>
            {/* Shackle */}
            <View
              style={{
                position: 'absolute',
                top: size * 0.1,
                width: size * 0.42,
                height: size * 0.38,
                borderTopWidth: strokeWidth,
                borderLeftWidth: strokeWidth,
                borderRightWidth: strokeWidth,
                borderColor: activeColor,
                borderTopLeftRadius: size * 0.21,
                borderTopRightRadius: size * 0.21,
              }}
            />
            {/* Lock body */}
            <View
              style={{
                position: 'absolute',
                bottom: size * 0.1,
                width: size * 0.68,
                height: size * 0.48,
                borderWidth: strokeWidth,
                borderColor: activeColor,
                borderRadius: 3.5,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <View
                style={{
                  width: size * 0.13,
                  height: size * 0.18,
                  backgroundColor: activeColor,
                  borderRadius: 2,
                }}
              />
            </View>
          </View>
        );

      case 'bookmark':
        return (
          <View style={[styles.center, { width: size, height: size }]}>
            <View
              style={{
                width: size * 0.58,
                height: size * 0.78,
                borderTopWidth: strokeWidth,
                borderLeftWidth: strokeWidth,
                borderRightWidth: strokeWidth,
                borderColor: activeColor,
                borderTopLeftRadius: 3,
                borderTopRightRadius: 3,
                overflow: 'hidden',
              }}
            >
              <View
                style={{
                  position: 'absolute',
                  bottom: -size * 0.18,
                  left: size * 0.08,
                  width: size * 0.36,
                  height: size * 0.36,
                  borderTopWidth: strokeWidth,
                  borderLeftWidth: strokeWidth,
                  borderColor: activeColor,
                  transform: [{ rotate: '45deg' }],
                }}
              />
            </View>
          </View>
        );

      case 'users':
        return (
          <View style={[styles.center, { width: size, height: size }]}>
            {/* Main head */}
            <View
              style={{
                position: 'absolute',
                top: size * 0.14,
                left: size * 0.18,
                width: size * 0.32,
                height: size * 0.32,
                borderRadius: size * 0.16,
                borderWidth: strokeWidth,
                borderColor: activeColor,
              }}
            />
            {/* Main shoulders */}
            <View
              style={{
                position: 'absolute',
                bottom: size * 0.12,
                left: size * 0.08,
                width: size * 0.52,
                height: size * 0.3,
                borderTopWidth: strokeWidth,
                borderLeftWidth: strokeWidth,
                borderRightWidth: strokeWidth,
                borderColor: activeColor,
                borderTopLeftRadius: size * 0.22,
                borderTopRightRadius: size * 0.22,
              }}
            />
            {/* Second head */}
            <View
              style={{
                position: 'absolute',
                top: size * 0.2,
                right: size * 0.14,
                width: size * 0.25,
                height: size * 0.25,
                borderRadius: size * 0.13,
                borderWidth: strokeWidth,
                borderColor: activeColor,
              }}
            />
            {/* Second shoulder */}
            <View
              style={{
                position: 'absolute',
                bottom: size * 0.12,
                right: size * 0.08,
                width: size * 0.32,
                height: size * 0.24,
                borderTopWidth: strokeWidth,
                borderRightWidth: strokeWidth,
                borderColor: activeColor,
                borderTopRightRadius: size * 0.16,
              }}
            />
          </View>
        );

      case 'star':
        return (
          <View style={[styles.center, { width: size, height: size }]}>
            <Text
              style={{
                color: activeColor,
                fontSize: Math.round(size * 1.05),
                lineHeight: Math.round(size * 1.15),
                textAlign: 'center',
              }}
            >
              ★
            </Text>
          </View>
        );

      case 'pricetag':
        return (
          <View style={[styles.center, { width: size, height: size }]}>
            {/* Tilted price tag body */}
            <View
              style={{
                width: size * 0.62,
                height: size * 0.72,
                borderWidth: strokeWidth,
                borderColor: activeColor,
                borderTopLeftRadius: size * 0.24,
                borderTopRightRadius: size * 0.24,
                borderBottomLeftRadius: 3,
                borderBottomRightRadius: 3,
                transform: [{ rotate: '40deg' }],
                alignItems: 'center',
                paddingTop: size * 0.12,
              }}
            >
              {/* Tag punch hole */}
              <View
                style={{
                  width: size * 0.14,
                  height: size * 0.14,
                  borderRadius: size * 0.07,
                  backgroundColor: activeColor,
                }}
              />
              {/* Price lines */}
              <View
                style={{
                  width: size * 0.28,
                  height: strokeWidth,
                  backgroundColor: activeColor,
                  borderRadius: 1,
                  marginTop: size * 0.12,
                }}
              />
              <View
                style={{
                  width: size * 0.2,
                  height: strokeWidth,
                  backgroundColor: activeColor,
                  borderRadius: 1,
                  marginTop: size * 0.08,
                }}
              />
            </View>
          </View>
        );

      case 'hair':
        return (
          <View style={[styles.center, { width: size, height: size }]}>
            {/* Flowing crown & hair silhouette */}
            <View
              style={{
                position: 'absolute',
                top: size * 0.1,
                width: size * 0.7,
                height: size * 0.56,
                borderTopWidth: strokeWidth + 0.4,
                borderLeftWidth: strokeWidth + 0.2,
                borderRightWidth: strokeWidth + 0.2,
                borderColor: activeColor,
                borderTopLeftRadius: size * 0.35,
                borderTopRightRadius: size * 0.35,
                borderBottomLeftRadius: size * 0.12,
                borderBottomRightRadius: size * 0.12,
              }}
            />
            {/* Inner face contour */}
            <View
              style={{
                position: 'absolute',
                top: size * 0.28,
                width: size * 0.36,
                height: size * 0.44,
                borderWidth: strokeWidth,
                borderColor: activeColor,
                borderRadius: size * 0.18,
              }}
            />
            {/* Left flowing hair wave */}
            <View
              style={{
                position: 'absolute',
                bottom: size * 0.12,
                left: size * 0.12,
                width: size * 0.22,
                height: size * 0.3,
                borderLeftWidth: strokeWidth + 0.2,
                borderBottomWidth: strokeWidth + 0.2,
                borderColor: activeColor,
                borderBottomLeftRadius: size * 0.16,
                transform: [{ rotate: '12deg' }],
              }}
            />
            {/* Right flowing hair wave */}
            <View
              style={{
                position: 'absolute',
                bottom: size * 0.12,
                right: size * 0.12,
                width: size * 0.22,
                height: size * 0.3,
                borderRightWidth: strokeWidth + 0.2,
                borderBottomWidth: strokeWidth + 0.2,
                borderColor: activeColor,
                borderBottomRightRadius: size * 0.16,
                transform: [{ rotate: '-12deg' }],
              }}
            />
          </View>
        );

      case 'search':
        return (
          <View style={[styles.center, { width: size, height: size }]}>
            {/* Magnifier lens */}
            <View
              style={{
                position: 'absolute',
                top: size * 0.12,
                left: size * 0.12,
                width: size * 0.56,
                height: size * 0.56,
                borderRadius: size * 0.28,
                borderWidth: strokeWidth,
                borderColor: activeColor,
              }}
            />
            {/* Handle */}
            <View
              style={{
                position: 'absolute',
                bottom: size * 0.16,
                right: size * 0.1,
                width: size * 0.34,
                height: strokeWidth + 0.2,
                backgroundColor: activeColor,
                borderRadius: 1,
                transform: [{ rotate: '45deg' }],
              }}
            />
          </View>
        );

      case 'chart':
        return (
          <View style={[styles.center, { width: size, height: size }]}>
            {/* Bars */}
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'flex-end',
                justifyContent: 'space-between',
                width: size * 0.72,
                height: size * 0.68,
                paddingBottom: 2,
              }}
            >
              <View
                style={{
                  width: size * 0.16,
                  height: size * 0.32,
                  borderRadius: 2,
                  borderWidth: strokeWidth,
                  borderColor: activeColor,
                  backgroundColor: focused ? 'rgba(56, 189, 248, 0.22)' : 'transparent',
                }}
              />
              <View
                style={{
                  width: size * 0.16,
                  height: size * 0.62,
                  borderRadius: 2,
                  borderWidth: strokeWidth,
                  borderColor: activeColor,
                  backgroundColor: focused ? 'rgba(56, 189, 248, 0.22)' : 'transparent',
                }}
              />
              <View
                style={{
                  width: size * 0.16,
                  height: size * 0.46,
                  borderRadius: 2,
                  borderWidth: strokeWidth,
                  borderColor: activeColor,
                  backgroundColor: focused ? 'rgba(56, 189, 248, 0.22)' : 'transparent',
                }}
              />
            </View>
            {/* Baseline */}
            <View
              style={{
                position: 'absolute',
                bottom: size * 0.12,
                width: size * 0.84,
                height: strokeWidth,
                backgroundColor: activeColor,
                borderRadius: 1,
              }}
            />
          </View>
        );

      case 'receipt':
        return (
          <View style={[styles.center, { width: size, height: size }]}>
            <View
              style={{
                width: size * 0.72,
                height: size * 0.84,
                borderWidth: strokeWidth,
                borderColor: activeColor,
                borderRadius: 4,
                paddingHorizontal: size * 0.12,
                paddingVertical: size * 0.16,
                justifyContent: 'space-between',
                backgroundColor: focused ? 'rgba(56, 189, 248, 0.14)' : 'transparent',
              }}
            >
              <View
                style={{
                  width: '100%',
                  height: strokeWidth,
                  backgroundColor: activeColor,
                  borderRadius: 1,
                }}
              />
              <View
                style={{
                  width: '100%',
                  height: strokeWidth,
                  backgroundColor: activeColor,
                  borderRadius: 1,
                }}
              />
              <View
                style={{
                  width: '65%',
                  height: strokeWidth,
                  backgroundColor: activeColor,
                  borderRadius: 1,
                }}
              />
            </View>
          </View>
        );

      case 'shield':
        return (
          <View style={[styles.center, { width: size, height: size }]}>
            <View
              style={{
                width: size * 0.72,
                height: size * 0.82,
                borderWidth: strokeWidth,
                borderColor: activeColor,
                borderTopLeftRadius: size * 0.14,
                borderTopRightRadius: size * 0.14,
                borderBottomLeftRadius: size * 0.36,
                borderBottomRightRadius: size * 0.36,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: focused ? 'rgba(56, 189, 248, 0.15)' : 'transparent',
              }}
            >
              {/* Inner checkmark */}
              <View
                style={{
                  width: size * 0.28,
                  height: size * 0.16,
                  borderLeftWidth: strokeWidth,
                  borderBottomWidth: strokeWidth,
                  borderColor: activeColor,
                  transform: [{ rotate: '-45deg' }],
                  marginBottom: size * 0.05,
                }}
              />
            </View>
          </View>
        );

      default:
        return null;
    }
  };

  return <View style={[styles.iconWrapper, { width: size, height: size }]}>{renderIcon()}</View>;
};

const styles = StyleSheet.create({
  iconWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});

