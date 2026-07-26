import { useEffect, useRef, useState, Suspense, Component, ReactNode } from "react";
import { StyleSheet, View, ViewStyle, Text, PanResponder } from "react-native";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber/native";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader";
import { Asset } from "expo-asset";
import * as THREE from "three";

// TODO: adjust these paths to wherever you place the digits folder,
// e.g. assets/digits/0.png ... 9.png
import digit0 from "@/assets/models/digits/0.png";
import digit1 from "@/assets/models/digits/1.png";
import digit2 from "@/assets/models/digits/2.png";
import digit3 from "@/assets/models/digits/3.png";
import digit4 from "@/assets/models/digits/4.png";
import digit5 from "@/assets/models/digits/5.png";
import digit6 from "@/assets/models/digits/6.png";
import digit7 from "@/assets/models/digits/7.png";
import digit8 from "@/assets/models/digits/8.png";
import digit9 from "@/assets/models/digits/9.png";

const DIGIT_ASSETS: Record<number, number> = {
  0: digit0,
  1: digit1,
  2: digit2,
  3: digit3,
  4: digit4,
  5: digit5,
  6: digit6,
  7: digit7,
  8: digit8,
  9: digit9,
};

type CarModelViewerProps = {
  source: number;
  style?: ViewStyle;
  wireframe?: boolean;
  onInteractionStart?: () => void;
  onInteractionEnd?: () => void;
};

function NumberBadgeTexture({ uri }: { uri: string }) {
  const texture = useLoader(THREE.TextureLoader, uri);
  return (
    <mesh position={[0, 0, 0.02]}>
      <planeGeometry args={[0.8, 0.8]} />
      <meshBasicMaterial map={texture} transparent />
    </mesh>
  );
}

function NumberBadge({ digit }: { digit: number }) {
  const [uri, setUri] = useState<string | null>(null);

  useEffect(() => {
    const moduleRef = DIGIT_ASSETS[digit];
    if (moduleRef === undefined) {
      console.log("[NumberBadge] no digit texture for:", digit);
      return;
    }
    Asset.fromModule(moduleRef)
      .downloadAsync()
      .then((asset) => setUri(asset.localUri ?? asset.uri))
      .catch((err) => console.log("[NumberBadge] failed to load digit:", err));
  }, [digit]);

  if (!uri) return null;
  return <NumberBadgeTexture uri={uri} />;
}

function PartMarker({
  position,
  count,
}: {
  position: [number, number, number];
  count: number;
}) {
  const ref = useRef<THREE.Group>(null);
  const { camera } = useThree();

  useFrame(() => {
    if (ref.current) {
      ref.current.quaternion.copy(camera.quaternion);
    }
  });

  return (
    <group ref={ref} position={position}>
      <mesh>
        <circleGeometry args={[0.5, 32]} />
        <meshBasicMaterial color="orange" />
      </mesh>

      <NumberBadge digit={count} />
    </group>
  );
}

function LoadedModel({
  uri,
  wireframe,
}: {
  uri: string;
  wireframe?: boolean;
}) {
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

// Orbits the camera around a fixed target point using spherical
// coordinates. azimuth/polar/radius are refs updated by the
// PanResponder below (radius now driven by two-finger pinch).
function OrbitCamera({
  azimuth,
  polar,
  radius,
  target = [0, 0, 0],
}: {
  azimuth: React.MutableRefObject<number>;
  polar: React.MutableRefObject<number>;
  radius: React.MutableRefObject<number>;
  target?: [number, number, number];
}) {
  const { camera } = useThree();

  useFrame(() => {
    const r = radius.current;
    const x = target[0] - r * Math.sin(polar.current) * Math.sin(azimuth.current);
    const y = target[1] - r * Math.cos(polar.current);
    const z = target[2] + r * Math.sin(polar.current) * Math.cos(azimuth.current);
    camera.position.set(x, y, z);
    camera.lookAt(target[0], target[1], target[2]);
  });

  return null;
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

const INITIAL_RADIUS = Math.sqrt(0 ** 2 + 10 ** 2 + 20 ** 2); // ≈ 22.36
const INITIAL_AZIMUTH = Math.atan2(0, 20); // 0
const INITIAL_POLAR = Math.acos(10 / INITIAL_RADIUS); // ≈ 1.107 rad

const MIN_POLAR = 0.1;
const MAX_POLAR = Math.PI - 0.1;
const DRAG_SENSITIVITY = 0.005;

// How far in/out the camera is allowed to zoom. Tune these to your
// model's scale — too tight and pinch feels dead, too loose and you
// can zoom inside/way outside the mesh.
const MIN_RADIUS = 6;
const MAX_RADIUS = 45;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

type TouchSnapshot =
  | { count: 1; x: number; y: number }
  | { count: 2; dist: number }
  | null;

export function CarModelViewer({
  source,
  style,
  wireframe,
  onInteractionStart,
  onInteractionEnd,
}: CarModelViewerProps) {
  const [uri, setUri] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const azimuth = useRef(INITIAL_AZIMUTH);
  const polar = useRef(INITIAL_POLAR);
  const radius = useRef(INITIAL_RADIUS);

  // Snapshot of the previous frame's touch state, used to compute
  // frame-to-frame deltas instead of relying on PanResponder's
  // gestureState.dx/dy (which breaks when finger count changes
  // mid-gesture, e.g. 1-finger orbit -> add a 2nd finger to pinch).
  const lastTouch = useRef<TouchSnapshot>(null);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (evt, gesture) =>
        evt.nativeEvent.touches.length >= 2 ||
        Math.abs(gesture.dx) > 2 ||
        Math.abs(gesture.dy) > 2,

      onPanResponderGrant: () => {
        onInteractionStart?.();
        lastTouch.current = null; // force a fresh baseline on next move
      },

      onPanResponderMove: (evt) => {
        const touches = evt.nativeEvent.touches;

        if (touches.length >= 2) {
          const [t0, t1] = touches;
          const dx = t0.pageX - t1.pageX;
          const dy = t0.pageY - t1.pageY;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (lastTouch.current?.count === 2) {
            // fingers moving apart (dist growing) => zoom in => smaller radius
            const scale = lastTouch.current.dist / dist;
            radius.current = clamp(radius.current * scale, MIN_RADIUS, MAX_RADIUS);
          }
          lastTouch.current = { count: 2, dist };
        } else if (touches.length === 1) {
          const t0 = touches[0];

          if (lastTouch.current?.count === 1) {
            const dx = t0.pageX - lastTouch.current.x;
            const dy = t0.pageY - lastTouch.current.y;
            azimuth.current += dx * DRAG_SENSITIVITY;
            polar.current = clamp(
              polar.current + dy * DRAG_SENSITIVITY,
              MIN_POLAR,
              MAX_POLAR
            );
          }
          lastTouch.current = { count: 1, x: t0.pageX, y: t0.pageY };
        } else {
          lastTouch.current = null;
        }
      },

      onPanResponderRelease: () => {
        lastTouch.current = null;
        onInteractionEnd?.();
      },
      onPanResponderTerminate: () => {
        lastTouch.current = null;
        onInteractionEnd?.();
      },
    })
  ).current;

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
    <View style={[styles.container, style]} {...panResponder.panHandlers}>
      <ModelErrorBoundary>
        <Canvas camera={{ position: [0, 10, 20], fov: 60 }}>
          <ambientLight intensity={0.4} />
          <hemisphereLight args={["#ffffff", "#444444", 0.8]} />
          <directionalLight position={[5, 8, 5]} intensity={1.5} />
          <directionalLight position={[-5, 3, -5]} intensity={0.6} />
          <OrbitCamera azimuth={azimuth} polar={polar} radius={radius} />
          <Suspense fallback={null}>
            {uri && <LoadedModel uri={uri} wireframe={wireframe} />}
            <PartMarker position={[2, 7, -8.5]} count={3} />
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