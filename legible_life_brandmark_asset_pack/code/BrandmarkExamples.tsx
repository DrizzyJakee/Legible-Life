import React from 'react';
import { View, Image, StyleSheet } from 'react-native';

export default function BrandmarkExamples() {
  return (
    <View style={styles.container}>
      <Image source={require('../standalone-assets/LegibleLifeLogoHorizontal@3x.png')} style={styles.logo} resizeMode="contain" />
      <View style={styles.row}>
        <Image source={require('../standalone-assets/LegibleLifeBrandmark@3x.png')} style={styles.icon} resizeMode="contain" />
        <Image source={require('../standalone-assets/LegibleLifeWordmark@3x.png')} style={styles.wordmark} resizeMode="contain" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, backgroundColor: '#F6F1EA' },
  logo: { width: 220, height: 70 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 20 },
  icon: { width: 44, height: 44 },
  wordmark: { width: 170, height: 44 }
});
