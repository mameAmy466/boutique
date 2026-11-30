import { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { money } from '../lib/format';
import { onNextScan } from '../lib/scanBus';
import type { Product, ProductBatch, Shop } from '../lib/types';
import { Button, Card, Chip, ErrorBanner, Field, Loading, SearchBar } from '../components/ui';
import { colors, radius } from '../lib/theme';

const digits = (v: string) => v.replace(/[^0-9]/g, '');

export default function ReceptionScreen() {
  const { user, isSuperAdmin } = useAuth();
  const [products, setProducts] = useState<Product[] | null>(null);
  const [shops, setShops] = useState<Shop[]>([]);
  const [shopId, setShopId] = useState<number | null>(user?.shop_id ?? null);
  const [search, setSearch] = useState('');
  const [product, setProduct] = useState<Product | null>(null);
  const [quantity, setQuantity] = useState('');
  const [cost, setCost] = useState('');
  const [fees, setFees] = useState('');
  const [margin, setMargin] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<ProductBatch | null>(null);

  useEffect(() => {
    api.get<Product[]>('/products').then((p) => setProducts(p.filter((x) => x.status === 'active'))).catch((e) => setError(e.message));
    if (isSuperAdmin) {
      api
        .get<Shop[] | { data: Shop[] }>('/shops')
        .then((r) => {
          const list = Array.isArray(r) ? r : r.data;
          setShops(list);
          setShopId((cur) => cur ?? list[0]?.id ?? null);
        })
        .catch(() => undefined);
    }
  }, [isSuperAdmin]);

  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!products) return [];
    return products.filter((p) => !q || p.name.toLowerCase().includes(q) || p.reference.toLowerCase().includes(q)).slice(0, 8);
  }, [products, search]);

  const minPrice = Number(cost || 0) + Number(fees || 0) + Number(margin || 0);

  function scan() {
    onNextScan((code) => {
      const found = products?.find((p) => p.reference.toLowerCase() === code.trim().toLowerCase());
      if (found) setProduct(found);
      else setSearch(code);
    });
    router.push('/scanner');
  }

  async function submit() {
    if (!product || !shopId) return;
    setSaving(true);
    setError(null);
    try {
      const batch = await api.post<ProductBatch>('/stocks', {
        product_id: product.id,
        shop_id: shopId,
        quantity: Number(quantity),
        purchase_cost: Number(cost),
        additional_costs: Number(fees || 0),
        min_profit_amount: Number(margin || 0),
      });
      setDone(batch);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Réception impossible.');
    } finally {
      setSaving(false);
    }
  }

  function reset() {
    setDone(null);
    setProduct(null);
    setQuantity('');
    setCost('');
    setFees('');
    setMargin('');
    setSearch('');
  }

  if (!products && !error) return <Loading />;

  if (done) {
    return (
      <View style={st.done}>
        <View style={st.doneIcon}>
          <Ionicons name="checkmark" size={40} color="#fff" />
        </View>
        <Text style={st.doneTitle}>Stock réceptionné</Text>
        <Text style={st.meta}>
          {done.quantity_received} × {product?.name} · lot {done.batch_code}
        </Text>
        <Text style={st.meta}>Prix minimum de vente : {money(done.min_price)}</Text>
        <Button title="Nouvelle réception" icon="add" onPress={reset} style={{ alignSelf: 'stretch', marginTop: 12 }} />
        <Button title="Terminer" variant="ghost" onPress={() => router.back()} style={{ alignSelf: 'stretch' }} />
      </View>
    );
  }

  const valid = product && shopId && Number(quantity) > 0 && cost !== '';

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={st.container} keyboardShouldPersistTaps="handled">
        {isSuperAdmin && shops.length > 0 && (
          <View style={{ gap: 8 }}>
            <Text style={st.label}>Boutique</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {shops.map((s) => (
                <Chip key={s.id} label={s.name} active={shopId === s.id} onPress={() => setShopId(s.id)} />
              ))}
            </View>
          </View>
        )}

        <Text style={st.label}>Produit</Text>
        {product ? (
          <Card style={st.selected}>
            <View style={{ flex: 1 }}>
              <Text style={st.name}>{product.name}</Text>
              <Text style={st.ref}>{product.reference}</Text>
            </View>
            <Pressable onPress={() => setProduct(null)} hitSlop={10}>
              <Text style={{ color: colors.accent, fontWeight: '700' }}>Changer</Text>
            </Pressable>
          </Card>
        ) : (
          <>
            <SearchBar value={search} onChangeText={setSearch} placeholder="Nom ou référence du produit" onScan={scan} />
            <Card style={{ paddingVertical: 4 }}>
              {matches.length === 0 && <Text style={[st.ref, { padding: 12 }]}>Aucun produit. Créez-le depuis l’administration web.</Text>}
              {matches.map((p, i) => (
                <Pressable key={p.id} onPress={() => setProduct(p)} style={[st.option, i > 0 && { borderTopWidth: 1, borderTopColor: colors.border }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={st.name}>{p.name}</Text>
                    <Text style={st.ref}>{p.reference}</Text>
                  </View>
                  <Ionicons name="add-circle-outline" size={22} color={colors.accent} />
                </Pressable>
              ))}
            </Card>
          </>
        )}

        <Field label="Quantité reçue" value={quantity} onChangeText={(v) => setQuantity(digits(v))} keyboardType="number-pad" placeholder="Ex. 24" />
        <Field label="Coût d'achat unitaire (FCFA)" value={cost} onChangeText={(v) => setCost(digits(v))} keyboardType="number-pad" placeholder="Ex. 8 000" />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Field label="Frais / unité" value={fees} onChangeText={(v) => setFees(digits(v))} keyboardType="number-pad" placeholder="Transport…" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Marge min. / unité" value={margin} onChangeText={(v) => setMargin(digits(v))} keyboardType="number-pad" placeholder="0" />
          </View>
        </View>

        <View style={st.preview}>
          <Text style={st.previewLabel}>Prix minimum de vente</Text>
          <Text style={st.previewValue}>{money(minPrice)}</Text>
          <Text style={st.previewHint}>Les ventes en dessous de ce prix seront refusées.</Text>
        </View>

        <ErrorBanner message={error} />
        <Button title="Enregistrer la réception" icon="download" onPress={submit} loading={saving} disabled={!valid} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  container: { padding: 16, gap: 14, paddingBottom: 40 },
  label: { fontSize: 14, fontWeight: '600', color: colors.muted },
  name: { fontSize: 15, fontWeight: '700', color: colors.text },
  meta: { fontSize: 13, color: colors.muted, textAlign: 'center' },
  ref: { fontSize: 13, color: colors.muted },
  selected: { flexDirection: 'row', alignItems: 'center', borderColor: colors.accent },
  option: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 4 },
  preview: { backgroundColor: colors.accentSoft, borderRadius: radius.md, padding: 14, gap: 2 },
  previewLabel: { fontSize: 13, color: colors.accentDeep, fontWeight: '600' },
  previewValue: { fontSize: 24, fontWeight: '800', color: colors.accentDeep },
  previewHint: { fontSize: 12, color: colors.accentDeep },
  done: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 6 },
  doneIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  doneTitle: { fontSize: 22, fontWeight: '800', color: colors.ink },
});
