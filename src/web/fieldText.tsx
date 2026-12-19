// web/fieldText.tsx
//
// The text around a web field, shared by TextField and the embedded
// SelectionMenu: the label above it and the supporting / error line below.
import React from 'react';
import { Text, View, type ColorValue } from 'react-native';

import { useWebFontOverride } from './shared';

export const FIELD_ERROR_COLOR = '#B3261E';
export const FIELD_MUTED_COLOR = 'rgba(128, 128, 128, 1)';
export const FIELD_OUTLINE_COLOR = 'rgba(128, 128, 128, 0.5)';

/**
 * The React Native Text style of the field's own text: the provider's family,
 * else React Native Web's own font as before.
 */
export function useFieldTextFont(): { fontFamily: string } | null {
  const font = useWebFontOverride();
  return font ? { fontFamily: font } : null;
}

/** The label above the field, in `color` (the accent while focused or invalid). */
export function FieldLabel(props: {
  text: string | undefined;
  color: ColorValue | undefined;
  nativeID?: string;
}): React.ReactElement | null {
  const font = useFieldTextFont();
  if (!props.text) return null;
  return (
    <Text
      nativeID={props.nativeID}
      style={[{ fontSize: 13, color: props.color ?? FIELD_MUTED_COLOR }, font]}
    >
      {props.text}
    </Text>
  );
}

/**
 * The line below the field: the error message in place of the supporting
 * text, and a counter at the end. Shown while it has text, a counter or is
 * `reserved`, when it keeps one line's height while empty.
 */
export function FieldSupportingLine(props: {
  supportingText: string | undefined;
  errorText: string | undefined;
  errorColor: ColorValue | undefined;
  reserved: boolean | undefined;
  lineTestID: string | undefined;
  counter?: string;
  lineId?: string;
}): React.ReactElement | null {
  const font = useFieldTextFont();
  const { errorText, counter } = props;
  const text = errorText ?? props.supportingText;
  if (!text && !counter && !props.reserved) return null;
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <Text
        testID={props.lineTestID}
        nativeID={props.lineId}
        style={[
          {
            flex: 1,
            fontSize: 12,
            // A reserved line keeps one line's height while it's empty
            minHeight: 15,
            color: errorText
              ? (props.errorColor ?? FIELD_ERROR_COLOR)
              : FIELD_MUTED_COLOR,
          },
          font,
        ]}
      >
        {text ?? ''}
      </Text>
      {counter ? (
        <Text style={[{ fontSize: 12, color: FIELD_MUTED_COLOR }, font]}>
          {counter}
        </Text>
      ) : null}
    </View>
  );
}
