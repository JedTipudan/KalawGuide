import React from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { Typography, Radius, Spacing } from '../../constants/tokens';

export type FeedbackVariant = 'success' | 'error' | 'info';

export interface FeedbackPopupState {
  variant: FeedbackVariant;
  title: string;
  message: string;
  bullets?: string[];
}

interface Props {
  feedback: FeedbackPopupState | null;
  onClose: () => void;
}

export function FeedbackModal({ feedback, onClose }: Props) {
  const { colors } = useTheme();
  if (!feedback) return null;

  const accent =
    feedback.variant === 'success'
      ? colors.success
      : feedback.variant === 'error'
        ? colors.danger
        : colors.primary;

  const icon =
    feedback.variant === 'success' ? '✅' : feedback.variant === 'error' ? '⚠️' : 'ℹ️';

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={[styles.iconBadge, { backgroundColor: accent + '18' }]}>
            <Text style={styles.icon}>{icon}</Text>
          </View>
          <Text style={[styles.title, { color: colors.text }]}>{feedback.title}</Text>
          <Text style={[styles.message, { color: colors.muted }]}>{feedback.message}</Text>

          {feedback.bullets && feedback.bullets.length > 0 && (
            <View style={[styles.bulletBox, { backgroundColor: accent + '12', borderColor: accent + '35' }]}>
              {feedback.bullets.map((item, idx) => (
                <Text key={idx} style={[styles.bulletText, { color: colors.text }]}>
                  • {item}
                </Text>
              ))}
            </View>
          )}

          <TouchableOpacity
            style={[styles.btn, { backgroundColor: accent }]}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close dialog"
            activeOpacity={0.85}
          >
            <Text style={[styles.btnText, { color: '#FFFFFF' }]}>OK</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.md,
  },
  iconBadge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: { fontSize: 28 },
  title: {
    fontFamily: Typography.fontFamilyBody,
    fontSize: Typography.size.h5,
    fontWeight: Typography.weight.bold,
    textAlign: 'center',
  },
  message: {
    fontFamily: Typography.fontFamilyBody,
    fontSize: Typography.size.body,
    textAlign: 'center',
    lineHeight: Typography.size.body * 1.5,
  },
  bulletBox: {
    width: '100%',
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  bulletText: {
    fontFamily: Typography.fontFamilyBody,
    fontSize: Typography.size.body,
    lineHeight: Typography.size.body * 1.4,
  },
  btn: {
    width: '100%',
    borderRadius: Radius.md,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: Spacing.xs,
  },
  btnText: {
    fontFamily: Typography.fontFamilyBody,
    fontSize: Typography.size.body,
    fontWeight: Typography.weight.bold,
  },
});
