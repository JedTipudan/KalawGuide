import React from 'react';
import { View, StyleSheet } from 'react-native';
import { WebLayout } from '../../components/web/WebLayout';
import { KalawAssistanceFAB } from '../../components/assistant/KalawAssistanceFAB';
import FareGuideScreen from '../(tourist)/fare-guide';
import { rw } from '../../utils/responsive';

export default function WebFareGuideScreen() {
  return (
    <View style={styles.root}>
      <WebLayout navVariant="tourist" scrollable={true}>
        <View {...rw('pad0')} style={styles.workspace}>
          <FareGuideScreen />
        </View>
      </WebLayout>
      <KalawAssistanceFAB />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  workspace: { flex: 1, maxWidth: 900, alignSelf: 'center', width: '100%' as any, paddingHorizontal: 40 },
});
