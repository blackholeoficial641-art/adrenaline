import { DarkTheme, DefaultTheme, ThemeProvider, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useColorScheme } from 'react-native';
import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { AuthProvider } from '@/lib/auth-context';
SplashScreen.preventAutoHideAsync();
export default function RootLayout() {
  const colorScheme = useColorScheme();
  return <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}><AuthProvider><AnimatedSplashOverlay /><Stack screenOptions={{ headerShown: false }}><Stack.Screen name="(tabs)" /><Stack.Screen name="locations/[id]" /><Stack.Screen name="company/locations" /><Stack.Screen name="company/locations/[id]" /><Stack.Screen name="checkout" /><Stack.Screen name="events" /><Stack.Screen name="events/[id]" /><Stack.Screen name="shop" /><Stack.Screen name="quiz" /></Stack></AuthProvider></ThemeProvider>;
}

