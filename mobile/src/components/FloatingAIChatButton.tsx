import React from 'react';
import { TouchableOpacity, Text, StyleSheet, View } from 'react-native';
import { AppIcon } from './AppIcon';

interface FloatingAIChatButtonProps {
  onPress: () => void;
  bottomOffset?: number;
}

export const FloatingAIChatButton: React.FC<FloatingAIChatButtonProps> = ({
  onPress,
  bottomOffset = 82,
}) => {
  return (
    <TouchableOpacity
      style={[styles.fab, { bottom: bottomOffset }]}
      onPress={onPress}
      activeOpacity={0.85}
    >
      <View style={styles.iconWrap}>
        <AppIcon name="sparkle" size={16} color="#FFFFFF" />
      </View>
      <Text style={styles.fabText}>AI Tư vấn</Text>
      <View style={styles.onlineDot} />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: 18,
    backgroundColor: '#7C3AED',
    borderWidth: 1,
    borderColor: '#A78BFA',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 24,
    shadowColor: '#7C3AED',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 10,
    elevation: 9,
    zIndex: 100,
  },
  iconWrap: {
    marginRight: 6,
  },
  fabText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  onlineDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#34D399',
    marginLeft: 6,
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
});
