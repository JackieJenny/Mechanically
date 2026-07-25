import { BACKEND } from "src/config/api"; // adjust path to wherever api.ts actually lives

export interface PlateCandidate {
  text: string;
  confidence: number;
  plausible: boolean;
}

export interface PlateResult {
  plate: string | null;
  confidence: number;
  candidates: PlateCandidate[];
}

export async function readPlate(imageUri: string): Promise<PlateResult> {
  const filename = imageUri.split("/").pop() || "plate.jpg";
  const extMatch = /\.(\w+)$/.exec(filename);
  const type = extMatch ? `image/${extMatch[1]}` : "image/jpeg";

  const formData = new FormData();
  formData.append("image", { uri: imageUri, name: filename, type } as any);

  const response = await fetch(`${BACKEND}/read-plate`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    throw new Error(`Plate scan failed: ${response.status}`);
  }
  return response.json();
}