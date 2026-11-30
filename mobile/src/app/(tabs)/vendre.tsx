import { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { api, ApiError } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { money, PAYMENT_LABEL } from '../../lib/format';
import { onNextScan } from '../../lib/scanBus';
import type { PaymentMethod, ProductBatch, Sale } from '../../lib/types';
import { Button, Chip, EmptyState, ErrorBanner, Field, Loading, SearchBar } from '../../components/ui';
import { colors, radius } from '../../lib/theme';

interface CartLine {
  batch: ProductBatch;
  quantity: number;
  unitPrice: string;
}

const PAYMENTS: PaymentMethod[] = ['cash', 'wave', 'orange_money', 'free_money', 'card'];

function haptic(kind: 'tap' | 'success' | 'error') {
  if (Platform.OS === 'web') return;
  if (kind === 'tap') Haptics.selectionAsync();
  else Haptics.notificationAsync(kind === 'success' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error);
}

export default function SellScreen() {
  const { session, refreshSession } = useAuth();
  const shopId = session?.cash_register?.shop_id;

  const [batches, setBatches] = useState<ProductBatch[] | null>(null);
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [done, setDone] = useState<Sale | null>(null);

  const load = useCallback(async () => {
    if (!shopId) return;
    try {
      const all = await api.get<ProductBatch[]>(`/stocks?shop_id=${shopId}`);
      setBatches(all.filter((b) => b.quantity_available > 0 && b.product?.status !== 'inactive'));
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Chargement du stock impossible.');
      setBatches([]);
    }
  }, [shopId]);

  useFocusEffect(
    useCallback(() => {
      refreshSession().catch(() => null);
      load();
    }, [load, refreshSession]),
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!batches) return [];
    if (!q) return batches;
    return batches.filter(
      (b) =>
        b.product?.name.toLowerCase().includes(q) ||
        b.product?.reference.toLowerCase().includes(q) ||
        b.batch_code.toLowerCase().includes(q),
    );
  }, [batches, search]);

  const count = cart.reduce((n, l) => n + l.quantity, 0);
  const subtotal = cart.reduce((n, l) => n + l.quantity * Number(l.unitPrice || 0), 0);

  function add(batch: ProductBatch) {
    setMessage(null);
    setCart((prev) => {
      const existing = prev.find((l) => l.batch.id === batch.id);
      if (existing) {
        if (existing.quantity >= batch.quantity_available) {
          setMessage(`Stock insuffisant : ${batch.quantity_available} disponible(s) pour ${batch.product?.name}.`);
          haptic('error');
          return prev;
        }
        return prev.map((l) => (l.batch.id === batch.id ? { ...l, quantity: l.quantity + 1 } : l));
      }
      return [...prev, { batch, quantity: 1, unitPrice: String(Math.round(Number(batch.min_price))) }];
    });
    haptic('tap');
  }

  function openScanner() {
    onNextScan((code) => {
      const c = code.trim().toLowerCase();
      const batch =
        batches?.find((b) => b.batch_code.toLowerCase() === c) ??
        batches?.find((b) => b.product?.reference.toLowerCase() === c);
      if (batch) add(batch);
      else {
        setMessage(`Aucun article en stock pour le code « ${code} ».`);
        haptic('error');
      }
    });
    router.push('/scanner');
  }

  if (!session) {
    return (
      <EmptyState
        icon="lock-closed-outline"
        title="Ouvrez votre caisse pour vendre"
        text="Chaque vente est enregistrée dans votre session de caisse."
        action={<Button title="Ouvrir la caisse" icon="wallet" onPress={() => router.navigate('/caisse')} style={{ marginTop: 8 }} />}
      />
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <View style={s.top}>
        <SearchBar value={search} onChangeText={setSearch} placeholder="Rechercher un produit, une référence…" onScan={openScanner} />
        <ErrorBanner message={message} />
      </View>

      {batches === null ? (
        <Loading />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(b) => String(b.id)}
          contentContainerStyle={{ padding: 16, paddingTop: 4, paddingBottom: count ? 110 : 24, gap: 10 }}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <EmptyState
              icon="cube-outline"
              title={search ? 'Aucun produit trouvé' : 'Aucun produit en stock'}
              text={search ? 'Essayez un autre nom ou scannez le code-barres.' : 'Réceptionnez du stock pour pouvoir vendre.'}
            />
          }
          renderItem={({ item }) => {
            const inCart = cart.find((l) => l.batch.id === item.id)?.quantity ?? 0;
            const low = item.quantity_available <= (item.product?.min_stock ?? 0);
            return (
              <Pressable onPress={() => add(item)} style={({ pressed }) => [s.product, inCart > 0 && s.productActive, pressed && { opacity: 0.75 }]}>
                <View style={s.productIcon}>
                  <Text style={s.productInitial}>{item.product?.name.charAt(0).toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.productName} numberOfLines={1}>
                    {item.product?.name}
                  </Text>
                  <Text style={[s.productMeta, low && { color: colors.warning }]}>
                    {item.product?.reference} · {item.quantity_available} en stock
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Text style={s.productPrice}>{money(item.min_price)}</Text>
                  {inCart > 0 ? (
                    <View style={s.qtyBadge}>
                      <Text style={s.qtyBadgeText}>× {inCart}</Text>
                    </View>
                  ) : (
                    <Ionicons name="add-circle" size={26} color={colors.accent} />
                  )}
                </View>
              </Pressable>
            );
          }}
        />
      )}

      {count > 0 && (
        <View style={s.cartBar}>
          <Pressable style={s.cartButton} onPress={() => setCheckoutOpen(true)}>
            <View style={s.cartCount}>
              <Text style={s.cartCountText}>{count}</Text>
            </View>
            <Text style={s.cartLabel}>Voir le panier</Text>
            <Text style={s.cartTotal}>{money(subtotal)}</Text>
          </Pressable>
        </View>
      )}

      <Checkout
        visible={checkoutOpen}
        cart={cart}
        setCart={setCart}
        shopId={shopId!}
        sessionId={session.id}
        onClose={() => setCheckoutOpen(false)}
        onDone={(sale) => {
          haptic('success');
          setCheckoutOpen(false);
          setCart([]);
          setDone(sale);
          load();
        }}
      />

      <Modal visible={!!done} transparent animationType="fade" onRequestClose={() => setDone(null)}>
        <View style={s.overlay}>
          <View style={s.successCard}>
            <View style={s.successIcon}>
              <Ionicons name="checkmark" size={40} color="#fff" />
            </View>
            <Text style={s.successTitle}>Vente enregistrée</Text>
            <Text style={s.successAmount}>{done && money(done.total)}</Text>
            <Text style={s.successMeta}>
              {done?.sale_number} · {done && PAYMENT_LABEL[done.payment_method]}
            </Text>
            <Button title="Nouvelle vente" icon="add" onPress={() => setDone(null)} style={{ alignSelf: 'stretch', marginTop: 8 }} />
            <Button
              title="Voir le reçu"
              variant="ghost"
              onPress={() => {
                const id = done!.id;
                setDone(null);
                router.push(`/vente/${id}`);
              }}
              style={{ alignSelf: 'stretch' }}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

function Checkout({
  visible,
  cart,
  setCart,
  shopId,
  sessionId,
  onClose,
  onDone,
}: {
  visible: boolean;
  cart: CartLine[];
  setCart: React.Dispatch<React.SetStateAction<CartLine[]>>;
  shopId: number;
  sessionId: number;
  onClose: () => void;
  onDone: (sale: Sale) => void;
}) {
  const [payment, setPayment] = useState<PaymentMethod>('cash');
  const [discount, setDiscount] = useState('');
  const [customer, setCustomer] = useState('');
  const [received, setReceived] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const subtotal = cart.reduce((n, l) => n + l.quantity * Number(l.unitPrice || 0), 0);
  const total = Math.max(0, subtotal - Number(discount || 0));
  const change = Number(received || 0) - total;

  function update(id: number, patch: Partial<CartLine>) {
    setCart((prev) => prev.map((l) => (l.batch.id === id ? { ...l, ...patch } : l)));
  }

  function step(line: CartLine, delta: number) {
    const q = line.quantity + delta;
    if (q <= 0) setCart((prev) => prev.filter((l) => l.batch.id !== line.batch.id));
    else if (q <= line.batch.quantity_available) update(line.batch.id, { quantity: q });
    if (cart.length === 1 && q <= 0) onClose();
  }

  async function submit() {
    const below = cart.find((l) => Number(l.unitPrice) < Number(l.batch.min_price));
    if (below) {
      setError(`Prix trop bas pour ${below.batch.product?.name} : minimum ${money(below.batch.min_price)}.`);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const sale = await api.post<Sale>('/sales', {
        shop_id: shopId,
        cash_session_id: sessionId,
        payment_method: payment,
        customer_name: customer.trim() || null,
        discount: Number(discount || 0),
        tax_rate: 18,
        items: cart.map((l) => ({ product_batch_id: l.batch.id, quantity: l.quantity, unit_price: Number(l.unitPrice) })),
      });
      setDiscount('');
      setCustomer('');
      setReceived('');
      setPayment('cash');
      onDone(sale);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'La vente n’a pas pu être enregistrée.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
        <View style={s.sheetHeader}>
          <Text style={s.sheetTitle}>Panier</Text>
          <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Fermer">
            <Ionicons name="close" size={28} color={colors.muted} />
          </Pressable>
        </View>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }} keyboardShouldPersistTaps="handled">
            {cart.map((line) => {
              const tooLow = Number(line.unitPrice) < Number(line.batch.min_price);
              return (
                <View key={line.batch.id} style={s.line}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.productName} numberOfLines={1}>
                        {line.batch.product?.name}
                      </Text>
                      <Text style={s.productMeta}>Min. {money(line.batch.min_price)}</Text>
                    </View>
                    <View style={s.stepper}>
                      <Pressable onPress={() => step(line, -1)} style={s.stepBtn} accessibilityLabel="Retirer un">
                        <Ionicons name={line.quantity === 1 ? 'trash-outline' : 'remove'} size={20} color={colors.accentDeep} />
                      </Pressable>
                      <Text style={s.stepQty}>{line.quantity}</Text>
                      <Pressable onPress={() => step(line, 1)} style={s.stepBtn} accessibilityLabel="Ajouter un">
                        <Ionicons name="add" size={20} color={colors.accentDeep} />
                      </Pressable>
                    </View>
                  </View>
                  <View style={s.priceRow}>
                    <TextInput
                      accessibilityLabel="Prix unitaire"
                      value={line.unitPrice}
                      onChangeText={(v) => update(line.batch.id, { unitPrice: v.replace(/[^0-9]/g, '') })}
                      keyboardType="number-pad"
                      style={[s.priceInput, tooLow && { borderColor: colors.danger, color: colors.danger }]}
                    />
                    <Text style={s.priceLabel}>FCFA / unité</Text>
                    <Text style={s.lineTotal} numberOfLines={1}>
                      {money(line.quantity * Number(line.unitPrice || 0))}
                    </Text>
                  </View>
                </View>
              );
            })}

            <Text style={s.blockTitle}>Paiement</Text>
            <View style={s.chips}>
              {PAYMENTS.map((p) => (
                <Chip key={p} label={PAYMENT_LABEL[p]} active={payment === p} onPress={() => setPayment(p)} />
              ))}
            </View>

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Field label="Remise (FCFA)" value={discount} onChangeText={(v) => setDiscount(v.replace(/[^0-9]/g, ''))} keyboardType="number-pad" placeholder="0" />
              </View>
              {payment === 'cash' && (
                <View style={{ flex: 1 }}>
                  <Field label="Montant reçu" value={received} onChangeText={(v) => setReceived(v.replace(/[^0-9]/g, ''))} keyboardType="number-pad" placeholder={String(total)} />
                </View>
              )}
            </View>
            <Field label="Client (facultatif)" value={customer} onChangeText={setCustomer} placeholder="Nom du client" />

            <ErrorBanner message={error} />
          </ScrollView>

          <View style={s.summary}>
            {Number(discount) > 0 && (
              <View style={s.sumRow}>
                <Text style={s.sumLabel}>Sous-total</Text>
                <Text style={s.sumLabel}>{money(subtotal)}</Text>
              </View>
            )}
            <View style={s.sumRow}>
              <Text style={s.sumTotalLabel}>Total TTC</Text>
              <Text style={s.sumTotal}>{money(total)}</Text>
            </View>
            {payment === 'cash' && Number(received) > 0 && (
              <View style={s.sumRow}>
                <Text style={s.sumLabel}>{change >= 0 ? 'Monnaie à rendre' : 'Reste à payer'}</Text>
                <Text style={[s.sumLabel, { fontWeight: '800', color: change >= 0 ? colors.accent : colors.danger }]}>{money(Math.abs(change))}</Text>
              </View>
            )}
            <Button title={`Encaisser ${money(total)}`} icon="checkmark-circle" onPress={submit} loading={submitting} disabled={cart.length === 0} />
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const s = StyleSheet.create({
  top: { padding: 16, paddingBottom: 8, gap: 10 },
  product: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#fff',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
  },
  productActive: { borderColor: colors.accent, backgroundColor: '#f6fbf9' },
  productIcon: { width: 46, height: 46, borderRadius: 12, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  productInitial: { fontSize: 18, fontWeight: '800', color: colors.accent },
  productName: { fontSize: 15, fontWeight: '700', color: colors.text },
  productMeta: { fontSize: 13, color: colors.muted, marginTop: 2 },
  productPrice: { fontSize: 14, fontWeight: '700', color: colors.ink },
  qtyBadge: { backgroundColor: colors.accent, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  qtyBadgeText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  cartBar: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16, paddingTop: 8 },
  cartButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.accentDeep,
    borderRadius: radius.lg,
    paddingHorizontal: 16,
    minHeight: 60,
  },
  cartCount: { minWidth: 32, height: 32, borderRadius: 10, backgroundColor: colors.accentBright, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  cartCountText: { color: colors.accentDeep, fontWeight: '800', fontSize: 15 },
  cartLabel: { flex: 1, color: '#fff', fontSize: 16, fontWeight: '700' },
  cartTotal: { color: '#fff', fontSize: 17, fontWeight: '800' },
  overlay: { flex: 1, backgroundColor: 'rgba(12,51,44,0.55)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  successCard: { backgroundColor: '#fff', borderRadius: 24, padding: 24, alignItems: 'center', gap: 6, width: '100%', maxWidth: 380 },
  successIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  successTitle: { fontSize: 18, fontWeight: '700', color: colors.ink },
  successAmount: { fontSize: 32, fontWeight: '800', color: colors.ink, letterSpacing: -0.8 },
  successMeta: { fontSize: 14, color: colors.muted, marginBottom: 6 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12 },
  sheetTitle: { fontSize: 22, fontWeight: '800', color: colors.ink },
  line: { backgroundColor: '#fff', borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: 12, gap: 10 },
  stepper: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.accentSoft, borderRadius: 12 },
  stepBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  stepQty: { minWidth: 28, textAlign: 'center', fontSize: 16, fontWeight: '800', color: colors.accentDeep },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  priceLabel: { fontSize: 13, color: colors.muted },
  priceInput: {
    width: 110,
    minHeight: 40,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
  },
  lineTotal: { flex: 1, fontSize: 15, fontWeight: '800', color: colors.ink, textAlign: 'right' },
  blockTitle: { fontSize: 15, fontWeight: '700', color: colors.ink, marginTop: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  summary: { padding: 16, gap: 8, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: '#fff' },
  sumRow: { flexDirection: 'row', justifyContent: 'space-between' },
  sumLabel: { fontSize: 15, color: colors.muted },
  sumTotalLabel: { fontSize: 17, fontWeight: '700', color: colors.ink },
  sumTotal: { fontSize: 22, fontWeight: '800', color: colors.ink },
});
