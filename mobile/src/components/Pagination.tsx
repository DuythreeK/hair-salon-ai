import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  startIndex: number;
  endIndex: number;
  onPageChange: (page: number) => void;
}

export const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  totalPages,
  totalItems,
  startIndex,
  endIndex,
  onPageChange,
}) => {
  if (totalPages <= 1 && totalItems === 0) {
    return null;
  }

  const renderPageNumbers = () => {
    const pages = [];
    for (let i = 1; i <= totalPages; i++) {
      const isActive = i === currentPage;
      pages.push(
        <TouchableOpacity
          key={i}
          style={[styles.pageButton, isActive && styles.activePageButton]}
          onPress={() => onPageChange(i)}
          activeOpacity={0.7}
        >
          <Text
            style={[styles.pageButtonText, isActive && styles.activePageText]}
          >
            {i}
          </Text>
        </TouchableOpacity>,
      );
    }
    return pages;
  };

  return (
    <View style={styles.container}>
      {/* Information Row */}
      <View style={styles.infoRow}>
        <Text style={styles.infoText}>
          Hiển thị{' '}
          <Text style={styles.highlightText}>
            {startIndex + 1} - {Math.min(endIndex, totalItems)}
          </Text>{' '}
          trên tổng số{' '}
          <Text style={styles.highlightText}>{totalItems}</Text> dịch vụ
        </Text>
      </View>

      {/* Control Buttons */}
      {totalPages > 1 && (
        <View style={styles.controlRow}>
          {/* Previous Button */}
          <TouchableOpacity
            style={[
              styles.navButton,
              currentPage === 1 && styles.disabledNavButton,
            ]}
            disabled={currentPage === 1}
            onPress={() => onPageChange(currentPage - 1)}
            activeOpacity={0.7}
          >
            <Text
              style={[
                styles.navButtonText,
                currentPage === 1 && styles.disabledNavText,
              ]}
            >
              ‹ Trước
            </Text>
          </TouchableOpacity>

          {/* Page numbers */}
          <View style={styles.pageNumbersContainer}>{renderPageNumbers()}</View>

          {/* Next Button */}
          <TouchableOpacity
            style={[
              styles.navButton,
              currentPage === totalPages && styles.disabledNavButton,
            ]}
            disabled={currentPage === totalPages}
            onPress={() => onPageChange(currentPage + 1)}
            activeOpacity={0.7}
          >
            <Text
              style={[
                styles.navButtonText,
                currentPage === totalPages && styles.disabledNavText,
              ]}
            >
              Sau ›
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
    marginBottom: 60, // Leave space for floating action button
  },
  infoRow: {
    marginBottom: 10,
  },
  infoText: {
    fontSize: 12.5,
    color: '#8E9CAE',
    fontWeight: '400',
  },
  highlightText: {
    color: '#38BDF8',
    fontWeight: '700',
  },
  controlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  navButton: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 14,
    backgroundColor: '#122038',
    borderWidth: 1,
    borderColor: '#1D304E',
  },
  disabledNavButton: {
    opacity: 0.4,
    borderColor: 'transparent',
  },
  navButtonText: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '600',
  },
  disabledNavText: {
    color: '#64748B',
  },
  pageNumbersContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pageButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#122038',
    borderWidth: 1,
    borderColor: '#1D304E',
    justifyContent: 'center',
    alignItems: 'center',
  },
  activePageButton: {
    backgroundColor: '#3B82F6',
    borderColor: '#3B82F6',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 5,
    elevation: 3,
  },
  pageButtonText: {
    color: '#8E9CAE',
    fontSize: 13,
    fontWeight: '600',
  },
  activePageText: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
});
