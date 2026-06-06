import React, { useState, useRef, useEffect } from "react";
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    StyleSheet,
    StatusBar,
    Animated,
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    Dimensions,
} from "react-native";
import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    sendEmailVerification,
} from "firebase/auth";
import { auth } from "../../services/firebase";
import { useRouter } from "expo-router";

const { width } = Dimensions.get("window");

// ─── Types ────────────────────────────────────────────────────────────────────
type Mode = "login" | "signup";
type MessageType = "error" | "success" | "info";

interface Message {
    text: string;
    type: MessageType;
}

// ─── Animated Input ───────────────────────────────────────────────────────────
interface InputFieldProps {
    icon: string;
    placeholder: string;
    value: string;
    onChangeText: (t: string) => void;
    secureTextEntry?: boolean;
    keyboardType?: "email-address" | "default";
    rightElement?: React.ReactNode;
}

function InputField({
    icon,
    placeholder,
    value,
    onChangeText,
    secureTextEntry = false,
    keyboardType = "default",
    rightElement,
}: InputFieldProps) {
    const [focused, setFocused] = useState(false);
    const borderAnim = useRef(new Animated.Value(0)).current;

    const onFocus = () => {
        setFocused(true);
        Animated.timing(borderAnim, { toValue: 1, duration: 200, useNativeDriver: false }).start();
    };
    const onBlur = () => {
        setFocused(false);
        Animated.timing(borderAnim, { toValue: 0, duration: 200, useNativeDriver: false }).start();
    };

    const borderColor = borderAnim.interpolate({
        inputRange: [0, 1],
        outputRange: ["#1E2235", "#4FFFA0"],
    });

    return (
        <Animated.View style={[styles.inputWrapper, { borderColor }]}>
            <Text style={styles.inputIcon}>{icon}</Text>
            <TextInput
                style={styles.input}
                placeholder={placeholder}
                placeholderTextColor="#555875"
                value={value}
                onChangeText={onChangeText}
                secureTextEntry={secureTextEntry}
                keyboardType={keyboardType}
                autoCapitalize="none"
                onFocus={onFocus}
                onBlur={onBlur}
            />
            {rightElement}
        </Animated.View>
    );
}

// ─── Message Banner ───────────────────────────────────────────────────────────
function MessageBanner({ message }: { message: Message | null }) {
    const opacityAnim = useRef(new Animated.Value(0)).current;
    const slideAnim = useRef(new Animated.Value(-8)).current;

    useEffect(() => {
        if (message) {
            Animated.parallel([
                Animated.timing(opacityAnim, { toValue: 1, duration: 250, useNativeDriver: true }),
                Animated.timing(slideAnim, { toValue: 0, duration: 250, useNativeDriver: true }),
            ]).start();
        } else {
            opacityAnim.setValue(0);
            slideAnim.setValue(-8);
        }
    }, [message]);

    if (!message) return null;

    const colorMap: Record<MessageType, string> = {
        error: "#FF6B6B",
        success: "#4FFFA0",
        info: "#4FC3F7",
    };
    const bgMap: Record<MessageType, string> = {
        error: "#FF6B6B18",
        success: "#4FFFA018",
        info: "#4FC3F718",
    };
    const iconMap: Record<MessageType, string> = {
        error: "⚠️",
        success: "✅",
        info: "📧",
    };

    return (
        <Animated.View
            style={[
                styles.messageBanner,
                {
                    backgroundColor: bgMap[message.type],
                    borderColor: colorMap[message.type] + "44",
                    opacity: opacityAnim,
                    transform: [{ translateY: slideAnim }],
                },
            ]}
        >
            <Text style={styles.messageIcon}>{iconMap[message.type]}</Text>
            <Text style={[styles.messageText, { color: colorMap[message.type] }]}>
                {message.text}
            </Text>
        </Animated.View>
    );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function LoginScreen() {
    const router = useRouter();
    const [mode, setMode] = useState<Mode>("login");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState<Message | null>(null);

    // Entry animations
    const cardOpacity = useRef(new Animated.Value(0)).current;
    const cardSlide = useRef(new Animated.Value(30)).current;
    const logoScale = useRef(new Animated.Value(0.8)).current;

    // Mode switch slide
    const formSlide = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        Animated.parallel([
            Animated.timing(cardOpacity, { toValue: 1, duration: 600, useNativeDriver: true }),
            Animated.spring(cardSlide, { toValue: 0, friction: 8, useNativeDriver: true }),
            Animated.spring(logoScale, { toValue: 1, friction: 6, useNativeDriver: true }),
        ]).start();
    }, []);

    const switchMode = (newMode: Mode) => {
        setMessage(null);
        Animated.sequence([
            Animated.timing(formSlide, { toValue: 12, duration: 100, useNativeDriver: true }),
            Animated.timing(formSlide, { toValue: 0, duration: 200, useNativeDriver: true }),
        ]).start();
        setMode(newMode);
        setEmail("");
        setPassword("");
    };

    const handleAuth = async () => {
        if (!email.trim() || !password.trim()) {
            setMessage({ text: "Please fill in all fields.", type: "error" });
            return;
        }
        if (password.length < 6) {
            setMessage({ text: "Password must be at least 6 characters.", type: "error" });
            return;
        }

        setLoading(true);
        setMessage(null);

        try {
            if (mode === "signup") {
                const credential = await createUserWithEmailAndPassword(auth, email, password);
                await sendEmailVerification(credential.user);
                setMessage({
                    text: "Account created! Check your email for verification.",
                    type: "info",
                });
                setEmail("");
                setPassword("");
                setMode("login");
            } else {
                const credential = await signInWithEmailAndPassword(auth, email, password);
                const user = credential.user;
                await user.reload();
                if (!user.emailVerified) {
                    setMessage({ text: "Please verify your email first.", type: "error" });
                    await auth.signOut();
                    return;
                }
                router.replace("/(tabs)");
            }
        } catch (err: any) {
            const code: string = err?.code ?? "";
            const errorMap: Record<string, string> = {
                "auth/user-not-found": "No account found with this email.",
                "auth/wrong-password": "Incorrect password. Try again.",
                "auth/invalid-email": "Please enter a valid email address.",
                "auth/email-already-in-use": "An account with this email already exists.",
                "auth/too-many-requests": "Too many attempts. Please try again later.",
                "auth/invalid-credential": "Invalid email or password.",
                "auth/network-request-failed": "Network error. Check your connection.",
            };
            setMessage({
                text: errorMap[code] ?? "Something went wrong. Please try again.",
                type: "error",
            });
        } finally {
            setLoading(false);
        }
    };

    return (
        <View style={styles.root}>
            <StatusBar barStyle="light-content" backgroundColor="#0B0D1A" />

            {/* Background blobs */}
            <View style={styles.bgBlob1} />
            <View style={styles.bgBlob2} />
            <View style={styles.bgBlob3} />

            <KeyboardAvoidingView
                style={styles.flex}
                behavior={Platform.OS === "ios" ? "padding" : "height"}
            >
                <ScrollView
                    contentContainerStyle={styles.scrollContent}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                >
                    {/* ── Logo / Brand ── */}
                    <Animated.View
                        style={[
                            styles.brandBlock,
                            { opacity: cardOpacity, transform: [{ scale: logoScale }] },
                        ]}
                    >
                        <View style={styles.logoRing}>
                            <Text style={styles.logoEmoji}>🏠</Text>
                        </View>
                        <Text style={styles.brandTitle}>Smart Home</Text>
                        <Text style={styles.brandSubtitle}>IoT Control Dashboard</Text>
                    </Animated.View>

                    {/* ── Card ── */}
                    <Animated.View
                        style={[
                            styles.card,
                            {
                                opacity: cardOpacity,
                                transform: [{ translateY: cardSlide }],
                            },
                        ]}
                    >
                        {/* Mode Tabs */}
                        <View style={styles.tabRow}>
                            <TouchableOpacity
                                style={[styles.tab, mode === "login" && styles.tabActive]}
                                onPress={() => switchMode("login")}
                                activeOpacity={0.8}
                            >
                                <Text style={[styles.tabText, mode === "login" && styles.tabTextActive]}>
                                    Login
                                </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.tab, mode === "signup" && styles.tabActive]}
                                onPress={() => switchMode("signup")}
                                activeOpacity={0.8}
                            >
                                <Text style={[styles.tabText, mode === "signup" && styles.tabTextActive]}>
                                    Sign Up
                                </Text>
                            </TouchableOpacity>
                        </View>

                        {/* Form */}
                        <Animated.View style={{ transform: [{ translateY: formSlide }] }}>
                            <Text style={styles.cardHeading}>
                                {mode === "login" ? "Welcome back" : "Create account"}
                            </Text>
                            <Text style={styles.cardSubheading}>
                                {mode === "login"
                                    ? "Sign in to control your home"
                                    : "Join to manage your smart devices"}
                            </Text>

                            <View style={styles.formGap}>
                                <InputField
                                    icon="✉️"
                                    placeholder="Email address"
                                    value={email}
                                    onChangeText={setEmail}
                                    keyboardType="email-address"
                                />

                                <InputField
                                    icon="🔒"
                                    placeholder="Password"
                                    value={password}
                                    onChangeText={setPassword}
                                    secureTextEntry={!showPassword}
                                    rightElement={
                                        <TouchableOpacity
                                            onPress={() => setShowPassword((p) => !p)}
                                            style={styles.eyeButton}
                                        >
                                            <Text style={styles.eyeIcon}>{showPassword ? "🙈" : "👁️"}</Text>
                                        </TouchableOpacity>
                                    }
                                />
                            </View>

                            {/* Message */}
                            <MessageBanner message={message} />

                            {/* Submit Button */}
                            <TouchableOpacity
                                style={[styles.submitButton, loading && styles.submitButtonDisabled]}
                                onPress={handleAuth}
                                activeOpacity={0.85}
                                disabled={loading}
                            >
                                {loading ? (
                                    <ActivityIndicator color="#0B0D1A" size="small" />
                                ) : (
                                    <>
                                        <Text style={styles.submitButtonText}>
                                            {mode === "login" ? "Sign In" : "Create Account"}
                                        </Text>
                                        <Text style={styles.submitArrow}>→</Text>
                                    </>
                                )}
                            </TouchableOpacity>

                            {/* Toggle hint */}
                            <View style={styles.switchRow}>
                                <Text style={styles.switchLabel}>
                                    {mode === "login" ? "Don't have an account?" : "Already have an account?"}
                                </Text>
                                <TouchableOpacity onPress={() => switchMode(mode === "login" ? "signup" : "login")}>
                                    <Text style={styles.switchLink}>
                                        {mode === "login" ? " Sign up" : " Log in"}
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        </Animated.View>
                    </Animated.View>

                    <Text style={styles.footerText}>Smart Home · Secure Access</Text>
                </ScrollView>
            </KeyboardAvoidingView>
        </View>
    );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
    flex: { flex: 1 },
    root: {
        flex: 1,
        backgroundColor: "#0B0D1A",
    },

    // Background blobs
    bgBlob1: {
        position: "absolute",
        width: 280,
        height: 280,
        borderRadius: 140,
        backgroundColor: "#1A237E",
        opacity: 0.2,
        top: -80,
        right: -60,
    },
    bgBlob2: {
        position: "absolute",
        width: 200,
        height: 200,
        borderRadius: 100,
        backgroundColor: "#00695C",
        opacity: 0.13,
        bottom: 120,
        left: -70,
    },
    bgBlob3: {
        position: "absolute",
        width: 140,
        height: 140,
        borderRadius: 70,
        backgroundColor: "#4FFFA0",
        opacity: 0.05,
        bottom: 60,
        right: 20,
    },

    scrollContent: {
        flexGrow: 1,
        justifyContent: "center",
        paddingHorizontal: 24,
        paddingVertical: 48,
    },

    // Brand / Logo
    brandBlock: {
        alignItems: "center",
        marginBottom: 32,
    },
    logoRing: {
        width: 72,
        height: 72,
        borderRadius: 36,
        backgroundColor: "#141829",
        borderWidth: 1.5,
        borderColor: "#4FFFA044",
        justifyContent: "center",
        alignItems: "center",
        marginBottom: 12,
        shadowColor: "#4FFFA0",
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.3,
        shadowRadius: 16,
        elevation: 8,
    },
    logoEmoji: {
        fontSize: 32,
    },
    brandTitle: {
        fontSize: 26,
        fontWeight: "800",
        color: "#ECEEF7",
        letterSpacing: -0.5,
    },
    brandSubtitle: {
        fontSize: 12,
        color: "#555875",
        marginTop: 3,
        letterSpacing: 1.2,
        textTransform: "uppercase",
        fontWeight: "500",
    },

    // Card
    card: {
        backgroundColor: "#141829",
        borderRadius: 24,
        padding: 24,
        borderWidth: 1,
        borderColor: "#1E2235",
    },

    // Tabs
    tabRow: {
        flexDirection: "row",
        backgroundColor: "#0B0D1A",
        borderRadius: 14,
        padding: 4,
        marginBottom: 24,
    },
    tab: {
        flex: 1,
        paddingVertical: 10,
        alignItems: "center",
        borderRadius: 11,
    },
    tabActive: {
        backgroundColor: "#4FFFA0",
    },
    tabText: {
        fontSize: 13,
        fontWeight: "700",
        color: "#555875",
        letterSpacing: 0.3,
    },
    tabTextActive: {
        color: "#0B0D1A",
    },

    // Card content
    cardHeading: {
        fontSize: 22,
        fontWeight: "800",
        color: "#ECEEF7",
        marginBottom: 4,
        letterSpacing: -0.3,
    },
    cardSubheading: {
        fontSize: 13,
        color: "#7B82A8",
        marginBottom: 24,
        fontWeight: "400",
    },

    formGap: {
        gap: 12,
        marginBottom: 16,
    },

    // Input
    inputWrapper: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#0D0F1C",
        borderRadius: 14,
        borderWidth: 1.5,
        paddingHorizontal: 14,
        height: 52,
    },
    inputIcon: {
        fontSize: 16,
        marginRight: 10,
    },
    input: {
        flex: 1,
        color: "#ECEEF7",
        fontSize: 15,
        fontWeight: "400",
    },
    eyeButton: {
        paddingLeft: 8,
        paddingVertical: 4,
    },
    eyeIcon: {
        fontSize: 16,
    },

    // Message banner
    messageBanner: {
        flexDirection: "row",
        alignItems: "flex-start",
        borderRadius: 12,
        borderWidth: 1,
        padding: 12,
        marginBottom: 16,
        gap: 8,
    },
    messageIcon: {
        fontSize: 14,
        marginTop: 1,
    },
    messageText: {
        flex: 1,
        fontSize: 13,
        fontWeight: "500",
        lineHeight: 18,
    },

    // Submit button
    submitButton: {
        backgroundColor: "#4FFFA0",
        borderRadius: 14,
        height: 52,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        marginBottom: 20,
        shadowColor: "#4FFFA0",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 12,
        elevation: 6,
    },
    submitButtonDisabled: {
        opacity: 0.6,
        shadowOpacity: 0,
    },
    submitButtonText: {
        color: "#0B0D1A",
        fontSize: 16,
        fontWeight: "800",
        letterSpacing: 0.2,
    },
    submitArrow: {
        color: "#0B0D1A",
        fontSize: 18,
        fontWeight: "800",
    },

    // Switch row
    switchRow: {
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
    },
    switchLabel: {
        fontSize: 13,
        color: "#555875",
        fontWeight: "400",
    },
    switchLink: {
        fontSize: 13,
        color: "#4FFFA0",
        fontWeight: "700",
    },

    // Footer
    footerText: {
        textAlign: "center",
        marginTop: 28,
        fontSize: 11,
        color: "#2A2D3E",
        letterSpacing: 1,
        fontWeight: "600",
        textTransform: "uppercase",
    },
});