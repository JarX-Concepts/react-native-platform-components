// SearchFieldDemo.tsx
import React, { useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  SearchField,
  type PlatformIcon,
  type SearchFieldRef,
} from 'react-native-platform-components';
import { Divider, PillButton, Row, Section, ui } from './DemoUI';

// A trailing action, as search bars put a camera or microphone at the end
const CAMERA_ICON: PlatformIcon = {
  ios: { type: 'sfSymbol', name: 'camera' },
  android: { type: 'drawable', name: 'photo_camera' },
};

const TRANSACTIONS = [
  'Coffee shop',
  'Groceries',
  'Rent',
  'Train ticket',
  'Bookshop',
  'Cinema',
];

export function SearchFieldDemo(): React.JSX.Element {
  const [query, setQuery] = useState('');
  const [lastEvent, setLastEvent] = useState('(none)');
  const [submitted, setSubmitted] = useState('(none)');
  const [cancelQuery, setCancelQuery] = useState('');
  const [cancelEvent, setCancelEvent] = useState('(none)');
  const [colorsQuery, setColorsQuery] = useState('');
  const searchField = useRef<SearchFieldRef>(null);

  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return TRANSACTIONS;
    return TRANSACTIONS.filter((t) => t.toLowerCase().includes(needle));
  }, [query]);

  return (
    <>
      <Section title="Search Field">
        <View style={styles.fields}>
          <SearchField
            ref={searchField}
            testID="search-field"
            placeholder="Search transactions"
            value={query}
            onChangeText={setQuery}
            onFocus={() => setLastEvent('focus')}
            onBlur={() => setLastEvent('blur')}
            onSubmitEditing={(event) => {
              setSubmitted(event.nativeEvent.text || '(empty)');
              setLastEvent('submit');
            }}
            trailingIcon={CAMERA_ICON}
            trailingIconTestID="search-camera"
            trailingIconAccessibilityLabel="Search by photo"
            onTrailingIconPress={() => setLastEvent('camera')}
          />
        </View>
        <Divider />
        <Row label="Value">
          <Text testID="search-value" style={ui.valueText}>
            {query || '(empty)'}
          </Text>
        </Row>
        <Divider />
        <Row label="Matches">
          <Text testID="search-matches" style={ui.valueText}>
            {matches.length ? matches.join(', ') : 'No results'}
          </Text>
        </Row>
        <Divider />
        <Row label="Submitted">
          <Text testID="search-submitted" style={ui.valueText}>
            {submitted}
          </Text>
        </Row>
        <Divider />
        <Row label="Last event">
          <Text testID="search-last-event" style={ui.valueText}>
            {lastEvent}
          </Text>
        </Row>
        <Divider />
        <View style={styles.actions}>
          <PillButton
            testID="search-focus"
            label="Focus"
            onPress={() => searchField.current?.focus()}
          />
          <PillButton
            testID="search-blur"
            label="Blur"
            onPress={() => searchField.current?.blur()}
          />
          <PillButton
            testID="search-clear"
            label="Clear"
            onPress={() => searchField.current?.clear()}
          />
          <PillButton
            testID="search-set"
            label="Set 'rent'"
            onPress={() => setQuery('rent')}
          />
        </View>
      </Section>

      {/* iOS: a UISearchBar, for its Cancel button in the user's language.
          Android ignores the option: a Material search bar has no Cancel. */}
      <Section title="With Cancel Button">
        <View style={styles.fields}>
          <SearchField
            testID="search-cancel-field"
            placeholder="Search"
            value={cancelQuery}
            onChangeText={setCancelQuery}
            onFocus={() => setCancelEvent('focus')}
            onBlur={() => setCancelEvent('blur')}
            onCancel={() => setCancelEvent('cancel')}
            ios={{ showsCancelButton: 'while-editing' }}
          />
        </View>
        <Divider />
        <Row label="Value">
          <Text testID="search-cancel-value" style={ui.valueText}>
            {cancelQuery || '(empty)'}
          </Text>
        </Row>
        <Divider />
        <Row label="Last event">
          <Text testID="search-cancel-event" style={ui.valueText}>
            {cancelEvent}
          </Text>
        </Row>
      </Section>

      <Section title="Colors and States">
        <View style={styles.fields}>
          <SearchField
            testID="search-colors"
            placeholder="Custom colors"
            value={colorsQuery}
            onChangeText={setColorsQuery}
            tintColor="#E8590C"
            containerColor="rgba(232, 89, 12, 0.12)"
            textColor="#9A3412"
            placeholderTextColor="#C2410C"
          />
          <SearchField
            testID="search-disabled"
            placeholder="Search is unavailable"
            editable={false}
          />
          <SearchField
            testID="search-capped"
            placeholder="Text capped at 1.2×"
            maxFontSizeMultiplier={1.2}
          />
        </View>
      </Section>
    </>
  );
}

const styles = StyleSheet.create({
  fields: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 12,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
});
