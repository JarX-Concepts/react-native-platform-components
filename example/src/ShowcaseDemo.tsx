// ShowcaseDemo.tsx
//
// One staged screen for the README visuals and the social card
// (scripts/visuals): a travel app over a full-bleed photo, using several
// components the way an app would. Liquid Glass and glass buttons on iOS 26;
// Material 3 Expressive buttons, chips and a navigation bar on Android.
//
// It fills the whole screen, over the demo header: long-press the title, or
// press back on Android, to return to the demos.
import React, { useEffect, useState } from 'react';
import {
  BackHandler,
  Image,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native';
import {
  Button,
  Checkbox,
  ChipGroup,
  LiquidGlass,
  SegmentedControl,
  Switch,
  TabBar,
  isLiquidGlassSupported,
  type PlatformIcon,
  type TabBarItemProps,
} from 'react-native-platform-components';

const PHOTO = {
  uri: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1600',
};

const HEART_ICON: PlatformIcon = {
  ios: { type: 'sfSymbol', name: 'heart.fill' },
  android: { type: 'drawable', name: 'favorite' },
};
const SHARE_ICON: PlatformIcon = {
  ios: { type: 'sfSymbol', name: 'square.and.arrow.up' },
  android: { type: 'drawable', name: 'share' },
};

const TABS: TabBarItemProps[] = [
  {
    label: 'Explore',
    value: 'explore',
    icon: { ios: 'map', android: 'home' },
    selectedIcon: { ios: 'map.fill' },
  },
  {
    label: 'Saved',
    value: 'saved',
    icon: { ios: 'heart', android: 'favorite' },
    selectedIcon: { ios: 'heart.fill' },
  },
  {
    label: 'Trips',
    value: 'trips',
    icon: { ios: 'calendar', android: 'calendar' },
  },
  { label: 'Search', value: 'search', role: 'search' },
];

const ACTIVITIES = [
  { value: 'hike', label: 'Hiking' },
  { value: 'sunrise', label: 'Sunrise' },
  { value: 'lift', label: 'Cable car' },
];

const LENGTHS = [
  { label: 'Day', value: 'day' },
  { label: 'Weekend', value: 'weekend' },
  { label: 'Week', value: 'week' },
];

// The brand color the app applies (useNativeTheme in App.tsx) while the
// showcase is up: the sunset in the photo, seeding the Material scheme on
// Android and the tint on iOS
export const SHOWCASE_BRAND = '#C8552F';

const ios = Platform.OS === 'ios';
const TOP_INSET = ios ? 62 : 44;

export function ShowcaseDemo(props: { onExit: () => void }) {
  const { onExit } = props;
  const [tab, setTab] = useState('explore');
  const [activities, setActivities] = useState<string[]>(['hike', 'sunrise']);
  const [length, setLength] = useState('weekend');
  const [offline, setOffline] = useState(true);
  const [gear, setGear] = useState(true);
  const dark = useColorScheme() === 'dark';

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onExit();
      return true;
    });
    return () => sub.remove();
  }, [onExit]);

  return (
    <View testID="showcase" style={styles.root}>
      <StatusBar barStyle="light-content" />
      {/* Taller than the screen, so the sunlit peak rises just above the
          card and its slopes sit behind the glass, where Liquid Glass has
          detail to refract. The Material card is taller and nearly opaque,
          so on Android the peaks stay clear of it instead. */}
      <Image source={PHOTO} style={styles.photo} resizeMode="cover" />
      <View style={styles.scrim} pointerEvents="none" />

      <View style={[styles.topBar, { top: TOP_INSET }]}>
        <Button
          icon={HEART_ICON}
          variant={ios ? 'glass' : 'tonal'}
          tintColor={ios ? '#fff' : undefined}
          size="medium"
          accessibilityLabel="Save"
          onPress={() => {}}
        />
        <Button
          icon={SHARE_ICON}
          variant={ios ? 'glass' : 'tonal'}
          tintColor={ios ? '#fff' : undefined}
          size="medium"
          accessibilityLabel="Share"
          onPress={() => {}}
        />
      </View>

      <View style={styles.heading}>
        <Text
          testID="showcase-title"
          style={styles.title}
          onLongPress={onExit}
          suppressHighlighting
        >
          Seceda Ridge
        </Text>
        <Text style={styles.subtitle}>2,519 m · sea of clouds at dawn</Text>
      </View>

      <LiquidGlass
        style={styles.card}
        cornerRadius={34}
        ios={{ effect: 'regular' }}
        android={{ fallbackBackgroundColor: dark ? '#211F26F2' : '#F7F2FAF2' }}
      >
        <View style={styles.cardContent}>
          <ChipGroup
            chips={ACTIVITIES}
            selection="multiple"
            selectedValues={activities}
            onSelectionChange={setActivities}
            wrap={false}
          />
          <SegmentedControl
            segments={LENGTHS}
            selectedValue={length}
            onSelect={setLength}
          />
          <Switch
            label="Offline trail maps"
            value={offline}
            onValueChange={setOffline}
          />
          <Checkbox
            label="Add rental gear"
            checked={gear}
            onCheckedChange={(checked) => setGear(checked === true)}
          />
          <Button
            label="Plan this trip"
            // A primary button inside a card: filled on both platforms, as
            // Apple's guidance has it for iOS 26 (glass is for floating controls)
            variant="filled"
            size="large"
            onPress={() => {}}
          />
        </View>
      </LiquidGlass>

      <TabBar
        style={styles.tabBar}
        items={TABS}
        selectedValue={tab}
        onSelect={setTab}
        labelVisibility="labeled"
        barColor={isLiquidGlassSupported ? 'transparent' : undefined}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, backgroundColor: '#1b2333' },
  scrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(8, 12, 24, 0.12)',
  },
  topBar: {
    position: 'absolute',
    right: 16,
    flexDirection: 'row',
    gap: 10,
  },
  photo: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: Platform.OS === 'ios' ? '118%' : '104%',
  },
  heading: { position: 'absolute', left: 22, right: 22, top: TOP_INSET + 64 },
  title: {
    color: '#fff',
    fontSize: 44,
    fontWeight: '800',
    letterSpacing: -1,
    marginTop: 4,
    textShadowColor: 'rgba(0,0,0,0.35)',
    textShadowRadius: 12,
  },
  subtitle: {
    color: 'rgba(255,255,255,0.92)',
    fontSize: 17,
    fontWeight: '600',
    marginTop: 2,
    textShadowColor: 'rgba(0,0,0,0.35)',
    textShadowRadius: 8,
  },
  card: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: ios ? 190 : 104,
  },
  cardContent: { padding: 20, gap: ios ? 16 : 8 },
  tabBar: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
