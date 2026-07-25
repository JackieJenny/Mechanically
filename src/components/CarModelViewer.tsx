import { useEffect, useRef, useState, Suspense, Component, ReactNode } from "react";
import { StyleSheet, View, ViewStyle, Text } from "react-native";
import { Canvas, useLoader } from "@react-three/fiber/native";
import { OrbitControls } from "@react-three/drei/native";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader";
import { Asset } from "expo-asset";
import * as THREE from "three";

type CarModelViewerProps = {
  // Pass the result of a glb import, e.g. `import CarModelAsset from "@/assets/models/car.glb"`
  source: number;
  style?: ViewStyle;
  wireframe?: boolean;
};

function LoadedModel({ uri, wireframe }: { uri: string; wireframe?: boolean }) {
  const gltf = useLoader(GLTFLoader, uri);
  const ref = useRef<THREE.Group>(null);

  useEffect(() => {
    gltf.scene.traverse((child: any) => {
      if (child.isMesh) {
        const materials = Array.isArray(child.material)
          ? child.material
          : [child.material];
        materials.forEach((mat: any) => {
          if (mat) mat.wireframe = !!wireframe;
        });
      }
    });
  }, [gltf, wireframe]);

  return <primitive ref={ref} object={gltf.scene} />;
}

class ModelErrorBoundary extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.log("[CarModelViewer] failed to load model:", error);
  }

  render() {
    if (this.state.error) {
      return (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Model failed to load</Text>
          <Text style={styles.errorDetail}>{this.state.error.message}</Text>
        </View>
      );
    }
    return this.props.children as any;
  }
}

export function CarModelViewer({ source, style, wireframe }: CarModelViewerProps) {
  const [uri, setUri] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  useEffect(() => {
    Asset.fromModule(source)
      .downloadAsync()
      .then((asset) => {
        const resolvedUri = asset.localUri ?? asset.uri;
        console.log("[CarModelViewer] resolved uri:", resolvedUri);
        setUri(resolvedUri);
      })
      .catch((err) => {
        console.log("[CarModelViewer] download failed:", err);
        setDownloadError(err.message ?? String(err));
      });
  }, [source]);

  if (downloadError) {
    return (
      <View style={[styles.container, styles.errorContainer, style]}>
        <Text style={styles.errorText}>Couldn't find model file</Text>
        <Text style={styles.errorDetail}>{downloadError}</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, style]}>
      <ModelErrorBoundary>
        <Canvas camera={{ position: [0, 10, 20], fov: 60 }}>
          <ambientLight intensity={0.4} />
          <hemisphereLight args={["#ffffff", "#444444", 0.8]} />
          <directionalLight position={[5, 8, 5]} intensity={1.5} />
          <directionalLight position={[-5, 3, -5]} intensity={0.6} />
          <OrbitControls enablePan={false} enableZoom={true} enableRotate={true} />
          <Suspense fallback={null}>
            {uri && <LoadedModel uri={uri} wireframe={wireframe} />}
          </Suspense>
        </Canvas>
      </ModelErrorBoundary>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  errorContainer: { alignItems: "center", justifyContent: "center", padding: 16 },
  errorText: { fontWeight: "600", color: "#b3261e" },
  errorDetail: { fontSize: 12, color: "#b3261e", marginTop: 4, textAlign: "center" },
});
