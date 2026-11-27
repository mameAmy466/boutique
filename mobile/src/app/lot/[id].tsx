import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { dateTime, money } from '../../lib/format';
import type { ProductBatch } from '../../lib/types';
import { Badge, Button, Card, ErrorBanner, Field, Loading } from '../../components/ui';
import { colors } from '../../lib/theme';

export default function BatchScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { isAdmin } = useAuth();
  const [batch, setBatch] = useState<ProductBatch | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [counted, setCounted] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);

  // L'API ne fournit pas de route « un lot » : on le retrouve dans la liste.
  const fetchBatch = useCallback(async () => {
    const all = await api.get<ProductBatch[]>('/stocks');
    return all.find((b) => String(b.id) === id) ?? null;
  }, [id]);

  const show = useCallback((found: ProductBatch | null) => {
    setBatch(found);
    if (!found) setError('Lot introuvable.');
  }, []);

  useEffect(() => {
    let alive = true;
    fetchBatch()
      .then((found) => alive && show(found))
      .catch((e) => alive && setError(e instanceof Error ? e.message : 'Chargement impossible.'));
    return () => {
      alive = false;
    };
  }, [fetchBatch, show]);

  async function adjust() {
    setSaving(true);
    setError(null);
    setSaved(null);
    try {
      await api.post(`/stocks/${id}/adjust`, { physical_quantity: Number(counted), reason: reason.trim() });
      setSaved('Inventaire enregistré.');
      setCounted('');
      setReason('');
      show(await fetchBatch());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ajustement impossible.');
    } finally {
      setSaving(false);
    }
  }

  if (!batch) return error ? <View style={{ padding: 16 }}><ErrorBanner message={error} /></View> : <Loading />;

  const p = batch.product;
  const out = batch.quantity_available === 0;
  const low = !out && batch.quantity_available <= (p?.min_stock ?? 0);
  const sold = batch.quantity_received - batch.quantity_available;

  return (
    <ScrollView contentContainerStyle={st.container} keyboardShouldPersistTaps="handled">
      <Card style={{ gap: 4 }}>
        <Text style={st.name}>{p?.name}</Text>
        <Text style={st.meta}>
          {p?.reference} · Lot {batch.batch_code}
          {batch.shop ? ` · ${batch.shop.name}` : ''}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10, marginTop: 12 }}>
          <Text style={st.qty}>{batch.quantity_available}</Text>
          <Text style={[st.meta, { marginBottom: 8 }]}>{!p?.unit || p.unit === 'unit' ? 'unité(s)' : p.unit} disponible(s)</Text>
          <View style={{ flex: 1 }} />
          {out ? <Badge label="Rupture" tone="danger" /> : low ? <Badge label="Stock bas" tone="warning" /> : <Badge label="En stock" tone="success" />}
        </View>
        <View style={st.bar}>
          <View style={[st.barFill, { width: `${batch.quantity_received ? (batch.quantity_available / batch.quantity_received) * 100 : 0}%` }]} />
        </View>
        <Text style={st.meta}>
          {batch.quantity_received} reçu(s) · {sold} sorti(s) · seuil d’alerte {p?.min_stock ?? 0}
        </Text>
      </Card>

      <Card style={{ gap: 10 }}>
        <Info label="Prix minimum de vente" value={money(batch.min_price)} strong />
        {isAdmin && <Info label="Coût de revient" value={money(batch.cost_price)} />}
        {isAdmin && <Info label="Marge minimum / unité" value={money(Number(batch.min_price) - Number(batch.cost_price))} />}
        <Info label="Reçu le" value={dateTime(batch.received_at)} />
      </Card>

      {isAdmin && (
        <Card style={{ gap: 12 }}>
          <Text style={st.blockTitle}>Inventaire</Text>
          <Text style={st.meta}>Saisissez la quantité réellement comptée en rayon. L’écart est enregistré dans l’historique.</Text>
          <Field label="Quantité comptée" value={counted} onChangeText={(v) => setCounted(v.replace(/[^0-9]/g, ''))} keyboardType="number-pad" placeholder={String(batch.quantity_available)} />
          <Field label="Motif" value={reason} onChangeText={setReason} placeholder="Ex. inventaire mensuel, casse…" />
          {counted !== '' && Number(counted) !== batch.quantity_available && (
            <Text style={[st.meta, { color: Number(counted) < batch.quantity_available ? colors.danger : colors.accent, fontWeight: '700' }]}>
              Écart : {Number(counted) - batch.quantity_available > 0 ? '+' : ''}
              {Number(counted) - batch.quantity_available}
            </Text>
          )}
          <ErrorBanner message={error} />
          {saved && <Text style={{ color: colors.accent, fontWeight: '700' }}>{saved}</Text>}
          <Button title="Enregistrer l'inventaire" icon="clipboard" onPress={adjust} loading={saving} disabled={counted === '' || !reason.trim()} />
        </Card>
      )}
    </ScrollView>
  );
}

function Info({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <Text style={st.meta}>{label}</Text>
      <Text style={[st.value, strong && { color: colors.accent, fontSize: 16 }]}>{value}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  container: { padding: 16, gap: 12, paddingBottom: 40 },
  name: { fontSize: 20, fontWeight: '800', color: colors.ink },
  meta: { fontSize: 13, color: colors.muted },
  qty: { fontSize: 44, fontWeight: '800', color: colors.ink, letterSpacing: -1 },
  bar: { height: 8, borderRadius: 4, backgroundColor: '#eef1f0', overflow: 'hidden', marginVertical: 8 },
  barFill: { height: '100%', backgroundColor: colors.accent, borderRadius: 4 },
  value: { fontSize: 14, fontWeight: '700', color: colors.text },
  blockTitle: { fontSize: 17, fontWeight: '700', color: colors.ink },
});
