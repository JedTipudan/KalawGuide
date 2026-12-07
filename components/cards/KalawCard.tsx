import React from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  ViewStyle,
  ImageSourcePropType,
} from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { Typography, Spacing, Radius, Shadows } from '../../constants/tokens';
import { PressableScale } from '../motion/PressableScale';

interface Props {
  title: string;
  subtitle?: string;
  imageUrl?: string;
  /** Bundled or remote image; takes priority over imageUrl. */
  image?: ImageSourcePropType;
  badge?: string;
  badgeColor?: string;
  onPress?: () => void;
  style?: ViewStyle;
  /** Photo height; defaults to 160. */
  imageHeight?: number;
  /** Stretch to the parent's height (equal-height cards in a grid row). */
  fill?: boolean;
  children?: React.ReactNode;
}

export function KalawCard({
  title,
  subtitle,
  imageUrl,
  image,
  badge,
  badgeColor,
  onPress,
  style,
  imageHeight,
  fill,
  children,
}: Props) {
  const { colors, isDark } = useTheme();
  const shadow = isDark ? Shadows.dark.sm : Shadows.light.sm;

  const content = (
    <View
      style={[
        styles.card,
        fill && { flex: 1 },
        { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, ...shadow },
        style,
      ]}
    >
      {(image || imageUrl) && (
        <Image
          source={image ?? { uri: imageUrl }}
          style={[styles.image, imageHeight ? { height: imageHeight } : null]}
          resizeMode="cover"
        />
      )}
      <View style={styles.body}>
        <View style={styles.header}>
          <Text
            style={[styles.title, { color: colors.text }]}
            numberOfLines={2}
          >
            {title}
          </Text>
          {badge && (
            <View
              style={[
                styles.badge,
                { backgroundColor: badgeColor ?? colors.subtle },
              ]}
            >
              <Text style={[styles.badgeText, { color: colors.text }]}>
                {badge}
              </Text>
            </View>
          )}
        </View>
        {subtitle && (
          <Text
            style={[styles.subtitle, { color: colors.muted }]}
            numberOfLines={2}
          >
            {subtitle}
          </Text>
        )}
        {children}
      </View>
    </View>
  );

  if (onPress) {
    return (
      <PressableScale
        onPress={onPress}
        pressedScale={0.98}
        outerStyle={fill ? { flex: 1 } : undefined}
        style={fill ? { flex: 1 } : undefined}
        accessibilityRole="button"
        accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
      >
        {content}
      </PressableScale>
    );
  }

  return content;
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.md,
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: 160,
  },
  body: {
    padding: Spacing.base,
    gap: Spacing.xs,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  title: {
    flex: 1,
    fontFamily: Typography.fontFamilyBody,
    fontSize: Typography.size.bodyLg,
    fontWeight: Typography.weight.semiBold,
    lineHeight: Typography.size.bodyLg * Typography.lineHeight,
  },
  subtitle: {
    fontFamily: Typography.fontFamilyBody,
    fontSize: Typography.size.body,
    lineHeight: Typography.size.body * Typography.lineHeight,
  },
  badge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Radius.sm,
  },
  badgeText: {
    fontFamily: Typography.fontFamilyBody,
    fontSize: Typography.size.label,
    fontWeight: Typography.weight.medium,
  },
});
