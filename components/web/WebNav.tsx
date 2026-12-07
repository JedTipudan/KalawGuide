import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, useWindowDimensions } from 'react-native';
import { useRouter, usePathname } from 'expo-router';
import { useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../contexts/AuthContext';
import { Typography, Spacing } from '../../constants/tokens';
import { BrandLogo } from '../brand/Kiko';

interface WebNavProps {
  variant?: 'public' | 'tourist' | 'business' | 'admin';
}

export function WebNav({ variant = 'public' }: WebNavProps) {
  const { colors, mode, setMode } = useTheme();
  const { user, signOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const { width } = useWindowDimensions();
  // ☰ menu only on phone-width screens (mobile browser / phone PWA). Laptops and desktops
  // always get the full link bar; between 768 and 1320px it just tightens up and wraps.
  const compact = width < 768;
  const tight = width < 1320;
  const [menuOpen, setMenuOpen] = useState(false);

  function goHome() {
    if (!user) { router.push('/(web)/landing' as any); return; }
    if (user.role === 'admin') router.push('/(web)/admin-dashboard' as any);
    else if (user.role === 'business_owner') router.push('/(web)/business-dashboard' as any);
    else router.push('/(web)/home' as any);
  }

  function cycleTheme() {
    if (mode === 'light') setMode('dark');
    else if (mode === 'dark') setMode('system');
    else setMode('light');
  }

  const themeLabel = mode === 'light' ? '☀ Light' : mode === 'dark' ? '☾ Dark' : '◐ System';
  const links = variant === 'tourist' ? TOURIST_LINKS : variant === 'business' ? BUSINESS_LINKS : variant === 'admin' ? ADMIN_LINKS : [];

  function go(route: string) {
    setMenuOpen(false);
    router.push(route as any);
  }

  // Phone-width browsers: logo + menu button, links in a dropdown panel
  if (compact) {
    return (
      <View style={{ zIndex: 50 }}>
        <View style={[styles.nav, styles.navCompact, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={() => { setMenuOpen(false); goHome(); }}>
            <BrandLogo color={colors.primary} size={18} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setMenuOpen(o => !o)}
            style={[styles.menuBtn, { borderColor: colors.border }]}
            accessibilityRole="button"
            accessibilityLabel={menuOpen ? 'Close menu' : 'Open menu'}
          >
            <Text style={[styles.menuBtnText, { color: colors.text }]}>{menuOpen ? '✕' : '☰'}</Text>
          </TouchableOpacity>
        </View>

        {menuOpen && (
          <View style={[styles.menuPanel, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
            {links.map(l => (
              <TouchableOpacity
                key={l.route}
                onPress={() => go(l.route)}
                style={[styles.menuItem, pathname === l.route && { backgroundColor: colors.subtle }]}
              >
                <Text style={[styles.menuItemText, { color: pathname === l.route ? colors.primary : colors.text }]}>{l.label}</Text>
              </TouchableOpacity>
            ))}
            <View style={styles.menuActions}>
              <TouchableOpacity
                onPress={cycleTheme}
                style={[styles.themeBtn, { backgroundColor: colors.subtle, borderColor: colors.border }]}
              >
                <Text style={[styles.themeBtnText, { color: colors.text }]}>{themeLabel}</Text>
              </TouchableOpacity>
              {user ? (
                <TouchableOpacity onPress={() => { setMenuOpen(false); signOut(); }} style={[styles.signOutBtn, { borderColor: colors.border }]}>
                  <Text style={[styles.signOutText, { color: colors.muted }]}>Sign Out</Text>
                </TouchableOpacity>
              ) : (
                <>
                  <TouchableOpacity onPress={() => go('/(web)/sign-in')} style={[styles.signOutBtn, { borderColor: colors.border }]}>
                    <Text style={[styles.signOutText, { color: colors.text }]}>Sign In</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => go('/(web)/register-tourist')} style={[styles.ctaBtn, { backgroundColor: colors.primary }]}>
                    <Text style={[styles.ctaBtnText, { color: colors.onPrimary }]}>Get Started</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          </View>
        )}
      </View>
    );
  }

  return (
    <View style={[styles.nav, tight && styles.navTight, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
      <TouchableOpacity onPress={goHome} style={styles.noShrink}>
        <BrandLogo color={colors.primary} size={tight ? 20 : 22} />
      </TouchableOpacity>

      <View style={[styles.right, tight && styles.rightTight]}>
        {variant === 'tourist' && (
          <View style={[styles.navLinks, tight && styles.navLinksTight]}>
            {TOURIST_LINKS.map(l => (
              <div key={l.route} className="nav-link">
                <TouchableOpacity onPress={() => router.push(l.route as any)}>
                  <Text style={[styles.navLink, { color: pathname === l.route ? colors.primary : colors.muted }]}>
                    {l.label}
                  </Text>
                </TouchableOpacity>
              </div>
            ))}
          </View>
        )}
        {variant === 'business' && (
          <View style={[styles.navLinks, tight && styles.navLinksTight]}>
            {BUSINESS_LINKS.map(l => (
              <div key={l.route} className="nav-link">
                <TouchableOpacity onPress={() => router.push(l.route as any)}>
                  <Text style={[styles.navLink, { color: pathname === l.route ? colors.primary : colors.muted }]}>
                    {l.label}
                  </Text>
                </TouchableOpacity>
              </div>
            ))}
          </View>
        )}
        {variant === 'admin' && (
          <View style={[styles.navLinks, tight && styles.navLinksTight]}>
            {ADMIN_LINKS.map(l => (
              <div key={l.route} className="nav-link">
                <TouchableOpacity onPress={() => router.push(l.route as any)}>
                  <Text style={[styles.navLink, { color: pathname === l.route ? colors.primary : colors.muted }]}>
                    {l.label}
                  </Text>
                </TouchableOpacity>
              </div>
            ))}
          </View>
        )}

        <TouchableOpacity
          onPress={cycleTheme}
          style={[styles.themeBtn, { backgroundColor: colors.subtle, borderColor: colors.border }]}
        >
          <Text style={[styles.themeBtnText, { color: colors.text }]}>{themeLabel}</Text>
        </TouchableOpacity>

        {user ? (
          <TouchableOpacity onPress={signOut} style={[styles.signOutBtn, { borderColor: colors.border }]}>
            <Text style={[styles.signOutText, { color: colors.muted }]}>Sign Out</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.authLinks}>
            <TouchableOpacity onPress={() => router.push('/(web)/sign-in' as any)}>
              <Text style={[styles.navLink, { color: colors.muted }]}>Sign In</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => router.push('/(web)/register-tourist' as any)}
              style={[styles.ctaBtn, { backgroundColor: colors.primary }]}
            >
              <Text style={[styles.ctaBtnText, { color: colors.onPrimary }]}>Get Started</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </View>
  );
}

const TOURIST_LINKS = [
  { label: 'Home', route: '/(web)/home' },
  { label: 'Explore', route: '/(web)/explore' },
  { label: 'Map', route: '/(web)/map' },
  { label: 'Recommendations', route: '/(web)/recommendations' },
  { label: 'Budget', route: '/(web)/budget' },
  { label: 'Trips', route: '/(web)/trips' },
  { label: 'Expenses', route: '/(web)/expenses' },
  { label: 'Fares', route: '/(web)/fare-guide' },
  { label: 'Businesses', route: '/(web)/businesses' },
  { label: 'Emergency', route: '/(web)/emergency' },
];

const BUSINESS_LINKS = [
  { label: 'Dashboard', route: '/(web)/business-dashboard' },
  { label: 'Profile', route: '/(web)/business-profile' },
  { label: 'Products', route: '/(web)/business-products' },
  { label: 'Prices', route: '/(web)/business-prices' },
  { label: 'Facilities', route: '/(web)/business-facilities' },
];

const ADMIN_LINKS = [
  { label: 'Dashboard', route: '/(web)/admin-dashboard' },
  { label: 'Users', route: '/(web)/admin-users' },
  { label: 'Businesses', route: '/(web)/admin-businesses' },
  { label: 'Destinations', route: '/(web)/admin-destinations' },
  { label: 'Logs', route: '/(web)/admin-activity-logs' },
];

const styles = StyleSheet.create({
  nav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.lg,
    paddingHorizontal: 48,
    paddingVertical: 18,
    borderBottomWidth: 1,
  },
  navCompact: { paddingHorizontal: 16, paddingVertical: 12 },
  navTight: { paddingHorizontal: 24, gap: Spacing.base },
  noShrink: { flexShrink: 0 },
  navLinksTight: { flexShrink: 1, flexWrap: 'wrap', justifyContent: 'flex-end', columnGap: Spacing.base, rowGap: Spacing.xs },
  rightTight: { flexShrink: 1, flexWrap: 'wrap', justifyContent: 'flex-end', gap: Spacing.md, rowGap: Spacing.sm },
  logoCompact: { fontSize: Typography.size.h5 },
  menuBtn: { width: 44, height: 44, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  menuBtnText: { fontSize: 20, fontFamily: Typography.fontFamilyBody },
  menuPanel: { paddingHorizontal: 12, paddingTop: 8, paddingBottom: 16, borderBottomWidth: 1, gap: 2 },
  menuItem: { paddingHorizontal: 12, paddingVertical: 12, borderRadius: 8, minHeight: 44, justifyContent: 'center' },
  menuItemText: { fontFamily: Typography.fontFamilyBody, fontSize: Typography.size.bodyLg, fontWeight: Typography.weight.medium },
  menuActions: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, paddingHorizontal: 12, paddingTop: 12 },
  logo: {
    fontFamily: Typography.fontFamilyBody,
    fontSize: Typography.size.h4,
    fontWeight: Typography.weight.bold,
    WebkitFontSmoothing: 'antialiased',
    MozOsxFontSmoothing: 'grayscale',
  } as any,
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
  },
  navLinks: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
  },
  navLink: {
    fontFamily: Typography.fontFamilyBody,
    fontSize: Typography.size.body,
    fontWeight: Typography.weight.medium,
  },
  themeBtn: {
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
    borderRadius: 12,
    borderWidth: 1,
  },
  themeBtnText: {
    fontFamily: Typography.fontFamilyBody,
    fontSize: Typography.size.body,
  },
  authLinks: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.base,
  },
  ctaBtn: {
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
    borderRadius: 8,
  },
  ctaBtnText: {
    fontFamily: Typography.fontFamilyBody,
    fontSize: Typography.size.body,
    fontWeight: Typography.weight.semiBold,
  },
  signOutBtn: {
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
    borderRadius: 8,
    borderWidth: 1,
  },
  signOutText: {
    fontFamily: Typography.fontFamilyBody,
    fontSize: Typography.size.body,
  },
});
