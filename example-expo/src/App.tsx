import React, { useState } from 'react';
import {
  ImageBackground,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import {
  DatePicker,
  SelectionMenu,
  ContextMenu,
  FloatingActionButton,
  NavigationRail,
  ProgressIndicator,
  SegmentedControl,
  LiquidGlass,
  isLiquidGlassSupported,
} from 'react-native-platform-components';

type Tab =
  | 'datePicker'
  | 'selectionMenu'
  | 'contextMenu'
  | 'segmented'
  | 'liquidGlass'
  | 'fab'
  | 'rail'
  | 'progress';

const TAB_LABELS: Record<Tab, string> = {
  datePicker: 'DatePicker',
  selectionMenu: 'SelectionMenu',
  contextMenu: 'ContextMenu',
  segmented: 'SegmentedControl',
  liquidGlass: 'LiquidGlass',
  fab: 'FAB',
  rail: 'NavigationRail',
  progress: 'Progress',
};

export default function App() {
  const [tab, setTab] = useState<Tab>('datePicker');

  return (
    <ScrollView style={styles.container}>
      <StatusBar style="auto" />
      <Text style={styles.title}>Platform Components</Text>
      <Text style={styles.subtitle}>Expo Dev Client Example</Text>

      <View style={styles.tabs}>
        {(
          [
            'datePicker',
            'selectionMenu',
            'contextMenu',
            'segmented',
            'liquidGlass',
            'fab',
            'rail',
            'progress',
          ] as const
        ).map((t) => (
          <Pressable
            key={t}
            onPress={() => setTab(t)}
            style={[styles.tab, tab === t && styles.tabActive]}
          >
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
              {TAB_LABELS[t]}
            </Text>
          </Pressable>
        ))}
      </View>

      {tab === 'datePicker' && <DatePickerDemo />}
      {tab === 'selectionMenu' && <SelectionMenuDemo />}
      {tab === 'contextMenu' && <ContextMenuDemo />}
      {tab === 'segmented' && <SegmentedControlDemo />}
      {tab === 'liquidGlass' && <LiquidGlassDemo />}
      {tab === 'fab' && <FloatingActionButtonDemo />}
      {tab === 'rail' && <NavigationRailDemo />}
      {tab === 'progress' && <ProgressIndicatorDemo />}

      <Text style={styles.footer}>react-native-platform-components</Text>
    </ScrollView>
  );
}

function DatePickerDemo() {
  const [date, setDate] = useState<Date | null>(null);
  const [showModal, setShowModal] = useState(false);

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Modal DatePicker</Text>
      <View style={styles.card}>
        <Pressable style={styles.button} onPress={() => setShowModal(true)}>
          <Text style={styles.buttonText}>Open DatePicker</Text>
        </Pressable>
        <Text style={styles.value}>
          {date ? date.toLocaleDateString() : 'No date selected'}
        </Text>
      </View>

      <DatePicker
        date={date}
        visible={showModal}
        presentation="modal"
        mode="date"
        onConfirm={(d) => {
          setDate(d);
          setShowModal(false);
        }}
        onClosed={() => setShowModal(false)}
        ios={{ preferredStyle: 'inline' }}
        android={{ material: 'system' }}
      />

      <Text style={styles.sectionTitle}>Embedded DatePicker</Text>
      <View style={styles.card}>
        <DatePicker
          date={date}
          presentation="embedded"
          mode="date"
          onConfirm={(d) => setDate(d)}
          ios={{ preferredStyle: 'inline' }}
          android={{ material: 'system' }}
        />
      </View>
    </View>
  );
}

function SelectionMenuDemo() {
  const [selected, setSelected] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);

  const options = [
    { label: 'Apple', data: 'apple' },
    { label: 'Banana', data: 'banana' },
    { label: 'Cherry', data: 'cherry' },
    { label: 'Date', data: 'date' },
    { label: 'Elderberry', data: 'elderberry' },
  ];

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Modal SelectionMenu</Text>
      <View style={styles.card}>
        <Pressable style={styles.button} onPress={() => setShowModal(true)}>
          <Text style={styles.buttonText}>Open Menu</Text>
        </Pressable>
        <Text style={styles.value}>
          {selected ? `Selected: ${selected}` : 'Nothing selected'}
        </Text>
      </View>

      <SelectionMenu
        options={options}
        selected={selected}
        visible={showModal}
        onSelect={(data) => {
          setSelected(data);
          setShowModal(false);
        }}
        onRequestClose={() => setShowModal(false)}
      />

      <Text style={styles.sectionTitle}>Embedded SelectionMenu</Text>
      <View style={styles.card}>
        <SelectionMenu
          options={options}
          selected={selected}
          presentation="embedded"
          placeholder="Select a fruit"
          onSelect={(data) => setSelected(data)}
          android={{ material: 'm3' }}
        />
      </View>
    </View>
  );
}

function ContextMenuDemo() {
  const [lastAction, setLastAction] = useState<string | null>(null);

  const actions = [
    {
      id: 'copy',
      title: 'Copy',
      image: Platform.OS === 'ios' ? 'doc.on.doc' : 'content_copy',
    },
    {
      id: 'share',
      title: 'Share',
      image: Platform.OS === 'ios' ? 'square.and.arrow.up' : 'share',
    },
    {
      id: 'edit',
      title: 'Edit',
      image: Platform.OS === 'ios' ? 'pencil' : 'edit',
    },
    {
      id: 'delete',
      title: 'Delete',
      image: Platform.OS === 'ios' ? 'trash' : 'delete',
      attributes: { destructive: true },
    },
  ];

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Long-Press Context Menu</Text>
      <View style={styles.card}>
        <ContextMenu
          title="Actions"
          actions={actions}
          onPressAction={(id, title) => setLastAction(title)}
        >
          <View style={styles.contextTarget}>
            <Text style={styles.contextTargetText}>Long-press me</Text>
          </View>
        </ContextMenu>
        <Text style={styles.value}>
          {lastAction ? `Last action: ${lastAction}` : 'No action selected'}
        </Text>
      </View>

      <Text style={styles.sectionTitle}>Tap Context Menu</Text>
      <View style={styles.card}>
        <ContextMenu
          title="Quick Actions"
          actions={actions}
          trigger="tap"
          onPressAction={(id, title) => setLastAction(title)}
        >
          <View style={[styles.contextTarget, styles.contextTargetTap]}>
            <Text style={styles.contextTargetText}>Tap me</Text>
          </View>
        </ContextMenu>
      </View>
    </View>
  );
}

function SegmentedControlDemo() {
  const [selected, setSelected] = useState('day');
  const [unread, setUnread] = useState(3);

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Segmented Control</Text>
      <View style={styles.card}>
        <SegmentedControl
          segments={[
            { label: 'Day', value: 'day' },
            {
              label: 'Find',
              value: 'find',
              icon: { ios: 'magnifyingglass', android: 'search' },
            },
            {
              label: 'Inbox',
              value: 'inbox',
              badge: unread > 0 ? unread : undefined,
            },
            { label: 'Year', value: 'year', disabled: true },
          ]}
          selectedValue={selected}
          onSelect={(value) => {
            setSelected(value);
            if (value === 'inbox') setUnread(0);
          }}
        />
        <Text style={[styles.value, styles.segmentedValue]}>
          Selected: {selected}
        </Text>
      </View>
    </View>
  );
}

const GLASS_BACKGROUND = {
  uri: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800',
};

function LiquidGlassDemo() {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Liquid Glass</Text>
      <View style={[styles.card, styles.glassCard]}>
        <ImageBackground
          source={GLASS_BACKGROUND}
          style={styles.glassBackground}
        >
          <LiquidGlass
            style={styles.glass}
            cornerRadius={20}
            ios={{ effect: 'regular', interactive: true }}
            android={{ fallbackBackgroundColor: 'rgba(255, 255, 255, 0.6)' }}
          >
            <Text style={styles.glassTitle}>Liquid Glass</Text>
            <Text style={styles.glassText}>
              {isLiquidGlassSupported
                ? 'iOS 26+ glass effect'
                : Platform.OS === 'ios'
                  ? `iOS ${Platform.Version} (requires iOS 26+)`
                  : 'Not available on Android'}
            </Text>
          </LiquidGlass>
        </ImageBackground>
      </View>
    </View>
  );
}

function FloatingActionButtonDemo() {
  const [extended, setExtended] = useState(true);
  const [presses, setPresses] = useState(0);

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Floating Action Button</Text>
      <View style={[styles.card, styles.fabCanvas]}>
        <Pressable
          style={styles.button}
          onPress={() => setExtended((value) => !value)}
        >
          <Text style={styles.buttonText}>
            {extended ? 'Shrink' : 'Extend'}
          </Text>
        </Pressable>
        <Text style={styles.value}>Pressed {presses} times</Text>
        <FloatingActionButton
          icon={{ type: 'image', source: require('../assets/plus.png') }}
          label="New"
          extended={extended}
          onPress={() => setPresses((count) => count + 1)}
          style={styles.fab}
        />
      </View>
    </View>
  );
}

function ProgressIndicatorDemo() {
  const [progress, setProgress] = useState(0.3);

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Progress Indicator</Text>
      <View style={styles.card}>
        <ProgressIndicator progress={progress} accessibilityLabel="Upload" />
        <ProgressIndicator
          style={styles.progressGap}
          progress={progress}
          segments={4}
          android={{ wavy: true }}
          accessibilityLabel="Steps"
        />
        <View style={styles.progressRow}>
          <ProgressIndicator variant="circular" accessibilityLabel="Loading" />
          <ProgressIndicator
            variant="circular"
            progress={progress}
            accessibilityLabel="Download"
          />
          <ProgressIndicator variant="loading" accessibilityLabel="Waiting" />
        </View>
        <Pressable
          style={styles.button}
          onPress={() => setProgress((value) => (value >= 1 ? 0 : value + 0.1))}
        >
          <Text style={styles.buttonText}>Advance</Text>
        </Pressable>
      </View>
    </View>
  );
}

function NavigationRailDemo() {
  const [selected, setSelected] = useState('home');

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Navigation Rail</Text>
      <View style={[styles.card, styles.railCard]}>
        <NavigationRail
          items={[
            {
              label: 'Home',
              value: 'home',
              icon: { ios: 'house', android: 'home' },
            },
            {
              label: 'Search',
              value: 'search',
              icon: { ios: 'magnifyingglass', android: 'search' },
            },
            {
              label: 'Inbox',
              value: 'inbox',
              icon: { ios: 'bell', android: 'notifications' },
              badge: 2,
            },
          ]}
          selectedValue={selected}
          onSelect={setSelected}
        />
        <Text style={[styles.value, styles.railContent]}>{selected}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  segmentedValue: { marginTop: 12 },
  glassCard: { padding: 0, overflow: 'hidden' },
  glassBackground: {
    height: 240,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glass: {
    width: 240,
    paddingVertical: 24,
    paddingHorizontal: 16,
    alignItems: 'center',
    // Before iOS 26 there's no glass: a translucent card instead (Android
    // uses android.fallbackBackgroundColor)
    backgroundColor:
      Platform.OS === 'ios' && !isLiquidGlassSupported
        ? 'rgba(255, 255, 255, 0.6)'
        : undefined,
  },
  glassTitle: { fontSize: 20, fontWeight: '600', color: '#111' },
  glassText: { fontSize: 14, color: '#333', marginTop: 4 },
  progressGap: { marginTop: 16 },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    marginVertical: 16,
  },
  container: {
    flex: 1,
    paddingTop: 60,
    paddingHorizontal: 20,
    backgroundColor: '#f5f5f5',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    textAlign: 'center',
    color: '#333',
  },
  subtitle: {
    fontSize: 14,
    textAlign: 'center',
    color: '#666',
    marginBottom: 16,
  },
  tabs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 16,
  },
  tab: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#e0e0e0',
  },
  tabActive: {
    backgroundColor: '#007AFF',
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#666',
  },
  tabTextActive: {
    color: '#fff',
  },
  section: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#888',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
    marginLeft: 4,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  button: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 12,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  value: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
  contextTarget: {
    backgroundColor: '#E8F4FD',
    padding: 24,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 12,
  },
  contextTargetTap: {
    backgroundColor: '#FFF3E0',
  },
  contextTargetText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
  },
  fabCanvas: {
    height: 220,
  },
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 16,
  },
  railCard: {
    height: 320,
    flexDirection: 'row',
    padding: 0,
    overflow: 'hidden',
  },
  railContent: {
    flex: 1,
    alignSelf: 'center',
  },
  footer: {
    textAlign: 'center',
    color: '#999',
    fontSize: 12,
    marginTop: 8,
    marginBottom: 32,
  },
});
