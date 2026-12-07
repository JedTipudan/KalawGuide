import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Linking } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { KalawInput } from '../common/KalawInput';
import { Typography, Spacing, Radius } from '../../constants/tokens';
import { LatLng, googleMapsUrl, isShortMapsLink, nearDavaoOriental, parseCoordinates } from '../../utils/coordinates';

interface Props {
  value: LatLng | null;
  onChange: (pin: LatLng | null) => void;
}

/**
 * Admin: set a map pin exactly. Paste a Google Maps link or the coordinates Google Maps shows
 * (right-click the exact spot → click the numbers at the top to copy them), then check it on Google Maps.
 */
export function PinLocationField({ value, onChange }: Props) {
  const { colors } = useTheme();
  const [text, setText] = useState('');
  const [error, setError] = useState('');

  function onText(t: string) {
    setText(t);
    if (!t.trim()) { setError(''); return; }
    if (isShortMapsLink(t)) {
      setError('Short links hide the position. Open the link, right-click the exact spot, and copy the coordinates instead.');
      return;
    }
    const pin = parseCoordinates(t);
    if (!pin) { setError('Paste coordinates like "6.89025, 126.18020" or a full Google Maps link.'); return; }
    setError('');
    onChange(pin);
  }

  const far = value && !nearDavaoOriental(value);

  return (
    <View style={styles.wrap}>
      <Text style={[styles.label, { color: colors.text }]}>📍 Map pin</Text>
      <Text style={[styles.hint, { color: colors.muted }]}>
        In Google Maps, right-click the exact spot (on a phone: press and hold), then copy the numbers it shows. Paste them here, or paste the full Google Maps link.
      </Text>
      <KalawInput
        placeholder="6.89025, 126.18020  or  https://www.google.com/maps/…"
        value={text}
        onChangeText={onText}
        autoCorrect={false}
        error={error || undefined}
      />
      <View style={[styles.current, { backgroundColor: colors.subtle, borderColor: far ? colors.warning : colors.border }]}>
        <Text style={[styles.coords, { color: value ? colors.text : colors.muted }]} selectable>
          {value ? `${value.lat.toFixed(6)}, ${value.lng.toFixed(6)}` : 'No pin yet: this place is not shown on the map.'}
        </Text>
        {far && (
          <Text style={[styles.warn, { color: colors.warning }]}>
            ⚠ This is outside Davao Oriental. Check that latitude and longitude are not swapped.
          </Text>
        )}
        {value && (
          <View style={styles.row}>
            <TouchableOpacity
              onPress={() => Linking.openURL(googleMapsUrl(value)).catch(() => {})}
              style={[styles.btn, { borderColor: colors.primary }]}
              accessibilityRole="link"
              accessibilityLabel="Check this pin on Google Maps"
            >
              <Text style={[styles.btnText, { color: colors.primary }]}>Check on Google Maps ↗</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => { setText(''); setError(''); onChange(null); }}
              style={[styles.btn, { borderColor: colors.border }]}
              accessibilityRole="button"
              accessibilityLabel="Remove the map pin"
            >
              <Text style={[styles.btnText, { color: colors.muted }]}>Remove pin</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.sm },
  label: { fontFamily: Typography.fontFamilyBody, fontSize: Typography.size.body, fontWeight: Typography.weight.semiBold },
  hint: { fontFamily: Typography.fontFamilyBody, fontSize: Typography.size.label, lineHeight: 18 },
  current: { borderWidth: 1, borderRadius: Radius.md, padding: Spacing.md, gap: Spacing.sm },
  coords: { fontFamily: Typography.fontFamilyBody, fontSize: Typography.size.body, fontWeight: Typography.weight.semiBold },
  warn: { fontFamily: Typography.fontFamilyBody, fontSize: Typography.size.label },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  btn: { borderWidth: 1, borderRadius: Radius.md, paddingHorizontal: Spacing.md, paddingVertical: 8, minHeight: 40, justifyContent: 'center' },
  btnText: { fontFamily: Typography.fontFamilyBody, fontSize: Typography.size.label, fontWeight: Typography.weight.semiBold },
});
