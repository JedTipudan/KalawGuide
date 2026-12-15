import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { BusinessVerificationStatus } from '../../types';
import { getApprovalLockInfo } from '../../services/business/businessAccess';
import { Typography, Radius, Spacing } from '../../constants/tokens';

interface Props {
  status: BusinessVerificationStatus | 'none';
  note?: string | null;
  featureName?: string;
  onGoToProfile?: () => void;
}

export function ApprovalGateCard({ status, note, featureName, onGoToProfile }: Props) {
  const { colors } = useTheme();
  const info = getApprovalLockInfo(status, note);

  const badgeColor =
    status === 'rejected' || status === 'suspended' ? colors.danger : colors.warning;

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={[styles.iconCircle, { backgroundColor: badgeColor + '18' }]}>
        <Text style={styles.icon}>🔒</Text>
      </View>

      <View style={[styles.badge, { backgroundColor: badgeColor + '20', borderColor: badgeColor + '50' }]}>
        <Text style={[styles.badgeText, { color: badgeColor }]}>{info.badge}</Text>
      </View>

      <Text style={[styles.title, { color: colors.text }]}>{info.title}</Text>

      {featureName && (
        <Text style={[styles.featureNote, { color: colors.text }]}>
          {featureName} is locked until an administrator approves your business.
        </Text>
      )}

      <Text style={[styles.message, { color: colors.muted }]}>{info.message}</Text>

      {onGoToProfile && (
        <TouchableOpacity
          style={[styles.btn, { backgroundColor: colors.primary }]}
          onPress={onGoToProfile}
          accessibilityRole="button"
          activeOpacity={0.85}
        >
          <Text style={[styles.btnText, { color: colors.onPrimary }]}>{info.actionLabel}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.md,
    maxWidth: 540,
    width: '100%',
    alignSelf: 'center',
    marginTop: Spacing.lg,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: { fontSize: 30 },
  badge: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  badgeText: {
    fontFamily: Typography.fontFamilyBody,
    fontSize: Typography.size.label,
    fontWeight: Typography.weight.bold,
  },
  title: {
    fontFamily: Typography.fontFamilyBody,
    fontSize: Typography.size.h5,
    fontWeight: Typography.weight.bold,
    textAlign: 'center',
  },
  featureNote: {
    fontFamily: Typography.fontFamilyBody,
    fontSize: Typography.size.body,
    fontWeight: Typography.weight.semiBold,
    textAlign: 'center',
  },
  message: {
    fontFamily: Typography.fontFamilyBody,
    fontSize: Typography.size.body,
    textAlign: 'center',
    lineHeight: Typography.size.body * 1.5,
  },
  btn: {
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.xl,
    paddingVertical: 12,
    marginTop: Spacing.xs,
  },
  btnText: {
    fontFamily: Typography.fontFamilyBody,
    fontSize: Typography.size.body,
    fontWeight: Typography.weight.bold,
  },
});
