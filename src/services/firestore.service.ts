import {
  collection,
  doc,
  addDoc,
  setDoc,
  getDoc,
  getDocs,
  query,
  where,
  deleteDoc,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "@/config/firebase";
import { Customer, Car, Part, Blueprint } from "@/types";

// Generic helpers -----------------------------------------------------

async function addItem<T extends object>(collectionName: string, data: T) {
  const ref = await addDoc(collection(db, collectionName), {
    ...data,
    createdAt: Date.now(), // was serverTimestamp() — mismatched the number type on read
  });
  return ref.id;
}
export const getCarsForUser = async (uid: string) => {
  const snap = await getDocs(query(collection(db, "cars"), where("createdBy", "==", uid)));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Car);
};

export const updateCar = async (
  id: string,
  data: Partial<Omit<Car, "id" | "createdAt" | "createdBy">>,
) => {
  await setDoc(doc(db, "cars", id), { ...data, updatedAt: Date.now() }, { merge: true });
}; 

async function getItem<T>(collectionName: string, id: string): Promise<T | null> {
  const snap = await getDoc(doc(db, collectionName, id));
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as T) : null;
}

async function getAllItems<T>(collectionName: string): Promise<T[]> {
  const snap = await getDocs(collection(db, collectionName));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T);
}

async function removeItem(collectionName: string, id: string) {
  await deleteDoc(doc(db, collectionName, id));
}

// Customers -------------------------------------------------------------

export const addCustomer = (data: Omit<Customer, "id" | "createdAt">) =>
  addItem("customers", data);
export const getCustomer = (id: string) => getItem<Customer>("customers", id);
export const getCustomers = () => getAllItems<Customer>("customers");
export const deleteCustomer = (id: string) => removeItem("customers", id);

// Cars --------------------------------------------------------------------

export const addCar = (data: Omit<Car, "id" | "createdAt">) => addItem("cars", data);
export const createCarFromJob = async ({
  plate,
  contract,
  createdBy,
}: {
  plate: string;
  contract: any;
  createdBy: string;
}) => {
  const id = await addCar({
    createdBy,
    plateNumber: plate,
    make: "Hyundai",
    model: "iLoad",
    year: 2021, // TODO: confirm actual year
    status: "pending",
    order: contract,
  } as any);

  // DEMO ONLY: hardcoded 5s "processing" placeholder so a newly-added car
  // visibly shows Pending -> Ready in front of an audience. Not tied to any
  // real analysis/review step — replace with real logic post-demo.
  setTimeout(() => {
    updateCar(id, { status: "ready" }).catch(() => {});
  }, 5000);

  return id;
};

export const getCar = (id: string) => getItem<Car>("cars", id);
export const getCars = () => getAllItems<Car>("cars");
export const getCarsForCustomer = async (customerId: string) => {
  const snap = await getDocs(query(collection(db, "cars"), where("ownerId", "==", customerId)));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Car);
};
export const deleteCar = (id: string) => removeItem("cars", id);

// Seed a demo "evidence" vehicle so a new account's dashboard isn't empty.
// Uses addCar, which auto-adds createdAt. Must set createdBy so it shows for
// this user (dashboard queries where createdBy == uid).
export const seedDemoCar = (uid: string) =>
  addCar({
    createdBy: uid,
    plateNumber: "NYE733",
    make: "Toyota",
    model: "HiAce",
    year: 2018,
    status: "ready",
  } as any);   // `as any` only if the Car type is strict about omitted fields



// Parts -------------------------------------------------------------------

export const addPart = (data: Omit<Part, "id" | "createdAt">) => addItem("parts", data);
export const getPart = (id: string) => getItem<Part>("parts", id);
export const getParts = () => getAllItems<Part>("parts");
export const getPartsForCar = async (carId: string) => {
  const snap = await getDocs(query(collection(db, "parts"), where("carId", "==", carId)));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Part);
};
export const deletePart = (id: string) => removeItem("parts", id);

// Blueprints (metadata; the file itself is in Storage) --------------------

export const addBlueprintRecord = (data: Omit<Blueprint, "id" | "createdAt">) =>
  addItem("blueprints", data);
export const getBlueprint = (id: string) => getItem<Blueprint>("blueprints", id);
export const getBlueprintsFor = async (relatedTo: "car" | "part", relatedId: string) => {
  const snap = await getDocs(
    query(
      collection(db, "blueprints"),
      where("relatedTo", "==", relatedTo),
      where("relatedId", "==", relatedId),
    ),
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Blueprint);
};
export const deleteBlueprintRecord = (id: string) => removeItem("blueprints", id);

// setDoc export kept available for callers that want to set a specific doc id
export { setDoc, doc, collection };
