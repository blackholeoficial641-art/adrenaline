import {
  Tabs, TabList, TabTrigger, TabSlot, TabTriggerSlotProps, TabListProps,
} from 'expo-router/ui';
import { Pressable, useColorScheme, View, StyleSheet } from 'react-native';

import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';
import { Colors, MaxContentWidth, Spacing } from '@/constants/theme';

export default function AppTabs() {
  return (
    <Tabs>
      <TabSlot style={{ height: '100%' }} />
      <TabList asChild>
        <CustomTabList>
          <TabTrigger name="home" href="/" asChild><TabButton>Início</TabButton></TabTrigger>
          <TabTrigger name="explore" href="/explore" asChild><TabButton>Esportes</TabButton></TabTrigger>
          <TabTrigger name="locations" href="/locations" asChild><TabButton>Locais</TabButton></TabTrigger>
          <TabTrigger name="profile" href="/profile" asChild><TabButton>Perfil</TabButton></TabTrigger>
        </CustomTabList>
      </TabList>
    </Tabs>
  );
}

export function TabButton({ children, isFocused, ...props }: TabTriggerSlotProps) {
  return (
    <Pressable {...props} accessibilityRole="tab" accessibilityState={{ selected: isFocused }} style={({ pressed }) => pressed && styles.pressed}>
      <ThemedView type={isFocused ? 'backgroundSelected' : 'backgroundElement'} style={styles.tabButtonView}>
        <ThemedText type="small" themeColor={isFocused ? 'text' : 'textSecondary'}>{children}</ThemedText>
      </ThemedView>
    </Pressable>
  );
}

export function CustomTabList(props: TabListProps) {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'unspecified' || !scheme ? 'light' : scheme];
  return (
    <View {...props} style={[styles.tabListContainer, props.style]}>
      <ThemedView type="backgroundElement" style={styles.innerContainer}>
        <ThemedText accessibilityRole="header" type="smallBold" style={styles.brandText}>
          ADRENALINE<ThemedText style={{ color: colors.accent }}>.</ThemedText>
        </ThemedText>
        {props.children}
        <ThemedText type="small" style={styles.tagline}>Descubra • Explore • Supere</ThemedText>
      </ThemedView>
    </View>
  );
}

const styles = StyleSheet.create({
  tabListContainer: { position: 'absolute', width: '100%', padding: Spacing.three, justifyContent: 'center', alignItems: 'center', flexDirection: 'row' },
  innerContainer: { paddingVertical: Spacing.two, paddingHorizontal: Spacing.four, borderRadius: Spacing.five, flexDirection: 'row', alignItems: 'center', flexGrow: 1, gap: Spacing.two, maxWidth: MaxContentWidth },
  brandText: { marginRight: 'auto', letterSpacing: 1, fontWeight: '900' },
  tagline: { marginLeft: 'auto', paddingLeft: Spacing.two, color: '#AAB8C2' },
  pressed: { opacity: 0.7 },
  tabButtonView: { paddingVertical: Spacing.one, paddingHorizontal: Spacing.three, borderRadius: Spacing.three },
});


