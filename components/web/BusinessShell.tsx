import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, useWindowDimensions } from 'react-native';
import { useRouter, usePathname } from 'expo-router';
import { useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../contexts/AuthContext';
import { getDatabase } from '../../database/migrations/init';
import { isBusinessApproved } from '../../services/business/businessAccess';
import { rw } from '../../utils/responsive';

const APPROVAL_REQUIRED_LABELS = new Set([
  'Products & Services',
  'Price Management',
  'Facilities & Activities',
]);

const SIDEBAR_LINKS = [
  { label: 'Dashboard', route: '/(web)/business-dashboard' },
  { label: 'My Business Profile', route: '/(web)/business-profile' },
  { label: 'Products & Services', route: '/(web)/business-products' },
  { label: 'Price Management', route: '/(web)/business-prices' },
  { label: 'Facilities & Activities', route: '/(web)/business-facilities' },
  { label: 'Notifications', route: '/(web)/business-notifications' },
  { label: 'Account Settings', route: '/(web)/business-settings' },
  { label: 'Logout', route: null },
];

interface Props { children: React.ReactNode; activeLabel?: string; }

export function BusinessShell({ children, activeLabel }: Props) {
  const { colors, isDark, mode, setMode } = useTheme();
  const { user, signOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [selected, setSelected] = useState<string | null>(null);
  const [bizName, setBizName] = useState<string | null>(null);
  // Below 768 px the links don't fit beside the content: show them behind a ☰ button instead.
  const { width } = useWindowDimensions();
  const compact = width < 768;
  const [menuOpen, setMenuOpen] = useState(false);
  const [bizStatus, setBizStatus] = useState<string>('not_submitted');

  useEffect(() => {
    if (!user) return;
    getDatabase().then(db =>
      db.getFirstAsync<{ name: string; verification_status: string }>(
        'SELECT name, verification_status FROM businesses WHERE owner_id = ? LIMIT 1',
        [user.id]
      )
    ).then(row => {
      if (row) { setBizName(row.name); setBizStatus(row.verification_status); }
      else { setBizName(null); setBizStatus('not_submitted'); }
    }).catch(() => {});
  }, [user, pathname]);

  const approved = isBusinessApproved(bizStatus);

  const themeLabel = mode === 'light' ? '☀ Light' : mode === 'dark' ? '☾ Dark' : '◐ System';
  function cycleTheme() {
    if (mode === 'light') setMode('dark');
    else if (mode === 'dark') setMode('system');
    else setMode('light');
  }

  function isActive(link: typeof SIDEBAR_LINKS[0]) {
    if (activeLabel) return link.label === activeLabel;
    if (selected) return link.label === selected;
    if (!link.route) return false;
    const clean = link.route.replace('/(web)', '');
    return pathname === clean || pathname === link.route;
  }

  const STATUS_COLOR: Record<string, string> = {
    not_submitted: colors.muted, pending: '#F97316',
    approved: '#22C55E', rejected: '#F97316', suspended: '#F97316',
  };
  const STATUS_DOT: Record<string, string> = {
    not_submitted: '⚪', pending: '🟡', approved: '🟢', rejected: '🔴', suspended: '🔴',
  };

  return (
    <View style={[s.root, { backgroundColor: colors.background }]}>
      {/* Command bar */}
      <View {...rw('pad wrap')} style={[s.commandBar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <Text style={[s.logo, { color: colors.primary }]}>≋ KalawGuide</Text>
        <Text {...rw('hide-sm')} style={[s.barLabel, { color: colors.muted }]}>BUSINESS WORKSPACE</Text>
        {compact && <View style={{ flex: 1 }} />}
        <TouchableOpacity style={[s.themeBtn, { backgroundColor: colors.subtle, borderColor: colors.border }]} onPress={cycleTheme}>
          <Text style={[s.themeBtnText, { color: colors.text }]}>{themeLabel}</Text>
        </TouchableOpacity>
        {compact && (
          <TouchableOpacity
            style={[s.menuBtn, { borderColor: colors.border }]}
            onPress={() => setMenuOpen(o => !o)}
            accessibilityRole="button"
            accessibilityLabel={menuOpen ? 'Close menu' : 'Open menu'}
          >
            <Text style={[s.menuBtnText, { color: colors.text }]}>{menuOpen ? '✕' : '☰'}</Text>
          </TouchableOpacity>
        )}
      </View>

      <View {...rw('stack')} style={s.shell}>
        {/* Sidebar (a ☰ drop-down on phones) */}
        {(!compact || menuOpen) && (
        <View {...(compact ? {} : rw('sidebar'))} style={[s.sidebar, compact && s.sidebarCompact, { backgroundColor: isDark ? colors.subtle : colors.surface, borderRightColor: colors.border, borderBottomColor: colors.border, overflow: 'auto' as any }]}>
          {!compact && <Text style={[s.sidebarRole, { color: colors.accent }]}>BUSINESS OWNER</Text>}

          {bizName && (
            <View style={[s.bizCard, { backgroundColor: isDark ? colors.surface : colors.background }]}>
              <Text style={[s.bizCardName, { color: colors.text }]} numberOfLines={2}>{bizName}</Text>
              <Text style={[s.bizCardStatus, { color: STATUS_COLOR[bizStatus] }]}>
                {STATUS_DOT[bizStatus]} {bizStatus.replace('_', ' ')}
              </Text>
            </View>
          )}

          {SIDEBAR_LINKS.map(link => {
            const locked = !approved && APPROVAL_REQUIRED_LABELS.has(link.label);
            return (
              <TouchableOpacity
                key={link.label}
                style={[
                  s.item,
                  compact && s.itemCompact,
                  isActive(link) && { backgroundColor: isDark ? colors.border : colors.primary },
                  locked && { opacity: 0.6 },
                ]}
                onPress={() => {
                  setMenuOpen(false);
                  if (!link.route) { signOut(); return; }
                  setSelected(link.label);
                  router.push(link.route as any);
                }}
              >
                <Text style={[s.itemText, { color: isActive(link) ? (isDark ? colors.primary : colors.onPrimary) : colors.text }, isActive(link) && s.itemTextActive]}>
                  {locked ? `🔒 ${link.label}` : link.label}
                </Text>
              </TouchableOpacity>
            );
          })}

          {!compact && <Text style={[s.sidebarFooter, { color: colors.muted }]}>{'Only your business records\nare visible in this portal.'}</Text>}
        </View>
        )}

        {/* Workspace */}
        <ScrollView style={s.workspace} contentContainerStyle={s.workspaceContent} showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, height: '100vh' as any, overflow: 'hidden' as any, flexDirection: 'column' },
  commandBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 28, paddingVertical: 16, borderBottomWidth: 1, gap: 16 },
  logo: { fontSize: 20, fontWeight: '700' },
  barLabel: { flex: 1, fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  themeBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, borderWidth: 1 },
  themeBtnText: { fontSize: 13, fontWeight: '600' },
  shell: { flex: 1, flexDirection: 'row', overflow: 'hidden' as any, width: '100%' as any },
  sidebar: { width: 220, maxWidth: 220, minWidth: 220, borderRightWidth: 1, flexShrink: 0, flexGrow: 0, paddingHorizontal: 14, paddingVertical: 16, gap: 1 },
  sidebarRole: { fontSize: 10, fontWeight: '700', letterSpacing: 1, marginBottom: 8 },
  bizCard: { borderRadius: 10, padding: 10, gap: 4, marginBottom: 6 },
  bizCardName: { fontSize: 13, fontWeight: '700' },
  bizCardStatus: { fontSize: 11, textTransform: 'capitalize' },
  item: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 6 },
  itemText: { fontSize: 13 },
  itemTextActive: { fontWeight: '700' },
  sidebarFooter: { fontSize: 11, opacity: 0.6, marginTop: 16, lineHeight: 16 },
  workspace: { flex: 1 },
  workspaceContent: { flexGrow: 1 },
  menuBtn: { width: 40, height: 40, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  menuBtnText: { fontSize: 18 },
  // Phones: the sidebar becomes a drop-down list under the top bar; the workspace gets the full screen.
  sidebarCompact: { width: '100%' as any, maxWidth: '100%' as any, minWidth: 0, borderRightWidth: 0, borderBottomWidth: 1, paddingHorizontal: 12, paddingVertical: 10 },
  itemCompact: { paddingVertical: 12, minHeight: 44, justifyContent: 'center' },
});
