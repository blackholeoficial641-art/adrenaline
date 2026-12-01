import '@/global.css';
import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#17212B', background: '#F4F6F8', backgroundElement: '#FFFFFF',
    backgroundSelected: '#E8EDF1', textSecondary: '#61717E',
    accent: '#FB5607', line: '#DCE3E8', hero: '#17232C',
  },
  dark: {
    text: '#F5F7F9', background: '#11191F', backgroundElement: '#1C2A34',
    backgroundSelected: '#263743', textSecondary: '#AAB8C2',
    accent: '#FB5607', line: '#344550', hero: '#1C2A34',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;
export const Fonts = Platform.select({
  ios: { sans: 'system-ui', serif: 'ui-serif', rounded: 'ui-rounded', mono: 'ui-monospace' },
  default: { sans: 'normal', serif: 'serif', rounded: 'normal', mono: 'monospace' },
  web: { sans: 'var(--font-display)', serif: 'var(--font-serif)', rounded: 'var(--font-rounded)', mono: 'var(--font-mono)' },
});
export const Spacing = { half: 2, one: 4, two: 8, three: 16, four: 24, five: 32, six: 64 } as const;
export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
