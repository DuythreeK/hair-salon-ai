import React from 'react';
import {
  View,
  TextInput,
  TouchableOpacity,
  Text,
  StyleSheet,
} from 'react-native';
import { AppIcon } from './AppIcon';

interface SearchBarProps {
  query: string;
  onChangeQuery: (text: string) => void;
  onClear: () => void;
  placeholder?: string;
}

export const SearchBar: React.FC<SearchBarProps> = ({
  query,
  onChangeQuery,
  onClear,
  placeholder = 'Tìm kiếm dịch vụ theo tên...',
}) => {
  return (
    <View style={styles.container}>
      <View style={styles.searchBox}>
        <View style={styles.searchIcon}>
          <AppIcon name="search" size={16} color="#94A3B8" />
        </View>
        <TextInput
          style={styles.input}
          placeholder={placeholder}
          placeholderTextColor="#64748B"
          value={query}
          onChangeText={onChangeQuery}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
        />
        {query.length > 0 && (
          <TouchableOpacity
            style={styles.clearButton}
            onPress={onClear}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <View style={styles.clearIconBg}>
              <Text style={styles.clearIconText}>✕</Text>
            </View>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#122038',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1C2E4C',
    paddingHorizontal: 12,
    height: 44,
  },
  searchIcon: {
    marginRight: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 14,
    paddingVertical: 0,
    fontWeight: '400',
  },
  clearButton: {
    padding: 4,
  },
  clearIconBg: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#243552',
    justifyContent: 'center',
    alignItems: 'center',
  },
  clearIconText: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: 'bold',
  },
});
