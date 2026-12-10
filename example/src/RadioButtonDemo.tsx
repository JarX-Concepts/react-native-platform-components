// RadioButtonDemo.tsx
//
// The three screens of issue #214, where the options of one choice are
// spread out with other content between them.
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  Button,
  RadioButton,
  RadioButtonGroup,
} from 'react-native-platform-components';
import { Divider, Row, Section, ui, useDemoColors } from './DemoUI';

type Card = { id: string; label: string; expires: string };

const FIRST_CARDS: Card[] = [
  { id: 'visa', label: 'Visa •••• 4242', expires: 'Expires 08/28' },
  { id: 'mastercard', label: 'Mastercard •••• 5100', expires: 'Expires 01/27' },
];
const NEW_CARD: Card = {
  id: 'amex',
  label: 'Amex •••• 1005',
  expires: 'Expires 11/29',
};

const PAYMENT_LABELS: Record<string, string> = {
  account: 'Account',
  proceeds: 'Proceeds from sale',
};

type Payee = { id: string; name: string; bank: string; account: string };

const FIRST_PAYEES: Payee[] = [
  {
    id: 'alex',
    name: 'Alex Morgan',
    bank: 'First National Bank',
    account: 'Checking •••• 2291',
  },
  {
    id: 'sam',
    name: 'Sam Rivera',
    bank: 'Harbor Credit Union',
    account: 'Savings •••• 7310',
  },
  {
    id: 'jordan',
    name: 'Jordan Lee',
    bank: 'Summit Bank',
    account: 'Checking •••• 0458',
  },
];

// A card header: larger and heavier than a row's label
const PAYEE_LABEL = { fontSize: 20, fontWeight: '600' } as const;

const SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'priceLow', label: 'Price: low to high' },
  { value: 'priceHigh', label: 'Price: high to low' },
  { value: 'distance', label: 'Distance' },
];

export function RadioButtonDemo(): React.JSX.Element {
  const colors = useDemoColors();
  const [lastEvent, setLastEvent] = useState('(none)');

  // Payment picker: cards, "Add card", then the other sources
  const [cards, setCards] = useState(FIRST_CARDS);
  const [payment, setPayment] = useState<string | null>('visa');
  const paymentLabel =
    cards.find((card) => card.id === payment)?.label ??
    (payment ? PAYMENT_LABELS[payment] : undefined) ??
    'None';

  // Payee cards, the radio button as each card's header
  const [payees, setPayees] = useState(FIRST_PAYEES);
  const [payee, setPayee] = useState<string | null>(null);

  // Filter sheet, the controls at the trailing edge
  const [sort, setSort] = useState('newest');

  // A radio button whose parent never takes the pick: it goes back
  const [ignored, setIgnored] = useState(0);
  const [standalone, setStandalone] = useState(false);

  return (
    <>
      <Section title="Payment method (scattered options)">
        <RadioButtonGroup
          testID="rb-payment"
          accessibilityLabel="Payment method"
          value={payment}
          onValueChange={(value) => {
            setPayment(value);
            setLastEvent(`payment: ${value}`);
          }}
        >
          <View style={styles.content}>
            {cards.map((card) => (
              <RadioButton
                key={card.id}
                testID={`rb-pay-${card.id}`}
                value={card.id}
                label={card.label}
                description={card.expires}
                haptics="selection"
              />
            ))}
            <View style={styles.addCard}>
              <Button
                testID="rb-add-card"
                label="Add card"
                variant="tonal"
                size="small"
                disabled={cards.includes(NEW_CARD)}
                onPress={() => setCards((current) => [...current, NEW_CARD])}
              />
            </View>
          </View>
          <Divider />
          <View style={styles.content}>
            <RadioButton
              testID="rb-pay-account"
              value="account"
              label="Account"
              description="Not enough funds available."
              disabled
            />
            <RadioButton
              testID="rb-pay-proceeds"
              value="proceeds"
              label="Proceeds from sale"
              description="Funds from the sale arrive in 2–3 business days."
              haptics="selection"
            />
          </View>
        </RadioButtonGroup>
        <Divider />
        <Row label="Pay with">
          <Text testID="rb-payment-value" style={ui.valueText}>
            {paymentLabel}
          </Text>
        </Row>
      </Section>

      <Section title="Payees (radio button as a card header)">
        <RadioButtonGroup
          testID="rb-payees"
          accessibilityLabel="Payee"
          value={payee}
          onValueChange={(value) => {
            setPayee(value);
            setLastEvent(`payee: ${value}`);
          }}
          style={styles.payees}
        >
          {payees.map((p) => (
            <View
              key={p.id}
              style={[
                styles.payeeCard,
                {
                  borderColor: payee === p.id ? colors.text : colors.border,
                },
              ]}
            >
              <RadioButton
                testID={`rb-payee-${p.id}`}
                value={p.id}
                label={p.name}
                labelStyle={PAYEE_LABEL}
              />
              <Text style={[styles.payeeDetail, { color: colors.text }]}>
                {p.bank}
              </Text>
              <Text style={[styles.payeeDetail, { color: colors.text }]}>
                {p.account}
              </Text>
              <View style={styles.payeeActions}>
                <Button
                  testID={`rb-payee-${p.id}-delete`}
                  label="Delete"
                  variant="text"
                  size="small"
                  onPress={() => {
                    setPayees((current) =>
                      current.filter((other) => other.id !== p.id)
                    );
                    if (payee === p.id) setPayee(null);
                    setLastEvent(`deleted: ${p.id}`);
                  }}
                />
              </View>
            </View>
          ))}
        </RadioButtonGroup>
        <Divider />
        <Row label="Pay to">
          <Text testID="rb-payee-value" style={ui.valueText}>
            {payees.find((p) => p.id === payee)?.name ?? 'None'}
          </Text>
        </Row>
      </Section>

      <Section title="Sort by (control at the trailing edge)">
        <RadioButtonGroup
          testID="rb-sort"
          accessibilityLabel="Sort by"
          value={sort}
          onValueChange={(value) => {
            setSort(value);
            setLastEvent(`sort: ${value}`);
          }}
          style={styles.content}
        >
          {SORTS.map((option) => (
            <RadioButton
              key={option.value}
              testID={`rb-sort-${option.value}`}
              value={option.value}
              label={option.label}
              controlPosition="trailing"
            />
          ))}
        </RadioButtonGroup>
        <Divider />
        <Row label="Sort">
          <Text testID="rb-sort-value" style={ui.valueText}>
            {SORTS.find((option) => option.value === sort)?.label}
          </Text>
        </Row>
      </Section>

      <Section title="Without a group">
        <View style={styles.content}>
          <RadioButton
            testID="rb-standalone"
            label="Remember this choice"
            selected={standalone}
            onSelect={() => {
              setStandalone(true);
              setLastEvent('standalone: selected');
            }}
          />
          <RadioButton
            testID="rb-locked"
            label="Controlled: the parent ignores picks"
            selected={false}
            onSelect={() => setIgnored((count) => count + 1)}
          />
          <RadioButton
            testID="rb-disabled-selected"
            label="Disabled and selected"
            selected
            disabled
          />
          <RadioButton testID="rb-error" label="Error look" selected error />
          <RadioButton
            testID="rb-color"
            label="Custom color"
            selected
            color="#2E7D32"
          />
        </View>
        <Divider />
        <Row label="Ignored">
          <Text testID="rb-locked-value" style={ui.valueText}>
            {ignored}
          </Text>
        </Row>
        <Divider />
        <Row label="Last event">
          <Text testID="rb-last-event" style={ui.valueText}>
            {lastEvent}
          </Text>
        </Row>
      </Section>
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 14, paddingVertical: 4 },
  addCard: { alignItems: 'flex-start', paddingVertical: 8 },
  payees: { padding: 10, gap: 10 },
  payeeCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  payeeDetail: { fontSize: 14, opacity: 0.7 },
  payeeActions: { alignItems: 'flex-end' },
});
