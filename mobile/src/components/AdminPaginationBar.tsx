import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { AppIcon } from './AppIcon';

interface AdminPaginationBarProps {
  page: number;
  totalPages: number;
  total: number;
  limit: number;
  onPageChange: (nextPage: number) => void;
}

export const AdminPaginationBar: React.FC<AdminPaginationBarProps> = ({
  page,
  totalPages,
  total,
  limit,
  onPageChange,
}) => {
  if (total <= 0) return null;

  const start = (page - 1) * limit + 1;
  const end = Math.min(total, page * limit);
  const canPrev = page > 1;
  const canNext = page < totalPages;

  return (
    <View style={styles.container}>
      <Text style={styles.summaryText}>
        Hiển thị {start}–{end} / {total}
      </Text>

      {totalPages > 1 && (
        <View style={styles.controls}>
          <TouchableOpacity
            style={[styles.btn, !canPrev && styles.btnDisabled]}
            disabled={!canPrev}
            onPress={() => onPageChange(Math.max(1, page - 1))}
            activeOpacity={0.75}
          >
            <AppIcon
              name="chevron-left"
              size={13}
              color={canPrev ? '#38BDF8' : '#475569'}
            />
            <Text style={[styles.btnText, !canPrev && styles.btnTextDisabled]}>
              Trước
            </Text>
          </TouchableOpacity>

          <View style={styles.pagePill}>
            <Text style={styles.pageText}>
              {page} / {totalPages}
            </Text>
          </View>

          <TouchableOpacity
            style={[styles.btn, !canNext && styles.btnDisabled]}
            disabled={!canNext}
            onPress={() => onPageChange(Math.min(totalPages, page + 1))}
            activeOpacity={0.75}
          >
            <Text style={[styles.btnText, !canNext && styles.btnTextDisabled]}>
              Sau
            </Text>
            <AppIcon
              name="arrow-right"
              size={13}
              color={canNext ? '#38BDF8' : '#475569'}
            />
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1E293B',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 6,
    gap: 8,
  },
  summaryText: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '600',
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
  },
  btnDisabled: {
    backgroundColor: '#0B1222',
    borderColor: '#1E293B',
  },
  btnText: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '700',
  },
  btnTextDisabled: {
    color: '#475569',
  },
  pagePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#0B1222',
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  pageText: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '700',
  },
});
