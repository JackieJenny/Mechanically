import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { useAuth } from "@/hooks/useAuth";
import DashboardHeader from "../components/DashboardHeader";
import EmptyCard from "../components/EmptyCard";
import FilterTabs from "../components/FilterTabs";
import FloatingActionButton from "../components/FloatingActionButton";
import ProcessingCard from "../components/ProcessingCard";
import VehicleCard from "../components/VehicleCard";

type DashboardItem =
  | {
      type: "vehicle";
      id: string;
      title: string;
      subtitle: string;
      status?: string;
      date: string;
    }
  | { type: "processing"; id: string; title: string; progress: number }
  | { type: "empty"; id: string };

const initialItems: DashboardItem[] = [
  {
    type: "vehicle",
    id: "vehicle-1",
    title: "UFO 1",
    subtitle: "Toyota • Celica • 1999",
    status: "Ready",
    date: "Updated 2h ago",
  },
  {
    type: "vehicle",
    id: "vehicle-2",
    title: "FSM656",
    subtitle: "Mazda • RX-7 • 1993",
    status: "Pending",
    date: "Updated 1d ago",
  },
  {
    type: "processing",
    id: "processing-1",
    title: "Video processing",
    progress: 0.72,
  },
];

const tabOptions = ["All", "Ready", "Pending"];

export default function DashboardScreen() {
  const { user, initializing, isLoggedIn } = useAuth();
  const [activeTab, setActiveTab] = useState("All");
  const [items] = useState<DashboardItem[]>(initialItems);

  useEffect(() => {
    if (!initializing && !isLoggedIn) {
      router.replace("/signup");
    }
  }, [initializing, isLoggedIn]);

  const filteredItems = useMemo(() => {
    if (activeTab === "All") {
      return items;
    }

    if (activeTab === "Ready") {
      return items.filter(
        (item) => item.type === "vehicle" && item.status === "Ready",
      );
    }

    return items.filter(
      (item) => item.type === "vehicle" && item.status === "Pending",
    );
  }, [activeTab, items]);

  if (initializing) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#5B4FE5" />
      </View>
    );
  }

  if (!isLoggedIn) {
    return null;
  }

  return (
    <View style={styles.screen}>
      <View style={styles.content}>
        <DashboardHeader
          userName={user?.displayName || user?.email?.split("@")[0] || "there"}
        />
        <FilterTabs
          options={tabOptions}
          selected={activeTab}
          onSelect={setActiveTab}
        />

        <FlatList
          data={filteredItems}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => {
            if (item.type === "vehicle") {
              return (
                <VehicleCard
                  title={item.title}
                  subtitle={item.subtitle}
                  status={item.status}
                  statusVariant={
                    item.status === "Pending" ? "pending" : "success"
                  }
                  date={item.date}
                  onPressMore={() => router.push("/diagnosis-result")}
                  onPressMenu={() => undefined}
                />
              );
            }

            if (item.type === "processing") {
              return (
                <ProcessingCard
                  title={item.title}
                  label="Processing video..."
                />
              );
            }

            return <EmptyCard />;
          }}
        />
      </View>

      <FloatingActionButton onPress={() => router.push("/file-upload")} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#E4E1EC",
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 96,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#E4E1EC",
  },
  listContent: {
    paddingBottom: 20,
  },
});
