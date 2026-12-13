import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
  Image,
  Linking,
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { WebView, type WebViewNavigation } from "react-native-webview";

const HOME_URL = "https://teklrn.com/social";
const INTERNAL_HOSTS = ["teklrn.com", "www.teklrn.com", "teklrn.ai", "www.teklrn.ai"];
const BG = "#0b0b0d";
const BORDER = "rgba(255,255,255,0.12)";
const BLUE = "#3b82f6";

function isInternal(url: string): boolean {
  try {
    return INTERNAL_HOSTS.includes(new URL(url).hostname);
  } catch {
    return false;
  }
}

export default function App() {
  const webViewRef = useRef<WebView>(null);
  const currentUrlRef = useRef(HOME_URL);
  const progressRef = useRef(0);
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(0);
  const [failed, setFailed] = useState(false);

  const reload = useCallback(() => {
    setFailed(false);
    setLoading(true);
    webViewRef.current?.reload();
  }, []);

  useEffect(() => {
    if (Platform.OS !== "android") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (currentUrlRef.current !== HOME_URL) {
        webViewRef.current?.goBack();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    const sub = Linking.addEventListener("url", ({ url }) => {
      if (url && isInternal(url)) {
        currentUrlRef.current = url;
        webViewRef.current?.injectJavaScript(`window.location.href = ${JSON.stringify(url)}; true;`);
      }
    });
    return () => sub.remove();
  }, []);

  const onShouldStartLoad = useCallback((request: { url: string }) => {
    const { url } = request;
    if (url.startsWith("about:") || url.startsWith("data:") || url.startsWith("blob:")) {
      return true;
    }
    if (isInternal(url)) {
      currentUrlRef.current = url;
      return true;
    }
    if (/^(https?|mailto|tel):/i.test(url)) {
      Linking.openURL(url).catch(() => undefined);
      return false;
    }
    return false;
  }, []);

  const onNavigationStateChange = useCallback((nav: WebViewNavigation) => {
    currentUrlRef.current = nav.url;
    setProgress(nav.loading ? Math.max(progressRef.current, 0.15) : 1);
    if (!nav.loading) {
      setLoading(false);
      setFailed(false);
    }
  }, []);

  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);

  const onError = useCallback(() => {
    const url = currentUrlRef.current;
    if (url === HOME_URL || url.includes("/social")) {
      setFailed(true);
      setLoading(false);
    }
  }, []);

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar style="light" backgroundColor={BG} />
      {!failed && progress > 0 && progress < 1 ? (
        <View style={styles.progressTrack}>
          <View style={[styles.progressBar, { width: `${Math.round(progress * 100)}%` }]} />
        </View>
      ) : null}

      {failed ? (
        <View style={styles.errorWrap}>
          <Image source={require("./assets/icon.png")} style={styles.errorLogo} resizeMode="contain" />
          <Text style={styles.errorTitle}>No connection</Text>
          <Text style={styles.errorText}>
            Teklrn Social could not load. Check your connection and try again.
          </Text>
          <Pressable style={styles.primaryBtn} onPress={reload}>
            <Text style={styles.primaryBtnText}>Try again</Text>
          </Pressable>
          <Pressable
            style={styles.secondaryBtn}
            onPress={() => Linking.openURL(HOME_URL).catch(() => undefined)}
          >
            <Text style={styles.secondaryBtnText}>Open in browser</Text>
          </Pressable>
        </View>
      ) : (
        <WebView
          ref={webViewRef}
          source={{ uri: HOME_URL }}
          style={styles.webview}
          originWhitelist={["*"]}
          javaScriptEnabled
          domStorageEnabled
          cacheEnabled
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          allowsBackForwardNavigationGestures
          setSupportMultipleWindows={false}
          onShouldStartLoadWithRequest={onShouldStartLoad}
          onNavigationStateChange={onNavigationStateChange}
          onLoadProgress={({ nativeEvent }) => setProgress(nativeEvent.progress)}
          onError={onError}
          onHttpError={onError}
        />
      )}

      {loading && !failed ? (
        <View style={styles.splash} pointerEvents="none">
          <Image source={require("./assets/icon.png")} style={styles.splashLogo} resizeMode="contain" />
          <ActivityIndicator color={BLUE} size="large" style={styles.spinner} />
          <Text style={styles.splashText}>Teklrn Social</Text>
        </View>
      ) : null}

      <View style={styles.footerBar}>
        <Pressable
          style={styles.footerBtn}
          onPress={() => webViewRef.current?.goBack()}
          hitSlop={8}
        >
          <Text style={styles.footerBtnText}>‹</Text>
        </Pressable>
        <Pressable style={styles.footerBtn} onPress={reload} hitSlop={8}>
          <Text style={styles.footerBtnSmall}>↻</Text>
        </Pressable>
        <Pressable
          style={styles.footerBtn}
          onPress={() => Linking.openURL(HOME_URL).catch(() => undefined)}
          hitSlop={8}
        >
          <Text style={styles.footerBtnSmall}>⧉</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  webview: { flex: 1, backgroundColor: BG },
  progressTrack: { height: 2, backgroundColor: "transparent" },
  progressBar: { height: 2, backgroundColor: BLUE },
  splash: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: BG,
    alignItems: "center",
    justifyContent: "center",
    paddingBottom: 56,
  },
  splashLogo: { width: 112, height: 112, borderRadius: 56 },
  spinner: { marginTop: 24 },
  splashText: { color: "#9ca3af", fontSize: 15, marginTop: 14, letterSpacing: 0.3 },
  errorWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    backgroundColor: BG,
  },
  errorLogo: { width: 96, height: 96, borderRadius: 48, marginBottom: 24 },
  errorTitle: { color: "#fff", fontSize: 22, fontWeight: "700", marginBottom: 10 },
  errorText: { color: "#9ca3af", fontSize: 15, lineHeight: 21, textAlign: "center", marginBottom: 28 },
  primaryBtn: {
    backgroundColor: BLUE,
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 36,
    minWidth: 180,
    alignItems: "center",
    marginBottom: 12,
  },
  primaryBtnText: { color: "#fff", fontSize: 16, fontWeight: "600" },
  secondaryBtn: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    paddingVertical: 13,
    paddingHorizontal: 36,
    minWidth: 180,
    alignItems: "center",
  },
  secondaryBtnText: { color: "#e5e7eb", fontSize: 16, fontWeight: "600" },
  footerBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    backgroundColor: BG,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: BORDER,
    paddingVertical: 6,
  },
  footerBtn: { paddingHorizontal: 28, paddingVertical: 4, alignItems: "center" },
  footerBtnText: { color: "#e5e7eb", fontSize: 30, lineHeight: 34 },
  footerBtnSmall: { color: "#e5e7eb", fontSize: 22, lineHeight: 28 },
});
