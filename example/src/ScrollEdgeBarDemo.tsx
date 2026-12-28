// ScrollEdgeBarDemo.tsx
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  Button,
  ScrollEdgeBar,
  SegmentedControl,
  Switch,
  scrollEdgeEffectSupported,
  type ScrollEdgeBarEffectStyle,
} from 'react-native-platform-components';

import { Divider, Row, Section, ui, useDemoColors } from './DemoUI';

const SCROLL_ID = 'scroll-edge-feed';

// '' leaves the scroll view's own style
const EFFECT_STYLES: { label: string; value: string }[] = [
  { label: 'Default', value: '' },
  { label: 'Automatic', value: 'automatic' },
  { label: 'Soft', value: 'soft' },
  { label: 'Hard', value: 'hard' },
];

// Colorful rows, so the edge effect shows
const FEED = [
  '#FF6B35',
  '#F7C548',
  '#3BB273',
  '#2A9D8F',
  '#3A86FF',
  '#8338EC',
  '#FF006E',
  '#FB5607',
  '#FFBE0B',
  '#06D6A0',
  '#118AB2',
  '#EF476F',
];

// Tabs that share one header: the inactive tab is display: 'none', so its
// views leave the window, and switching re-inserts the tab's scroll view in
// the commit that hands the header its id (#320)
const TABS = [
  { label: 'Inbox', value: 'inbox', id: 'scroll-edge-tab-inbox' },
  { label: 'Archive', value: 'archive', id: 'scroll-edge-tab-archive' },
];

const HEADER_HEIGHT = 56;
const FOOTER_HEIGHT = 68;

export function ScrollEdgeBarDemo(): React.JSX.Element {
  const colors = useDemoColors();
  const [effectStyle, setEffectStyle] = useState('');
  const [hideAtRest, setHideAtRest] = useState(true);
  const [lastAction, setLastAction] = useState<string | null>(null);
  const [tab, setTab] = useState(TABS[0]!.value);
  const activeTab = TABS.find((t) => t.value === tab) ?? TABS[0]!;
  const style = (effectStyle || undefined) as
    ScrollEdgeBarEffectStyle | undefined;
  // Without the effect, the app keeps a fallback of its own
  const fallback = scrollEdgeEffectSupported
    ? undefined
    : { backgroundColor: colors.card };

  return (
    <>
      <Section title="Header and footer">
        <View style={styles.canvas}>
          {/* The content is padded to clear the bars, not inset */}
          <ScrollView
            nativeID={SCROLL_ID}
            testID="scroll-edge-feed"
            style={StyleSheet.absoluteFill}
            contentContainerStyle={styles.feed}
          >
            {FEED.map((color, index) => (
              <View
                key={color}
                style={[styles.feedRow, { backgroundColor: color }]}
              >
                <Text style={styles.feedText}>Item {index + 1}</Text>
              </View>
            ))}
          </ScrollView>

          <ScrollEdgeBar
            testID="scroll-edge-header"
            scrollViewNativeID={SCROLL_ID}
            edge="top"
            effectStyle={style}
            hideAtRest={hideAtRest}
            style={[styles.header, fallback]}
          >
            <Text style={[styles.title, { color: colors.text }]}>Inbox</Text>
            <Button
              testID="scroll-edge-compose"
              icon="square.and.pencil"
              variant="glass"
              accessibilityLabel="Compose"
              onPress={() => setLastAction('compose')}
            />
          </ScrollEdgeBar>

          <ScrollEdgeBar
            testID="scroll-edge-footer"
            scrollViewNativeID={SCROLL_ID}
            edge="bottom"
            effectStyle={style}
            hideAtRest={hideAtRest}
            style={[styles.footer, fallback]}
          >
            <Button
              testID="scroll-edge-archive"
              label="Archive"
              variant="glass"
              onPress={() => setLastAction('archive')}
            />
            <Button
              testID="scroll-edge-reply"
              label="Reply"
              variant="prominentGlass"
              onPress={() => setLastAction('reply')}
            />
          </ScrollEdgeBar>
        </View>
        <Divider />
        <Row label="Last action">
          <Text testID="scroll-edge-last-action" style={ui.valueText}>
            {lastAction ?? '(none)'}
          </Text>
        </Row>
        <Divider />
        <Row label="Edge effect">
          <Text testID="scroll-edge-supported" style={ui.valueText}>
            {scrollEdgeEffectSupported ? 'supported' : 'not supported'}
          </Text>
        </Row>
      </Section>

      <Section title="Controls">
        <Row label="Hide at rest">
          <Switch
            style={ui.alignEnd}
            testID="scroll-edge-hide-at-rest"
            value={hideAtRest}
            onValueChange={setHideAtRest}
          />
        </Row>
        <Divider />
        <View style={styles.groupRow}>
          <SegmentedControl
            testID="scroll-edge-style-picker"
            segments={EFFECT_STYLES}
            selectedValue={effectStyle}
            onSelect={(value) => setEffectStyle(value)}
          />
        </View>
      </Section>
      <Section title="Shared header over tabs">
        <View style={styles.canvas}>
          {TABS.map((t, tabIndex) => (
            <ScrollView
              key={t.value}
              nativeID={t.id}
              testID={t.id}
              style={[
                StyleSheet.absoluteFill,
                t.value !== tab && styles.hidden,
              ]}
              contentContainerStyle={styles.feed}
            >
              {FEED.map((color, index) => (
                <View
                  key={color}
                  style={[
                    styles.feedRow,
                    {
                      backgroundColor:
                        FEED[(index + tabIndex * 5) % FEED.length],
                    },
                  ]}
                >
                  <Text style={styles.feedText}>
                    {t.label} {index + 1}
                  </Text>
                </View>
              ))}
            </ScrollView>
          ))}

          <ScrollEdgeBar
            testID="scroll-edge-tab-header"
            scrollViewNativeID={activeTab.id}
            edge="top"
            effectStyle={style}
            style={[styles.header, fallback]}
          >
            <Text style={[styles.title, { color: colors.text }]}>
              {activeTab.label}
            </Text>
          </ScrollEdgeBar>
        </View>
        <Divider />
        <View style={styles.groupRow}>
          <SegmentedControl
            testID="scroll-edge-tab-picker"
            segments={TABS}
            selectedValue={tab}
            onSelect={(value) => setTab(value)}
          />
        </View>
      </Section>
    </>
  );
}

const styles = StyleSheet.create({
  canvas: {
    height: 420,
    overflow: 'hidden',
  },
  feed: {
    paddingTop: HEADER_HEIGHT + 8,
    paddingBottom: FOOTER_HEIGHT + 8,
    paddingHorizontal: 16,
    gap: 10,
  },
  feedRow: {
    height: 64,
    borderRadius: 12,
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  feedText: {
    color: 'white',
    fontSize: 17,
    fontWeight: '600',
  },
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: HEADER_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: FOOTER_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 12,
    paddingHorizontal: 16,
  },
  hidden: {
    display: 'none',
  },
  groupRow: {
    paddingVertical: 8,
  },
});
