import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { ServiceIconType } from '../types/service';

interface ServiceIconProps {
  type: ServiceIconType;
  size?: number;
}

export const ServiceIcon: React.FC<ServiceIconProps> = ({ type, size = 38 }) => {
  const getIconContent = () => {
    switch (type) {
      case 'scissors':
        return { symbol: '✂', color: '#60A5FA', bg: 'rgba(59, 130, 246, 0.16)' };
      case 'barber':
        return { symbol: '💈', color: '#F87171', bg: 'rgba(239, 68, 68, 0.16)' };
      case 'curl':
        return { symbol: '🌀', color: '#38BDF8', bg: 'rgba(56, 189, 248, 0.16)' };
      case 'dye':
        return { symbol: '🎨', color: '#FBBF24', bg: 'rgba(245, 158, 11, 0.16)' };
      case 'treatment':
        return { symbol: '💆', color: '#F472B6', bg: 'rgba(236, 72, 153, 0.16)' };
      case 'shower':
        return { symbol: '🚿', color: '#67E8F9', bg: 'rgba(6, 182, 212, 0.16)' };
      case 'straighten':
        return { symbol: '📐', color: '#A78BFA', bg: 'rgba(139, 92, 246, 0.16)' };
      case 'party':
        return { symbol: '🎉', color: '#FCD34D', bg: 'rgba(251, 191, 36, 0.16)' };
      default:
        return { symbol: '✂', color: '#60A5FA', bg: 'rgba(59, 130, 246, 0.16)' };
    }
  };

  const { symbol, bg } = getIconContent();

  return (
    <View
      style={[
        styles.iconContainer,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: bg,
        },
      ]}
    >
      <Text style={[styles.symbol, { fontSize: size * 0.48 }]}>{symbol}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  iconContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  symbol: {
    textAlign: 'center',
  },
});
