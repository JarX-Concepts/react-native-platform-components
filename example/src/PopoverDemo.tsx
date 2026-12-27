// PopoverDemo.tsx
import React, { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import {
  Button,
  Popover,
  TextField,
  type PopoverArrowDirection,
} from 'react-native-platform-components';
import { ChipTabs, Divider, Row, Section, ui, useDemoColors } from './DemoUI';

type Arrow = 'any' | PopoverArrowDirection;

const ARROWS: readonly { label: string; value: Arrow }[] = [
  { label: 'Any', value: 'any' },
  { label: 'Up', value: 'up' },
  { label: 'Down', value: 'down' },
];

// While the popover is up, the app closes it (visible = false) or unmounts
// it: it goes without onDismiss
type Timer = 'off' | 'close' | 'unmount';

const TIMERS: readonly { label: string; value: Timer }[] = [
  { label: 'Off', value: 'off' },
  { label: 'Close', value: 'close' },
  { label: 'Unmount', value: 'unmount' },
];

const NOTIFICATIONS = [
  { id: 'build', title: 'Build #418 passed', detail: 'main · 2 min ago' },
  {
    id: 'review',
    title: 'Ana requested a review',
    detail: 'PR #305 · 1 h ago',
  },
  { id: 'deploy', title: 'Deploy finished', detail: 'staging · 3 h ago' },
  { id: 'comment', title: 'New comment on #309', detail: 'Popover · 5 h ago' },
  { id: 'release', title: 'v1.23.1 published', detail: 'npm · yesterday' },
  { id: 'invite', title: 'You joined Design', detail: 'team · 2 days ago' },
];

const BELL_ICON = { ios: 'bell', android: 'notifications' };

export function PopoverDemo(): React.JSX.Element {
  const colors = useDemoColors();
  const [open, setOpen] = useState(false);
  const [lastEvent, setLastEvent] = useState('(none)');
  const [dismissCount, setDismissCount] = useState(0);
  const [read, setRead] = useState<readonly string[]>([]);
  const [note, setNote] = useState('');
  const [savedNote, setSavedNote] = useState('');
  const [keepPopover, setKeepPopover] = useState(false);
  const [arrow, setArrow] = useState<Arrow>('any');
  const [timer, setTimer] = useState<Timer>('off');
  const [mounted, setMounted] = useState(true);
  const timeouts = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    const pending = timeouts.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  const toggle = () => {
    const opening = !open;
    setOpen(opening);
    setLastEvent(opening ? 'open' : 'close');
    if (!opening || timer === 'off') return;
    timeouts.current.push(
      setTimeout(() => {
        setOpen(false);
        if (timer === 'close') {
          setLastEvent('closed by the app');
          return;
        }
        setMounted(false);
        setLastEvent('unmounted by the app');
        timeouts.current.push(setTimeout(() => setMounted(true), 500));
      }, 2000)
    );
  };

  const unread = NOTIFICATIONS.length - read.length;

  // The panel: a header, a list that scrolls past the room there is, and a
  // TextField. Pressables, so taps inside go through the content's own
  // touch handling. No background: the popover's own surface shows (glass
  // on iOS 26, Material's surface on Android, the page's on the web).
  const panel = (
    <View testID="popover-panel" style={styles.panel}>
      <View style={styles.header}>
        <View>
          <Text style={[styles.title, { color: colors.text }]}>
            Notifications
          </Text>
          <Text
            testID="popover-panel-unread"
            style={[styles.detail, { color: colors.placeholder }]}
          >
            {unread} unread
          </Text>
        </View>
        <Pressable
          testID="popover-done"
          accessibilityRole="button"
          onPress={() => {
            setOpen(false);
            setLastEvent('done');
          }}
          hitSlop={8}
        >
          <Text style={[styles.link, { color: colors.link }]}>Done</Text>
        </Pressable>
      </View>
      <ScrollView testID="popover-list" nestedScrollEnabled style={styles.list}>
        {NOTIFICATIONS.map((item, index) => {
          const isRead = read.includes(item.id);
          const dotColor = isRead ? colors.card + '00' : colors.link;
          return (
            <View key={item.id}>
              {index > 0 ? <Divider /> : null}
              <Pressable
                testID={`popover-item-${item.id}`}
                accessibilityRole="button"
                accessibilityState={{ selected: isRead }}
                onPress={() => {
                  setRead((current) =>
                    current.includes(item.id) ? current : [...current, item.id]
                  );
                  setLastEvent(`read: ${item.id}`);
                }}
                style={({ pressed }) => [
                  styles.item,
                  pressed && { backgroundColor: colors.fill },
                ]}
              >
                <View style={[styles.dot, { backgroundColor: dotColor }]} />
                <View style={styles.itemText}>
                  <Text style={[styles.itemTitle, { color: colors.text }]}>
                    {item.title}
                  </Text>
                  <Text style={[styles.detail, { color: colors.placeholder }]}>
                    {item.detail}
                  </Text>
                </View>
              </Pressable>
            </View>
          );
        })}
      </ScrollView>
      <View style={styles.footer}>
        <TextField
          testID="popover-note"
          label="Note"
          placeholder="Add a note"
          value={note}
          onChangeText={setNote}
          returnKeyType="done"
          onSubmitEditing={() => {
            setSavedNote(note);
            setLastEvent(`note: ${note}`);
          }}
        />
      </View>
    </View>
  );

  const bell = (
    <Button
      testID="popover-open"
      icon={BELL_ICON}
      accessibilityLabel="Notifications"
      variant="tonal"
      onPress={toggle}
    />
  );

  return (
    <>
      <Section title="Toolbar">
        <View style={styles.toolbar}>
          <Text style={[styles.toolbarTitle, { color: colors.text }]}>
            Inbox
          </Text>
          <Text
            testID="popover-unread"
            style={[styles.detail, { color: colors.placeholder }]}
          >
            {unread} unread
          </Text>
          {mounted ? (
            <Popover
              testID="popover"
              visible={open}
              onDismiss={() => {
                setOpen(false);
                setDismissCount((count) => count + 1);
                setLastEvent('dismiss');
              }}
              content={panel}
              preferredWidth={340}
              maxHeight={480}
              permittedArrowDirections={arrow === 'any' ? undefined : [arrow]}
              adaptiveStyle={keepPopover ? 'popover' : 'sheet'}
            >
              {bell}
            </Popover>
          ) : (
            bell
          )}
        </View>
        <Divider />
        <Row label="Last event">
          <Text testID="popover-last-event" style={ui.valueText}>
            {lastEvent}
          </Text>
        </Row>
        <Divider />
        <Row label="Dismissed">
          <Text testID="popover-dismiss-count" style={ui.valueText}>
            {dismissCount}
          </Text>
        </Row>
        <Divider />
        <Row label="Note">
          <Text testID="popover-saved-note" style={ui.valueText}>
            {savedNote || '(none)'}
          </Text>
        </Row>
      </Section>

      <Section title="Controls">
        <Row label="Popover on phones">
          <Switch
            style={ui.alignEnd}
            testID="popover-keep-switch"
            value={keepPopover}
            onValueChange={setKeepPopover}
          />
        </Row>
        <Divider />
        <Row label="After 2 s">
          <ChipTabs
            testID="popover-timer"
            value={timer}
            options={TIMERS}
            onChange={setTimer}
          />
        </Row>
        <Divider />
        <Row label="Arrow">
          <ChipTabs
            testID="popover-arrow"
            value={arrow}
            options={ARROWS}
            onChange={setArrow}
          />
        </Row>
        <Divider />
        <Text style={[styles.caption, { color: colors.placeholder }]}>
          iPad: a popover with an arrow at the bell, no dimming; a tap outside
          dismisses it. iPhone and Android phones: a sheet sized to the panel,
          unless "Popover on phones" keeps the popover. Android tablets: an
          anchored Material popup.
        </Text>
      </Section>
    </>
  );
}

const styles = StyleSheet.create({
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
  },
  toolbarTitle: { flex: 1, fontSize: 20, fontWeight: '600' },
  // Shrinks to the popover's height cap: the list scrolls in what's left
  panel: { flexShrink: 1, paddingTop: 12 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  title: { fontSize: 17, fontWeight: '600' },
  link: { fontSize: 17 },
  list: { flexGrow: 0 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  itemText: { flex: 1 },
  itemTitle: { fontSize: 15 },
  detail: { fontSize: 13 },
  footer: { padding: 16 },
  caption: { padding: 12, fontSize: 13 },
});
