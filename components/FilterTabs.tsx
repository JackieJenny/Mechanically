import { type FC } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

export interface FilterTabsProps {
  options: string[];
  selected: string;
  onSelect: (value: string) => void;
}

const FilterTabs: FC<FilterTabsProps> = ({ options, selected, onSelect }) => {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.container}
    >
      {options.map((option) => {
        const isSelected = option === selected;

        return (
          <Pressable
            key={option}
            style={[
              styles.tab,
              isSelected ? styles.selectedTab : styles.unselectedTab,
            ]}
            onPress={() => onSelect(option)}
          >
            <Text
              style={[
                styles.tabText,
                isSelected ? styles.selectedText : styles.unselectedText,
              ]}
            >
              {option}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    gap: 20,
    minHeight: 80,
    marginBottom: 10,
  },
  tab: {
    width: 100,
    height: 40,
    borderRadius: 999,
    justifyContent: "center",
  },
  selectedTab: {
    backgroundColor: "#5B4FE5",
  },
  unselectedTab: {
    backgroundColor: "#F2F1F5",
  },
  tabText: {
    textAlign: "center",
    fontSize: 18,
    fontWeight: "700",
  },
  selectedText: {
    color: "#FFFFFF",
  },
  unselectedText: {
    color: "#17141F",
  },
});

export default FilterTabs;
