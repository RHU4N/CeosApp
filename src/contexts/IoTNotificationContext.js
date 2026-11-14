import { createContext, useContext, useEffect, useState } from "react";
import { AppState, Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "./AuthContext";
import { iotService } from "../services/iotService";
import { colors } from "../constants/theme";
const Context = createContext({ items: [], count: 0 });
export const useIoTNotifications = () => useContext(Context);
export function IoTNotificationProvider({ children }) {
  const { user } = useAuth();
  return (
    <NotificationSession key={user?.id || user?._id || "guest"} user={user}>
      {children}
    </NotificationSession>
  );
}
function NotificationSession({ children, user }) {
  const router = useRouter();
  const [items, setItems] = useState([]);
  const [count, setCount] = useState(0);
  const [toast, setToast] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!user) return;
    let active = true,
      known = null,
      busy = false;
    async function poll() {
      if (busy || AppState.currentState !== "active") return;
      busy = true;
      try {
        const [notes, unread] = await Promise.all([
          iotService.get("/notifications", { limit: 25 }),
          iotService.get("/notifications/unread-count"),
        ]);
        if (!active) return;
        const arrived =
          known &&
          notes.items.find((n) => !known.has(n.notificationId) && !n.readAt);
        if (arrived) setToast(arrived);
        known = new Set(notes.items.map((n) => n.notificationId));
        setItems(notes.items);
        setCount(unread.count);
        setError("");
      } catch {
        if (active) setError("Não foi possível atualizar as notificações.");
      } finally {
        busy = false;
      }
    }
    poll();
    const interval = setInterval(poll, 15000);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") poll();
    });
    return () => {
      active = false;
      clearInterval(interval);
      subscription.remove();
    };
  }, [user]);
  async function markRead(n) {
    await iotService.patch(`/notifications/${n.notificationId}/read`);
    setItems((old) =>
      old.map((item) =>
        item.notificationId === n.notificationId
          ? { ...item, readAt: new Date().toISOString() }
          : item,
      ),
    );
    if (!n.readAt) setCount((value) => Math.max(0, value - 1));
    setToast(null);
  }
  async function open(n) {
    try {
      await markRead(n);
    } catch {
      setError("Não foi possível marcar como lida.");
    }
    router.push({
      pathname: "/(app)/iot",
      params: { requestId: n.relatedRequestId },
    });
  }
  return (
    <Context.Provider value={{ items, count, markRead, open, error }}>
      {children}
      {user && toast && (
        <View style={styles.toast} accessibilityLiveRegion="polite">
          <Text style={styles.title}>{toast.title}</Text>
          <Text>{toast.message}</Text>
          <Pressable accessibilityRole="button" onPress={() => open(toast)}>
            <Text style={styles.link}>Ver resultado</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => setToast(null)}>
            <Text>Fechar aviso</Text>
          </Pressable>
        </View>
      )}
    </Context.Provider>
  );
}
const styles = StyleSheet.create({
  toast: {
    position: "absolute",
    bottom: 80,
    left: 16,
    right: 16,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.nav,
    borderRadius: 12,
    padding: 18,
    gap: 10,
  },
  title: { fontWeight: "700", color: colors.text },
  link: { color: colors.nav, paddingVertical: 6, fontWeight: "700" },
});
