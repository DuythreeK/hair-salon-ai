import React from 'react';
import {
  ScrollView,
  TouchableOpacity,
  Text,
  StyleSheet,
  View,
} from 'react-native';
import { HairFilterTab, HairStyleFilter } from '../types/hairstyle';

interface HairFilterTabsProps {
  tabs: HairFilterTab[];
  selectedTab: HairStyleFilter;
  onSelectTab: (tabId: HairStyleFilter) => void;
}

export const HairFilterTabs: React.FC<HairFilterTabsProps> = ({
  tabs,
  selectedTab,
  onSelectTab,
}) => {
  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {tabs.map((tab) => {
          const isSelected = selectedTab === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              style={[
                styles.tabPill,
                isSelected ? styles.activePill : styles.inactivePill,
              ]}
              onPress={() => onSelectTab(tab.id)}
              activeOpacity={0.75}
            >
              <Text
                style={[
                  styles.tabText,
                  isSelected ? styles.activeText : styles.inactiveText,
                ]}
              >
                {tab.title}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  scrollContent: {
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  tabPill: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  activePill: {
    backgroundColor: '#3B82F6',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 4,
  },
  inactivePill: {
    backgroundColor: '#122038',
    borderWidth: 1,
    borderColor: '#1D3050',
  },
  tabText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  activeText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  inactiveText: {
    color: '#94A3B8',
  },
});
