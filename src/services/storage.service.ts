import { ref, uploadBytes, getDownloadURL, deleteObject } from "firebase/storage";
import { storage } from "@/config/firebase";
import { addBlueprintRecord } from "@/services/firestore.service";
import { Blueprint } from "@/types";

/**
 * Uploads a blueprint file (image, PDF, CAD export, etc.) to Storage and
 * writes a matching metadata record to Firestore.
 *
 * `fileUri` is a local URI, e.g. from expo-image-picker or expo-document-picker.
 */
export async function uploadBlueprint(params: {
  fileUri: string;
  fileName: string;
  relatedTo: "car" | "part";
  relatedId: string;
  uploadedBy: string;
  title: string;
}): Promise<Blueprint> {
  const { fileUri, fileName, relatedTo, relatedId, uploadedBy, title } = params;

  const response = await fetch(fileUri);
  const blob = await response.blob();

  const storagePath = `blueprints/${relatedTo}/${relatedId}/${Date.now()}_${fileName}`;
  const storageRef = ref(storage, storagePath);

  await uploadBytes(storageRef, blob);
  const downloadUrl = await getDownloadURL(storageRef);

  const id = await addBlueprintRecord({
    title,
    relatedTo,
    relatedId,
    storagePath,
    downloadUrl,
    uploadedBy,
  });

  return {
    id,
    title,
    relatedTo,
    relatedId,
    storagePath,
    downloadUrl,
    uploadedBy,
    createdAt: Date.now(),
  };
}

export async function deleteBlueprintFile(storagePath: string) {
  await deleteObject(ref(storage, storagePath));
}
