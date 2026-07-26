import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, FlatList, StyleSheet, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useFocusEffect } from "@react-navigation/native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useAuth } from "@/hooks/useAuth";
import { getCarsForUser, deleteCar, updateCar } from "@/services/firestore.service";
import { Car } from "@/types";
import DashboardHeader from "../components/DashboardHeader";
import EditCardModal from "../components/EditCardModal";
import EmptyCard from "../components/EmptyCard";
import SearchFilterBar, { FilterOption } from "../components/SearchFilterBar";
import { SortOption } from "../components/SortSheet";
import FloatingActionButton from "../components/FloatingActionButton";
import VehicleCard from "../components/VehicleCard";

function formatDate(ms?: number) {
  if (!ms) return "";
  const mins = Math.floor((Date.now() - ms) / 60000);
  if (mins < 1) return "Added just now";
  if (mins < 60) return `Updated ${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `Updated ${hours}h ago`;
  return `Updated ${Math.floor(hours / 24)}d ago`;
}

export default function DashboardScreen() {
  const { user, initializing, isLoggedIn } = useAuth();
  const { newCarId } = useLocalSearchParams<{ newCarId?: string }>();

  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<FilterOption>("All");
  const [sort, setSort] = useState<SortOption>("recent");

  const [cars, setCars] = useState<Car[]>([]);
  const [loadingCars, setLoadingCars] = useState(true);
  const [editingCar, setEditingCar] = useState<Car | null>(null);

  const loadCars = useCallback(async () => {
    if (!user) return;
    setLoadingCars(true);
    try {
      const result = await getCarsForUser(user.uid);
      result.sort((a, b) => (b.updatedAt ?? b.createdAt) - (a.updatedAt ?? a.createdAt));
      setCars(result);
    } catch (err) {
      console.error("Failed to load cars", err);
      Alert.alert("Couldn't load vehicles", "Pull to refresh or try again shortly.");
    } finally {
      setLoadingCars(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      if (!initializing && isLoggedIn) loadCars();
    }, [initializing, isLoggedIn, loadCars]),
  );

  useEffect(() => {
    if (!initializing && !isLoggedIn) router.replace("/signup");
  }, [initializing, isLoggedIn]);

  useEffect(() => {
    if (initializing || !isLoggedIn) return;
    const t = setTimeout(() => loadCars(), 6000); // just after the 5s flip
    return () => clearTimeout(t);
  }, [initializing, isLoggedIn, loadCars]);

  // clear the "just added" marker shortly after landing, so navigating away
  // and back doesn't replay the entrance animation
  useEffect(() => {
    if (!newCarId) return;
    const t = setTimeout(() => router.setParams({ newCarId: undefined }), 500);
    return () => clearTimeout(t);
  }, [newCarId]);

  const filteredCars = useMemo(() => {
    let result = cars;

    if (activeFilter !== "All") {
      result = result.filter((car) => car.status === activeFilter.toLowerCase());
    }

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      result = result.filter(
        (car) =>
          car.plateNumber?.toLowerCase().includes(q) ||
          car.make?.toLowerCase().includes(q) ||
          car.model?.toLowerCase().includes(q),
      );
    }

    const sorted = [...result];
    switch (sort) {
      case "recent":
        sorted.sort((a, b) => (b.updatedAt ?? b.createdAt) - (a.updatedAt ?? a.createdAt));
        break;
      case "oldest":
        sorted.sort((a, b) => (a.updatedAt ?? a.createdAt) - (b.updatedAt ?? b.createdAt));
        break;
      case "status":
        sorted.sort((a, b) => (a.status ?? "").localeCompare(b.status ?? ""));
        break;
      case "plate":
        sorted.sort((a, b) => (a.plateNumber ?? "").localeCompare(b.plateNumber ?? ""));
        break;
      case "make":
        sorted.sort((a, b) => (a.make ?? "").localeCompare(b.make ?? ""));
        break;
    }
    return sorted;
  }, [activeFilter, search, sort, cars]);

  const handleDelete = (id: string) => {
    Alert.alert("Delete vehicle?", "This can't be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await deleteCar(id);
            setCars((prev) => prev.filter((car) => car.id !== id));
          } catch {
            Alert.alert("Couldn't delete", "Try again in a moment.");
          }
        },
      },
    ]);
  };

  const handleLogout = () => router.replace("/signup");

  if (initializing || (loadingCars && cars.length === 0)) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#5B4FE5" />
      </View>
    );
  }
  if (!isLoggedIn) return null;

  return (
    <View style={styles.screen}>
      <View style={styles.content}>
        <DashboardHeader
          userName={user?.displayName || user?.email?.split("@")[0] || "there"}
          onLogout={handleLogout}
        />

        <SearchFilterBar
          search={search}
          onSearchChange={setSearch}
          activeFilter={activeFilter}
          onFilterChange={setActiveFilter}
          sort={sort}
          onSortChange={setSort}
        />

        <FlatList
          data={filteredCars}
          keyExtractor={(car) => car.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={<EmptyCard />}
          renderItem={({ item: car }) => {
            const card = (
              <VehicleCard
                title={car.plateNumber || `${car.make} ${car.model}`}
                subtitle={`${car.make} • ${car.model} • ${car.year}`}
                status={car.status === "pending" ? "Pending" : car.status === "ordered" ? "Ordered" : "Ready"}
                statusVariant={car.status === "pending" ? "pending" : "success"}
                date={formatDate(car.updatedAt ?? car.createdAt)}
                moreLabel={
                  car.status === "ordered" ? "View invoice"
                  : car.status === "pending" ? "Processing…"
                  : "View diagnosis"
                }
                onPressMore={() => {
                  if (car.status === "pending") {
                    Alert.alert("Still analysing", "We're identifying the damaged parts. This card will be ready shortly.");
                    return;
                  }
                  if (car.status === "ordered") {
                    router.push({ pathname: "/invoice", params: { carId: car.id, saved: "1" } });
                    return;
                  }
                  router.push({
                    pathname: "/diagnosis-flow",
                    params: { slug: "hyundai-iload-ezu765", plate: car.plateNumber ?? "", carId: car.id },
                  });
                }}
                onEdit={() => setEditingCar(car)}
                onDelete={() => handleDelete(car.id)}
              />
            );

            return car.id === newCarId ? (
              <Animated.View entering={FadeInDown.duration(400)}>{card}</Animated.View>
            ) : (
              card
            );
          }}
        />
      </View>

      <FloatingActionButton onPress={() => router.push("/file-upload")} />

      <EditCardModal
        visible={editingCar !== null}
        initialValues={{
          title: editingCar?.plateNumber ?? "",
          subtitle: editingCar ? `${editingCar.make} • ${editingCar.model} • ${editingCar.year}` : "",
          status: editingCar?.status === "pending" ? "Pending" : "Ready",
        }}
        onClose={() => setEditingCar(null)}
        onSave={async (updated) => {
          if (!editingCar) return;
          const status = updated.status === "Pending" ? "pending" : "ready";
          try {
            await updateCar(editingCar.id, { plateNumber: updated.title, status });
            setCars((prev) =>
              prev.map((car) =>
                car.id === editingCar.id ? { ...car, plateNumber: updated.title, status } : car,
              ),
            );
          } catch {
            Alert.alert("Couldn't save changes", "Try again in a moment.");
          } finally {
            setEditingCar(null);
          }
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#E4E1EC" },
  content: { flex: 1, paddingHorizontal: 20, paddingTop: 24, paddingBottom: 96 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#E4E1EC" },
  listContent: { paddingTop: 16, paddingBottom: 20 },
});