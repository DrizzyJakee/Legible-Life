
import React from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";

// Place the PNG in your app assets folder or use the included .xcassets for native iOS.
const hero = require("../assets/LLLandingCafeSceneMobile@3x.png");

export function LegibleLifeLandingScreen({ onGetStarted, onSignIn }) {
  return (
    <View style={styles.screen}>
      <Text style={styles.logo}>Legible <Text style={styles.logoAccent}>Life</Text></Text>
      <Text style={styles.headline}>Your living ledger of <Text style={styles.accent}>taste.</Text></Text>
      <Text style={styles.subhead}>Rate what you watch, read, eat, drink, and experience. Remember more. Choose better.</Text>
      <Image source={hero} style={styles.hero} resizeMode="contain" />
      <Pressable onPress={onGetStarted} style={styles.primary}><Text style={styles.primaryText}>Get started</Text></Pressable>
      <Pressable onPress={onSignIn} style={styles.secondary}><Text style={styles.secondaryText}>Sign in</Text></Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F7F2EB", alignItems: "center", paddingHorizontal: 30, paddingTop: 78 },
  logo: { fontSize: 26, fontWeight: "700", color: "#1E1E1E", marginBottom: 40 },
  logoAccent: { color: "#E16A4A" },
  headline: { fontSize: 45, lineHeight: 48, color: "#1E1E1E", textAlign: "center", fontFamily: "Georgia" },
  accent: { color: "#E16A4A" },
  subhead: { fontSize: 18, lineHeight: 25, color: "#5A5450", textAlign: "center", marginTop: 18 },
  hero: { width: "112%", height: 310, marginTop: 24 },
  primary: { width: "100%", height: 58, borderRadius: 12, backgroundColor: "#E16A4A", alignItems: "center", justifyContent: "center", marginTop: 22 },
  primaryText: { color: "white", fontSize: 21, fontWeight: "700" },
  secondary: { width: "100%", height: 58, borderRadius: 12, borderWidth: 1.4, borderColor: "#E16A4A", alignItems: "center", justifyContent: "center", marginTop: 14 },
  secondaryText: { color: "#D75636", fontSize: 21, fontWeight: "700" },
});
