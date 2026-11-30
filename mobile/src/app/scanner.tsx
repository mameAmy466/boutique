import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { emitScan } from '../lib/scanBus';
import { Button } from '../components/ui';
import { colors } from '../lib/theme';

export default function ScannerScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const handled = useRef(false);

  function onCode(data: string) {
    if (handled.current || !data) return;
    handled.current = true;
    router.back();
    // Laisse l'écran se fermer avant de traiter le code.
    setTimeout(() => emitScan(data), 50);
  }

  if (!permission) return <View style={{ flex: 1, backgroundColor: '#000' }} />;

  if (!permission.granted) {
    return (
      <SafeAreaView style={st.permission}>
        <Ionicons name="camera-outline" size={56} color={colors.accent} />
        <Text style={st.permTitle}>Autoriser la caméra</Text>
        <Text style={st.permText}>MyBoutique a besoin de la caméra pour lire les codes-barres de vos produits.</Text>
        <Button title="Autoriser" onPress={requestPermission} style={{ alignSelf: 'stretch' }} />
        <Button title="Annuler" variant="ghost" onPress={() => router.back()} style={{ alignSelf: 'stretch' }} />
      </SafeAreaView>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        enableTorch={torch}
        barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39', 'qr'] }}
        onBarcodeScanned={({ data }) => onCode(data)}
      />
      <SafeAreaView style={st.overlay} pointerEvents="box-none">
        <View style={st.topBar}>
          <Pressable onPress={() => router.back()} style={st.round} accessibilityLabel="Fermer">
            <Ionicons name="close" size={26} color="#fff" />
          </Pressable>
          <Pressable onPress={() => setTorch((t) => !t)} style={st.round} accessibilityLabel="Lampe">
            <Ionicons name={torch ? 'flash' : 'flash-outline'} size={24} color="#fff" />
          </Pressable>
        </View>
        <View style={st.frame} />
        <Text style={st.hint}>Placez le code-barres dans le cadre</Text>
      </SafeAreaView>
    </View>
  );
}

const st = StyleSheet.create({
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'space-between', paddingBottom: 60 },
  topBar: { alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'space-between', padding: 16 },
  round: { width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  frame: { width: 280, height: 180, borderWidth: 3, borderColor: colors.accentBright, borderRadius: 20 },
  hint: { color: '#fff', fontSize: 16, fontWeight: '600', backgroundColor: 'rgba(0,0,0,0.45)', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999 },
  permission: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 12, backgroundColor: colors.bg },
  permTitle: { fontSize: 22, fontWeight: '800', color: colors.ink },
  permText: { fontSize: 15, color: colors.muted, textAlign: 'center', marginBottom: 12 },
});
