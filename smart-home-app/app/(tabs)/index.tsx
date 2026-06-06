import { useRouter } from "expo-router";
import { signOut } from "firebase/auth";
import { onValue, ref, set } from "firebase/database";
import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { auth, db } from "../../services/firebase";

const { width } = Dimensions.get("window");

// ─── Types ────────────────────────────────────────────────────────────────────
interface HomeState {
  living_room: { light: boolean; fan: boolean };
  camera: { on: boolean; angle: number };
}

// ─── Animated Device Card ─────────────────────────────────────────────────────
interface DeviceCardProps {
  icon: string;
  name: string;
  value: boolean;
  onToggle: (val: boolean) => void;
  accentColor: string;
  delay?: number;
}

function DeviceCard({ icon, name, value, onToggle, accentColor, delay = 0 }: DeviceCardProps) {
  const slideAnim = useRef(new Animated.Value(40)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 500,
        delay,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 500,
        delay,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: 0.96,
      useNativeDriver: true,
      speed: 50,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      speed: 50,
    }).start();
  };

  return (
    <Animated.View
      style={[
        styles.cardWrapper,
        {
          opacity: opacityAnim,
          transform: [{ translateY: slideAnim }, { scale: scaleAnim }],
        },
      ]}
    >
      <TouchableOpacity
        activeOpacity={1}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={[styles.deviceCard, value && { borderColor: accentColor + "55" }]}
      >
        {/* Glow blob when active */}
        {value && (
          <View
            style={[styles.glowBlob, { backgroundColor: accentColor + "22" }]}
          />
        )}

        <View style={styles.cardTop}>
          <View
            style={[
              styles.iconContainer,
              { backgroundColor: value ? accentColor + "22" : "#1E2235" },
            ]}
          >
            <Text style={[styles.iconText, { opacity: value ? 1 : 0.4 }]}>
              {icon}
            </Text>
          </View>
          <Switch
            value={value}
            onValueChange={onToggle}
            trackColor={{ false: "#2A2D3E", true: accentColor + "88" }}
            thumbColor={value ? accentColor : "#555875"}
            ios_backgroundColor="#2A2D3E"
          />
        </View>

        <View style={styles.cardBottom}>
          <Text style={styles.deviceName}>{name}</Text>
          <View style={styles.statusRow}>
            <View
              style={[
                styles.statusDot,
                { backgroundColor: value ? accentColor : "#3A3D52" },
              ]}
            />
            <Text
              style={[
                styles.statusText,
                { color: value ? accentColor : "#555875" },
              ]}
            >
              {value ? "Active" : "Standby"}
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

// ─── Section Header ───────────────────────────────────────────────────────────
function SectionHeader({ icon, title }: { icon: string; title: string }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionIcon}>{icon}</Text>
      <Text style={styles.sectionTitle}>{title}</Text>
    </View>
  );
}

// ─── Camera Card ──────────────────────────────────────────────────────────────
function CameraCard({
  angle,
  isOn,
  onToggle,
}: {
  angle: number;
  isOn: boolean;
  onToggle: (val: boolean) => void;
}) {
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.15, duration: 900, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 900, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  return (
    <View style={styles.cameraCard}>
      <View style={styles.cameraFeed}>
        {/* Scan line effect */}
        <View style={styles.scanLine} />
        <View style={styles.cornerTL} />
        <View style={styles.cornerTR} />
        <View style={styles.cornerBL} />
        <View style={styles.cornerBR} />

        <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
          <Text style={styles.cameraIcon}>📷</Text>
        </Animated.View>
        <Text style={styles.cameraFeedLabel}>LIVE FEED</Text>
        <Text style={styles.cameraComingSoon}>Stream unavailable</Text>
      </View>
      <View style={styles.cameraToggleRow}>
        <Text style={styles.cameraToggleText}>
          {isOn ? "Camera ON" : "Camera OFF"}
        </Text>

        <Switch
          value={isOn}
          onValueChange={onToggle}
          trackColor={{ false: "#555", true: "#00ffcc" }}
          thumbColor={isOn ? "#00ffcc" : "#ccc"}
        />
      </View>

      <View style={styles.cameraInfoRow}>
        <View style={styles.cameraInfoItem}>
          <Text style={styles.cameraInfoLabel}>ANGLE</Text>
          <Text style={styles.cameraInfoValue}>{angle}°</Text>
        </View>
        <View style={styles.cameraInfoDivider} />
        <View style={styles.cameraInfoItem}>
          <Text style={styles.cameraInfoLabel}>STATUS</Text>
          <View style={styles.cameraStatusRow}>
            <View style={styles.cameraStatusDot} />
            <Text style={styles.cameraInfoValue}>ONLINE</Text>
          </View>
        </View>
        <View style={styles.cameraInfoDivider} />
        <View style={styles.cameraInfoItem}>
          <Text style={styles.cameraInfoLabel}>MODE</Text>
          <Text style={styles.cameraInfoValue}>AUTO</Text>
        </View>
      </View>
    </View>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function HomeScreen() {
  const router = useRouter();
  const [state, setState] = useState<HomeState>({
    living_room: { light: false, fan: false },
    camera: { on: false, angle: 90 },
  });

  const headerOpacity = useRef(new Animated.Value(0)).current;
  const headerSlide = useRef(new Animated.Value(-20)).current;

  useEffect(() => {
    // Animate header in
    Animated.parallel([
      Animated.timing(headerOpacity, { toValue: 1, duration: 600, useNativeDriver: true }),
      Animated.timing(headerSlide, { toValue: 0, duration: 600, useNativeDriver: true }),
    ]).start();

    // Firebase listeners
    const livingRoomRef = ref(db, "living_room");
    const cameraRef = ref(db, "camera");

    onValue(livingRoomRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        setState((prev) => ({ ...prev, living_room: data }));
      }
    });

    onValue(cameraRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        setState((prev) => ({ ...prev, camera: data }));
      }
    });
  }, []);

  const toggleLight = (val: boolean) => {
    console.log("Light:", val);
    set(ref(db, "living_room/light"), val);
  };

  const toggleFan = (val: boolean) => {
    console.log("Fan:", val);
    set(ref(db, "living_room/fan"), val);
  };
  const toggleCamera = (val: boolean) => {
    console.log("Camera:", val);
    set(ref(db, "camera/on"), val);
  };
  const handleLogout = async () => {
    console.log("Logout clicked");
    try {
      await signOut(auth);
      router.replace("/(auth)/login");
      setTimeout(() => {
        router.replace("/(auth)/login");
      }, 50);
    } catch (error) {
      console.log("Logout error:", error);
    }
  };

  const cameraOn = state.camera?.on ?? false;
  const activeDevices =
    (state.living_room.light ? 1 : 0) + (state.living_room.fan ? 1 : 0);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor="#0B0D1A" />

      {/* Background gradient blobs */}
      <View style={styles.bgBlob1} />
      <View style={styles.bgBlob2} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Header ── */}
        <Animated.View
          style={[
            styles.header,
            { opacity: headerOpacity, transform: [{ translateY: headerSlide }] },
          ]}
        >
          <View>
            <Text style={styles.greeting}>Good evening 👋</Text>
            <Text style={styles.title}>Smart Home</Text>
          </View>
          <View style={{ alignItems: "flex-end", gap: 8 }}>
            <View style={styles.statusBadge}>
              <View style={styles.statusBadgeDot} />
              <Text style={styles.statusBadgeText}>
                {activeDevices} active
              </Text>
            </View>

            <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
              <Text style={styles.logoutText}>Logout</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>

        {/* ── Summary Strip ── */}
        <Animated.View style={[styles.summaryStrip, { opacity: headerOpacity }]}>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryValue}>2</Text>
            <Text style={styles.summaryLabel}>Rooms</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <Text style={styles.summaryValue}>3</Text>
            <Text style={styles.summaryLabel}>Devices</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <Text style={[styles.summaryValue, { color: activeDevices > 0 ? "#4FFFA0" : "#555875" }]}>
              {activeDevices}
            </Text>
            <Text style={styles.summaryLabel}>On</Text>
          </View>
        </Animated.View>

        {/* ── Living Room ── */}
        <SectionHeader icon="🛋️" title="Living Room" />

        <View style={styles.cardGrid}>
          <DeviceCard
            icon="💡"
            name="Ceiling Light"
            value={state.living_room.light}
            onToggle={toggleLight}
            accentColor="#FFD166"
            delay={100}
          />
          <DeviceCard
            icon="🌀"
            name="Ceiling Fan"
            value={state.living_room.fan}
            onToggle={toggleFan}
            accentColor="#4FC3F7"
            delay={200}
          />
        </View>

        {/* ── Camera ── */}
        <SectionHeader icon="📹" title="Security Camera" />
        <CameraCard
          angle={state.camera.angle}
          isOn={state.camera.on}
          onToggle={toggleCamera}
        />

        <View style={styles.footer}>
          <Text style={styles.footerText}>Smart Home · IoT Dashboard</Text>
        </View>
      </ScrollView>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const CARD_WIDTH = (width - 48) / 2;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#0B0D1A",
  },
  bgBlob1: {
    position: "absolute",
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: "#1A237E",
    opacity: 0.18,
    top: -80,
    right: -80,
  },
  bgBlob2: {
    position: "absolute",
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: "#00695C",
    opacity: 0.12,
    bottom: 200,
    left: -60,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 40,
  },

  // Header
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginBottom: 20,
  },
  greeting: {
    fontSize: 13,
    color: "#7B82A8",
    letterSpacing: 0.5,
    marginBottom: 4,
    fontWeight: "500",
  },
  title: {
    fontSize: 32,
    fontWeight: "800",
    color: "#ECEEF7",
    letterSpacing: -0.5,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#141829",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: "#1E2235",
    gap: 6,
  },
  statusBadgeDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#4FFFA0",
  },
  statusBadgeText: {
    fontSize: 12,
    color: "#ECEEF7",
    fontWeight: "600",
    letterSpacing: 0.3,
  },

  // Summary strip
  summaryStrip: {
    flexDirection: "row",
    backgroundColor: "#141829",
    borderRadius: 16,
    padding: 16,
    marginBottom: 28,
    borderWidth: 1,
    borderColor: "#1E2235",
    justifyContent: "space-around",
    alignItems: "center",
  },
  summaryItem: {
    alignItems: "center",
    flex: 1,
  },
  summaryValue: {
    fontSize: 22,
    fontWeight: "800",
    color: "#ECEEF7",
  },
  summaryLabel: {
    fontSize: 11,
    color: "#555875",
    fontWeight: "500",
    marginTop: 2,
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  summaryDivider: {
    width: 1,
    height: 32,
    backgroundColor: "#1E2235",
  },

  // Section header
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
    gap: 8,
  },
  sectionIcon: {
    fontSize: 18,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#9DA3C2",
    letterSpacing: 0.3,
    textTransform: "uppercase",
  },

  // Device cards grid
  cardGrid: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 28,
  },
  cardWrapper: {
    width: CARD_WIDTH,
  },
  deviceCard: {
    backgroundColor: "#141829",
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: "#1E2235",
    overflow: "hidden",
    minHeight: 150,
    justifyContent: "space-between",
  },
  glowBlob: {
    position: "absolute",
    width: 120,
    height: 120,
    borderRadius: 60,
    top: -30,
    right: -30,
  },
  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  iconText: {
    fontSize: 22,
  },
  cardBottom: {
    gap: 5,
  },
  deviceName: {
    fontSize: 14,
    fontWeight: "700",
    color: "#ECEEF7",
    letterSpacing: 0.1,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "500",
    letterSpacing: 0.2,
  },

  // Camera card
  cameraCard: {
    backgroundColor: "#141829",
    borderRadius: 20,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#1E2235",
    marginBottom: 28,
  },
  cameraFeed: {
    height: 200,
    backgroundColor: "#0D0F1C",
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  scanLine: {
    position: "absolute",
    left: 0,
    right: 0,
    top: "50%",
    height: 1,
    backgroundColor: "#4FFFA0",
    opacity: 0.08,
  },
  cornerTL: {
    position: "absolute", top: 16, left: 16,
    width: 20, height: 20,
    borderTopWidth: 2, borderLeftWidth: 2,
    borderColor: "#4FFFA0", opacity: 0.5,
    borderTopLeftRadius: 4,
  },
  cornerTR: {
    position: "absolute", top: 16, right: 16,
    width: 20, height: 20,
    borderTopWidth: 2, borderRightWidth: 2,
    borderColor: "#4FFFA0", opacity: 0.5,
    borderTopRightRadius: 4,
  },
  cornerBL: {
    position: "absolute", bottom: 16, left: 16,
    width: 20, height: 20,
    borderBottomWidth: 2, borderLeftWidth: 2,
    borderColor: "#4FFFA0", opacity: 0.5,
    borderBottomLeftRadius: 4,
  },
  cornerBR: {
    position: "absolute", bottom: 16, right: 16,
    width: 20, height: 20,
    borderBottomWidth: 2, borderRightWidth: 2,
    borderColor: "#4FFFA0", opacity: 0.5,
    borderBottomRightRadius: 4,
  },
  cameraIcon: {
    fontSize: 36,
    marginBottom: 8,
    opacity: 0.6,
  },
  cameraFeedLabel: {
    fontSize: 10,
    fontWeight: "800",
    color: "#4FFFA0",
    letterSpacing: 3,
    opacity: 0.7,
    marginBottom: 4,
  },
  cameraComingSoon: {
    fontSize: 13,
    color: "#555875",
    fontWeight: "500",
    letterSpacing: 0.3,
  },
  cameraInfoRow: {
    flexDirection: "row",
    padding: 16,
    justifyContent: "space-around",
    alignItems: "center",
  },
  cameraInfoItem: {
    alignItems: "center",
    flex: 1,
    gap: 4,
  },
  cameraInfoLabel: {
    fontSize: 10,
    color: "#555875",
    fontWeight: "700",
    letterSpacing: 1.5,
    textTransform: "uppercase",
  },
  cameraInfoValue: {
    fontSize: 15,
    fontWeight: "700",
    color: "#ECEEF7",
    letterSpacing: 0.5,
  },
  cameraStatusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  cameraStatusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#4FFFA0",
  },
  cameraInfoDivider: {
    width: 1,
    height: 28,
    backgroundColor: "#1E2235",
  },
  //Sign Out Button
  logoutButton: {
    backgroundColor: "#FF6B6B22",
    borderWidth: 1,
    borderColor: "#FF6B6B55",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },

  logoutText: {
    color: "#FF6B6B",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.5,
  },

  // Footer
  footer: {
    alignItems: "center",
    marginTop: 8,
  },
  footerText: {
    fontSize: 11,
    color: "#2A2D3E",
    letterSpacing: 1,
    fontWeight: "600",
    textTransform: "uppercase",
  },
  cameraToggleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 15,
    paddingHorizontal: 15,
  },

  cameraToggleText: {
    color: "#ccc",
    fontSize: 14,
    fontWeight: "500",
  },
});