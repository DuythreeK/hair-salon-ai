import React from 'react';
import { View, StyleSheet } from 'react-native';
import { ServiceIconType } from '../types/service';
import { AppIcon, IconName } from './AppIcon';

interface ServiceIconProps {
  type: ServiceIconType;
  size?: number;
}

export const ServiceIcon: React.FC<ServiceIconProps> = ({ type, size = 38 }) => {
  const getIconContent = (): { iconName: IconName; color: string; bg: string } => {
    switch (type) {
      case 'scissors':
        return { iconName: 'scissors', color: '#60A5FA', bg: 'rgba(59, 130, 246, 0.14)' };
      case 'barber':
        return { iconName: 'scissors', color: '#F87171', bg: 'rgba(239, 68, 68, 0.14)' };
      case 'curl':
        return { iconName: 'sparkle', color: '#38BDF8', bg: 'rgba(56, 189, 248, 0.14)' };
      case 'dye':
        return { iconName: 'services', color: '#FBBF24', bg: 'rgba(245, 158, 11, 0.14)' };
      case 'treatment':
        return { iconName: 'sparkle', color: '#F472B6', bg: 'rgba(236, 72, 153, 0.14)' };
      case 'shower':
        return { iconName: 'services', color: '#67E8F9', bg: 'rgba(6, 182, 212, 0.14)' };
      case 'straighten':
        return { iconName: 'services', color: '#A78BFA', bg: 'rgba(139, 92, 246, 0.14)' };
      case 'party':
        return { iconName: 'sparkle', color: '#FCD34D', bg: 'rgba(251, 191, 36, 0.14)' };
      default:
        return { iconName: 'scissors', color: '#60A5FA', bg: 'rgba(59, 130, 246, 0.14)' };
    }
  };

  const { iconName, color, bg } = getIconContent();

  return (
    <View
      style={[
        styles.iconContainer,
        {
          width: size,
          height: size,
          borderRadius: 12,
          backgroundColor: bg,
        },
      ]}
    >
      <AppIcon name={iconName} size={size * 0.52} color={color} />
    </View>
  );
};

const styles = StyleSheet.create({
  iconContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
});
