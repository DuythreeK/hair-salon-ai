import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { HairStyleItem } from '../types/hairstyle';
import { HairstyleAvatar } from './HairstyleAvatar';
import { AppIcon } from './AppIcon';

interface HairStyleCardProps {
  item: HairStyleItem;
  onPressDetail: (item: HairStyleItem) => void;
  onPressTryAI: (item: HairStyleItem) => void;
}

export const HairStyleCard: React.FC<HairStyleCardProps> = ({
  item,
  onPressDetail,
  onPressTryAI,
}) => {
  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.88}
      onPress={() => onPressDetail(item)}
    >
      {/* Top Image Preview Card */}
      <View style={styles.imageContainer}>
        <HairstyleAvatar
          uri={item.imageUrl}
          type={item.avatarType}
          size={110}
        />
      </View>

      {/* Info */}
      <View style={styles.infoContainer}>
        <Text style={styles.name} numberOfLines={1}>
          {item.name}
        </Text>
        <Text style={styles.subtitle}>{item.subtitle}</Text>
      </View>

      {/* Action Buttons Row */}
      <View style={styles.buttonRow}>
        <TouchableOpacity
          style={styles.detailBtn}
          onPress={() => onPressDetail(item)}
          activeOpacity={0.8}
        >
          <Text style={styles.detailBtnText}>Chi tiết</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.aiBtn}
          onPress={() => onPressTryAI(item)}
          activeOpacity={0.8}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <AppIcon name="sparkle" size={12} color="#60A5FA" />
            <Text style={styles.aiBtnText}>Thử AI</Text>
          </View>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: '#122038',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#1D2F4E',
    padding: 10,
    marginBottom: 14,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
  },
  imageContainer: {
    backgroundColor: '#162542',
    borderRadius: 14,
    height: 140,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
    overflow: 'hidden',
  },
  infoContainer: {
    paddingHorizontal: 4,
    marginBottom: 10,
  },
  name: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 4,
    letterSpacing: 0.2,
  },
  subtitle: {
    fontSize: 12,
    color: '#8E9CAE',
    fontWeight: '500',
  },
  buttonRow: {
    gap: 6,
    marginTop: 'auto',
  },
  detailBtn: {
    backgroundColor: '#3B82F6',
    borderRadius: 14,
    paddingVertical: 6.5,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 2,
  },
  detailBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  aiBtn: {
    backgroundColor: '#0F1A2E',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#2563EB',
    paddingVertical: 5.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiBtnText: {
    color: '#60A5FA',
    fontSize: 11.5,
    fontWeight: '700',
  },
});
