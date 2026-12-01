import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Image } from 'react-native';
import { ServiceItem } from '../types/service';

interface ServiceCardProps {
  item: ServiceItem;
  onBookPress: (item: ServiceItem) => void;
  onCardPress?: (item: ServiceItem) => void;
}

export const ServiceCard: React.FC<ServiceCardProps> = ({
  item,
  onBookPress,
  onCardPress,
}) => {
  const [imgError, setImgError] = useState<boolean>(false);

  useEffect(() => {
    setImgError(false);
  }, [item.imageUrl]);

  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.88}
      onPress={() => onCardPress && onCardPress(item)}
    >
      {/* Top Real Service Image */}
      <View style={styles.imageWrapper}>
        {item.imageUrl && !imgError ? (
          <Image
            source={{ uri: item.imageUrl }}
            style={styles.serviceImage}
            resizeMode="cover"
            onError={() => setImgError(true)}
          />
        ) : (
          <View style={styles.imagePlaceholder}>
            <Text style={styles.imagePlaceholderText}>Chưa có hình ảnh</Text>
          </View>
        )}
      </View>

      {/* Service Name */}
      <Text style={styles.serviceName} numberOfLines={2}>
        {item.name}
      </Text>

      {/* Duration */}
      <View style={styles.durationRow}>
        <Text style={styles.clockIcon}>⏱</Text>
        <Text style={styles.durationText}>{item.durationMinutes} phút</Text>
      </View>

      {/* Bottom Row: Price & Booking Action */}
      <View style={styles.bottomRow}>
        <Text style={styles.priceText} numberOfLines={1}>
          {item.priceFormatted}
        </Text>
        <TouchableOpacity
          style={styles.bookButton}
          onPress={() => onBookPress(item)}
          activeOpacity={0.8}
        >
          <Text style={styles.bookButtonText}>Đặt lịch</Text>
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
    borderColor: '#1C2E4C',
    padding: 10,
    marginBottom: 14,
    minHeight: 224,
    justifyContent: 'space-between',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  imageWrapper: {
    width: '100%',
    height: 112,
    borderRadius: 13,
    overflow: 'hidden',
    backgroundColor: '#162847',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#1E3254',
  },
  serviceImage: {
    width: '100%',
    height: '100%',
  },
  imagePlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  imagePlaceholderText: {
    color: '#8E9CAE',
    fontSize: 11.5,
    fontWeight: '600',
    textAlign: 'center',
  },
  serviceName: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 6,
    letterSpacing: 0.2,
  },
  durationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  clockIcon: {
    fontSize: 12,
    marginRight: 4,
    opacity: 0.75,
  },
  durationText: {
    fontSize: 12.5,
    color: '#8E9CAE',
    fontWeight: '500',
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 'auto',
    paddingTop: 4,
    gap: 6,
  },
  priceText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#38BDF8',
    flexShrink: 1,
  },
  bookButton: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 4,
    elevation: 3,
  },
  bookButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});
