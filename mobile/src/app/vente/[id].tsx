import { useCallback, useEffect, useState } from 'react';
import { Alert, Modal, Platform, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { dateTime, money, PAYMENT_LABEL, SALE_STATUS_LABEL } from '../../lib/format';
import type { Sale } from '../../lib/types';
import { Badge, Button, Card, ErrorBanner, Field, Loading } from '../../components/ui';
import { colors, radius } from '../../lib/theme';

export default function SaleDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { isAdmin, user } = useAuth();
  const [sale, setSale] = useState<Sale | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async () => {
    try {
      setSale(await api.get<Sale>(`/sales/${id}`));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Vente introuvable.');
    }
  }, [id]);

  useEffect(() => {
    let alive = true;
    api
      .get<Sale>(`/sales/${id}`)
      .then((s) => alive && setSale(s))
      .catch((e) => alive && setError(e instanceof Error ? e.message : 'Vente introuvable.'));
    return () => {
      alive = false;
    };
  }, [id]);

  if (!sale) return error ? <View style={{ padding: 16 }}><ErrorBanner message={error} /></View> : <Loading />;

  const items = sale.items ?? [];

  function receiptText(s: Sale) {
    const lines = items.map((i) => `${i.quantity} × ${i.product_batch?.product?.name ?? 'Article'} : ${money(i.line_total)}`);
    return [
      `🧾 ${user?.shop?.name ?? 'MyBoutique'}`,
      `Vente ${s.sale_number}${s.invoice ? ` · Facture ${s.invoice.invoice_number}` : ''}`,
      dateTime(s.created_at),
      '',
      ...lines,
      '',
      Number(s.discount) > 0 ? `Remise : -${money(s.discount)}` : null,
      `Total TTC : ${money(s.total)}`,
      `Payé par ${PAYMENT_LABEL[s.payment_method]}`,
      '',
      'Merci pour votre achat !',
    ]
      .filter((l) => l !== null)
      .join('\n');
  }

  async function share() {
    await Share.share({ message: receiptText(sale!) });
  }

  async function cancel() {
    setCancelling(true);
    try {
      setSale(await api.post<Sale>(`/sales/${sale!.id}/cancel`, { reason: reason.trim() }));
      setCancelOpen(false);
      setReason('');
      load();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Annulation impossible.';
      if (Platform.OS === 'web') setError(msg);
      else Alert.alert('Annulation impossible', msg);
    } finally {
      setCancelling(false);
    }
  }

  const cancelled = sale.status === 'cancelled';

  return (
    <ScrollView contentContainerStyle={st.container}>
      <Card style={st.receipt}>
        <Text style={st.shop}>{user?.shop?.name ?? 'MyBoutique'}</Text>
        <Text style={st.number}>
          {sale.sale_number}
          {sale.invoice ? ` · ${sale.invoice.invoice_number}` : ''}
        </Text>
        <Text style={st.meta}>
          {dateTime(sale.created_at)} · {sale.user?.name}
        </Text>
        <View style={{ marginTop: 8 }}>
          <Badge label={SALE_STATUS_LABEL[sale.status]} tone={cancelled ? 'danger' : 'success'} />
        </View>

        <View style={st.dash} />

        {items.map((i) => (
          <View key={i.id} style={st.item}>
            <View style={{ flex: 1 }}>
              <Text style={st.itemName}>{i.product_batch?.product?.name ?? 'Article'}</Text>
              <Text style={st.meta}>
                {i.quantity} × {money(i.unit_price)}
              </Text>
            </View>
            <Text style={st.itemTotal}>{money(i.line_total)}</Text>
          </View>
        ))}

        <View style={st.dash} />

        <Row label="Sous-total" value={money(sale.subtotal)} />
        {Number(sale.discount) > 0 && <Row label="Remise" value={`-${money(sale.discount)}`} />}
        {Number(sale.tax_rate) > 0 && <Row label={`dont TVA ${Number(sale.tax_rate)} %`} value={money(sale.tax_amount)} />}
        <View style={[st.row, { marginTop: 6 }]}>
          <Text style={st.totalLabel}>Total TTC</Text>
          <Text style={[st.total, cancelled && { textDecorationLine: 'line-through', color: colors.muted }]}>{money(sale.total)}</Text>
        </View>
        <Row label="Paiement" value={PAYMENT_LABEL[sale.payment_method]} />
        {sale.customer_name && <Row label="Client" value={sale.customer_name} />}
        {sale.cancellation_reason && <Row label="Motif d'annulation" value={sale.cancellation_reason} />}
      </Card>

      <ErrorBanner message={error} />
      {!cancelled && <Button title="Partager le reçu" icon="share-social" onPress={share} />}
      {isAdmin && !cancelled && <Button title="Annuler la vente" icon="close-circle" variant="danger" onPress={() => setCancelOpen(true)} />}

      <Modal visible={cancelOpen} transparent animationType="fade" onRequestClose={() => setCancelOpen(false)}>
        <View style={st.overlay}>
          <View style={st.dialog}>
            <Text style={st.dialogTitle}>Annuler la vente ?</Text>
            <Text style={st.meta}>Le stock sera remis en rayon et la vente marquée comme annulée.</Text>
            <Field label="Motif" value={reason} onChangeText={setReason} placeholder="Ex. erreur de saisie" autoFocus />
            <Button title="Confirmer l'annulation" variant="danger" onPress={cancel} loading={cancelling} disabled={reason.trim().length < 3} />
            <Button title="Retour" variant="ghost" onPress={() => setCancelOpen(false)} />
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={st.row}>
      <Text style={st.meta}>{label}</Text>
      <Text style={st.rowValue}>{value}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  container: { padding: 16, gap: 12, paddingBottom: 40 },
  receipt: { gap: 6, padding: 20 },
  shop: { fontSize: 20, fontWeight: '800', color: colors.ink, textAlign: 'center' },
  number: { fontSize: 14, fontWeight: '600', color: colors.accent, textAlign: 'center' },
  meta: { fontSize: 13, color: colors.muted },
  dash: { borderBottomWidth: 1, borderStyle: 'dashed', borderColor: '#c9d3ce', marginVertical: 10 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  itemName: { fontSize: 15, fontWeight: '600', color: colors.text },
  itemTotal: { fontSize: 15, fontWeight: '700', color: colors.ink },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  rowValue: { fontSize: 14, fontWeight: '600', color: colors.text, flexShrink: 1, textAlign: 'right' },
  totalLabel: { fontSize: 17, fontWeight: '700', color: colors.ink },
  total: { fontSize: 22, fontWeight: '800', color: colors.ink },
  overlay: { flex: 1, backgroundColor: 'rgba(12,51,44,0.55)', justifyContent: 'center', padding: 24 },
  dialog: { backgroundColor: '#fff', borderRadius: radius.lg, padding: 20, gap: 12 },
  dialogTitle: { fontSize: 19, fontWeight: '800', color: colors.ink },
});
