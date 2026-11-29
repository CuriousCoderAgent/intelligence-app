/**
 * The iOS and Android app. It is a thin shell: one full-screen web view
 * showing the same web app as the website (see ../src), stored on the phone so
 * it opens without a connection. The shell adds what a web page cannot do:
 * the system share sheet, haptics, sign-in through the system browser,
 * Android's back button, and a second copy of the reader's progress.
 *
 * The two sides talk in small JSON messages, listed in bridge.ts.
 */
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Haptics from 'expo-haptics'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import * as WebBrowser from 'expo-web-browser'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AppState, BackHandler, KeyboardAvoidingView, Linking, Platform, Share, StyleSheet } from 'react-native'
import { SafeAreaProvider, initialWindowMetrics, useSafeAreaInsets } from 'react-native-safe-area-context'
import { WebView, type WebViewMessageEvent } from 'react-native-webview'
import { deliver, withBoot, type FromWeb, type ToWeb } from './bridge'
import { API_URL, BACKGROUND, BASE_URL, KEPT_KEYS, SIGNIN_RETURN_URL } from './config'
import { currentWeb, fetchNewerWeb, type Web } from './web'

// The splash screen stays until the web app says its first screen is drawn.
SplashScreen.preventAutoHideAsync().catch(() => {})
/** If the page never reports in, the splash screen lifts anyway after this long. */
const SPLASH_LIMIT_MS = 6000

// The library's own typing of a web view with no extra properties works out to "accepts nothing". Naming the empty set of extras corrects it.
const Page = WebView<{}>
type Page = WebView<{}>

const isKept = (key: string): key is (typeof KEPT_KEYS)[number] => (KEPT_KEYS as readonly string[]).includes(key)

export default function App() {
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <Shell />
    </SafeAreaProvider>
  )
}

function Shell() {
  const insets = useSafeAreaInsets()
  const view = useRef<Page>(null)
  const [web, setWeb] = useState<Web>()
  // Raised to start the page afresh: after "Erase this device", or if the system ended the web view.
  const [round, setRound] = useState(0)
  // The shell's copy of the web app's stored values, handed back if the web view's own storage is lost.
  const kept = useRef<Record<string, string>>({})
  const latestInsets = useRef(insets)
  latestInsets.current = insets

  const send = useCallback((message: ToWeb) => view.current?.injectJavaScript(deliver(message)), [])

  useEffect(() => {
    const limit = setTimeout(() => SplashScreen.hide(), SPLASH_LIMIT_MS)
    ;(async () => {
      const [current, pairs] = await Promise.all([currentWeb(), AsyncStorage.multiGet(KEPT_KEYS).catch(() => [])])
      for (const [key, value] of pairs) if (value != null) kept.current[key] = value
      setWeb(current)
      fetchNewerWeb(current.meta)
    })()
    return () => clearTimeout(limit)
  }, [])

  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      // The page decides: it closes an open panel, or asks to leave.
      send({ type: 'back' })
      return true
    })
    const state = AppState.addEventListener('change', (next) => send({ type: 'active', active: next === 'active' }))
    return () => {
      back.remove()
      state.remove()
    }
  }, [send])

  useEffect(() => {
    send({ type: 'insets', top: insets.top, bottom: insets.bottom })
  }, [send, insets.top, insets.bottom])

  // Rebuilt only when the page must start again, never on an ordinary redraw.
  const source = useMemo(
    () => web && { html: withBoot(web.html, kept.current, { top: latestInsets.current.top, bottom: latestInsets.current.bottom }), baseUrl: BASE_URL },
    [web, round],
  )

  const onMessage = useCallback(
    async (event: WebViewMessageEvent) => {
      let message: FromWeb
      try {
        message = JSON.parse(event.nativeEvent.data)
      } catch {
        return
      }
      switch (message.type) {
        case 'ready':
          SplashScreen.hide()
          break
        case 'share':
          // iOS takes the link separately, so apps that preview links can; Android has one text field.
          Share.share(
            Platform.OS === 'ios' ? { message: message.text, url: message.url } : { title: message.title, message: `${message.text}\n\n${message.url}` },
          ).catch(() => {})
          break
        case 'haptic':
          if (message.kind === 'success') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
          else Haptics.selectionAsync().catch(() => {})
          break
        case 'signin': {
          // Only ever our own server, and only ever back to this app.
          if (!message.url.startsWith(`${API_URL}/auth/`) || message.returnUrl !== SIGNIN_RETURN_URL) break
          let fragment = 'signin=cancelled'
          try {
            const result = await WebBrowser.openAuthSessionAsync(message.url, SIGNIN_RETURN_URL)
            if (result.type === 'success') fragment = result.url.split('#')[1] ?? 'signin=failed'
          } catch {
            fragment = 'signin=failed'
          }
          send({ type: 'signin', fragment })
          break
        }
        case 'persist':
          if (!isKept(message.key)) break
          if (message.value === null) {
            delete kept.current[message.key]
            AsyncStorage.removeItem(message.key).catch(() => {})
          } else {
            kept.current[message.key] = message.value
            AsyncStorage.setItem(message.key, message.value).catch(() => {})
          }
          break
        case 'reload':
          setRound((n) => n + 1)
          break
        case 'exit':
          BackHandler.exitApp()
          break
      }
    },
    [send],
  )

  const restart = useCallback(() => setRound((n) => n + 1), [])

  return (
    // Android no longer resizes the window for the keyboard, so make room for it here. iOS web views do it themselves.
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'android' ? 'padding' : undefined}>
      <StatusBar style="light" />
      {source && (
        <Page
          key={round}
          ref={view}
          source={source}
          originWhitelist={['*']}
          style={styles.fill}
          containerStyle={styles.fill}
          onMessage={onMessage}
          // The page never leaves: any link opens in the phone's browser instead.
          onShouldStartLoadWithRequest={(request) => {
            if (request.url.startsWith(BASE_URL) || request.url.startsWith('about:')) return true
            if (/^https?:\/\//.test(request.url)) Linking.openURL(request.url).catch(() => {})
            return false
          }}
          onError={() => SplashScreen.hide()}
          // The system may end a web view to reclaim memory; start the page again rather than show a blank screen.
          onContentProcessDidTerminate={restart}
          onRenderProcessGone={restart}
          // The page lays itself out to the pixel, so it must not be scaled or bounced. Scrolling stays on:
          // the page itself never scrolls, but iOS uses it to lift a text field clear of the keyboard.
          textZoom={100}
          setBuiltInZoomControls={false}
          bounces={false}
          overScrollMode="never"
          showsVerticalScrollIndicator={false}
          showsHorizontalScrollIndicator={false}
          contentInsetAdjustmentBehavior="never"
          automaticallyAdjustContentInsets={false}
          allowsBackForwardNavigationGestures={false}
          allowsLinkPreview={false}
          dataDetectorTypes="none"
          setSupportMultipleWindows={false}
          webviewDebuggingEnabled={__DEV__}
        />
      )}
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: BACKGROUND },
})
