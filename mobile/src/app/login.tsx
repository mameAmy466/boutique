import { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../lib/auth';
import { Button, ErrorBanner, Field } from '../components/ui';
import { colors } from '../lib/theme';

export default function LoginScreen() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!email.trim() || !password) {
      setError('Saisissez votre e-mail et votre mot de passe.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await signIn(email.trim(), password);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Connexion impossible.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.accentDeep }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={s.container} keyboardShouldPersistTaps="handled">
          <View style={s.hero}>
            <Image source={require('../../assets/logo.png')} style={s.logo} />
            <Text style={s.brand}>MyBoutique</Text>
            <Text style={s.tagline}>Ventes et stock de votre boutique, dans votre poche.</Text>
          </View>

          <View style={s.panel}>
            <Text style={s.title}>Connexion</Text>
            <ErrorBanner message={error} />
            <Field
              label="Adresse e-mail"
              value={email}
              onChangeText={setEmail}
              placeholder="vous@exemple.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
            />
            <Field
              label="Mot de passe"
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••"
              secureTextEntry
              autoComplete="password"
              textContentType="password"
              onSubmitEditing={submit}
              returnKeyType="go"
            />
            <Button title="Se connecter" onPress={submit} loading={loading} style={{ marginTop: 6 }} />
            <Text style={s.help}>Utilisez les identifiants fournis par l’administrateur de votre boutique.</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flexGrow: 1, justifyContent: 'flex-end' },
  hero: { alignItems: 'center', paddingHorizontal: 28, paddingTop: 48, paddingBottom: 36, gap: 10 },
  logo: { width: 84, height: 84, borderRadius: 22, borderWidth: 2, borderColor: 'rgba(255,255,255,0.25)' },
  brand: { color: '#fff', fontSize: 32, fontWeight: '800', letterSpacing: -0.8, marginTop: 6 },
  tagline: { color: '#bfe6d8', fontSize: 16, textAlign: 'center', maxWidth: 300 },
  panel: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 24,
    paddingBottom: 40,
    gap: 16,
  },
  title: { fontSize: 24, fontWeight: '800', color: colors.ink },
  help: { fontSize: 13, color: colors.muted, textAlign: 'center' },
});
