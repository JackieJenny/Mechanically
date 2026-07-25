export interface Customer {
  id: string;
  name: string;
  email: string;
  phone?: string;
  createdAt: number;
}

export interface Car {
  id: string;
  make: string;
  model: string;
  year: number;
  plateNumber?: string;
  status: "pending" | "ready" | "ordered"; // "pending" = low-confidence scan, needs review
  order?: any;
  ownerId?: string;   // Customer id, if linked
  createdBy: string;  // Firebase Auth uid of the app user who added it
  createdAt: number;
  updatedAt?: number;
}

export interface Part {
  id: string;
  carId?: string; // Optional link back to a specific car
  name: string;
  partNumber?: string;
  description?: string;
  createdAt: number;
}

// A "blueprint" is a stored design/spec file (image, PDF, CAD export, etc.)
// for a car or a part. The file itself lives in Storage; this is the
// Firestore metadata record that points to it. 
export interface Blueprint {
  id: string;
  title: string;
  relatedTo: "car" | "part";
  relatedId: string; // Car.id or Part.id
  storagePath: string; // path in Firebase Storage
  downloadUrl: string; // cached download URL
  uploadedBy: string; // uid of the user who uploaded it
  createdAt: number;
}
