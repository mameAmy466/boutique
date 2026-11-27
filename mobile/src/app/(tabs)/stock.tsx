import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { compactMoney } from '../../lib/format';
import { onNextScan } from '../../lib/scanBus';
import type { ProductBatch } from '../../lib/types';
import { Badge, Chip, EmptyState, ErrorBanner, Loading, SearchBar } from '../../components/ui';
import { colors, radius } from '../../lib/theme';

type Filter = 'tous' | 'alerte' | 'rupture';

interface ProductStock {
  key: string;
  name: string;
  reference: string;
  minStock: number;
  shopName?: string;
  available: number;
  value: number;
  batches: ProductBatch[];
}

export default function StockScreen() {
  const { isAdmin, isSuperAdmin } = useAuth();
  const params = useLocalSearchParams<{ filtre?: string }>();
  const [batches, setBatches] = useState<ProductBatch[] | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('tous');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Ouvert depuis l'alerte de l'accueil : on applique le filtre (une fois par changement de paramètre).
  const [seenFiltre, setSeenFiltre] = useState<string | undefined>(undefined);
  if (params.filtre !== seenFiltre) {
    setSeenFiltre(params.filtre);
    if (params.filtre === 'alerte') setFilter('alerte');
  }

  const load = useCallback(async () => {
    try {
      setBatches(await api.get<ProductBatch[]>('/stocks'));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Chargement impossible.');
      setBatches([]);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const products = useMemo(() => {
    const map = new Map<string, ProductStock>();
    for (const b of batches ?? []) {
      const key = `${b.shop_id}-${b.product_id}`;
      const p =
        map.get(key) ??
        ({
          key,
          name: b.product?.name ?? `Produit #${b.product_id}`,
          reference: b.product?.reference ?? '',
          minStock: b.product?.min_stock ?? 0,
          shopName: b.shop?.name,
          available: 0,
          value: 0,
          batches: [],
        } satisfies ProductStock);
      p.available += b.quantity_available;
      p.value += b.quantity_available * Number(b.cost_price);
      p.batches.push(b);
      map.set(key, p);
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  }, [batches]);

  const counts = useMemo(
    () => ({
      rupture: products.filter((p) => p.available === 0).length,
      alerte: products.filter((p) => p.available > 0 && p.available <= p.minStock).length,
    }),
    [products],
  );

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (filter === 'rupture' && p.available !== 0) return false;
      if (filter === 'alerte' && !(p.available <= p.minStock)) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.reference.toLowerCase().includes(q) ||
        p.batches.some((b) => b.batch_code.toLowerCase().includes(q))
      );
    });
  }, [products, search, filter]);

  const totalValue = products.reduce((n, p) => n + p.value, 0);

  function scan() {
    onNextScan((code) => {
      setFilter('tous');
      setSearch(code);
    });
    router.push('/scanner');
  }

  return (
    <View style={{ flex: 1 }}>
      <View style={st.top}>
        <SearchBar value={search} onChangeText={setSearch} placeholder="Produit, référence ou code de lot" onScan={scan} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Chip label="Tous" active={filter === 'tous'} onPress={() => setFilter('tous')} />
          <Chip label={`Stock bas · ${counts.alerte}`} active={filter === 'alerte'} onPress={() => setFilter('alerte')} />
          <Chip label={`Rupture · ${counts.rupture}`} active={filter === 'rupture'} onPress={() => setFilter('rupture')} />
        </View>
        <ErrorBanner message={error} />
      </View>

      {batches === null ? (
        <Loading />
      ) : (
        <FlatList
          data={visible}
          keyExtractor={(p) => p.key}
          contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 10, paddingBottom: isAdmin ? 100 : 24 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              tintColor={colors.accent}
              onRefresh={async () => {
                setRefreshing(true);
                await load();
                setRefreshing(false);
              }}
            />
          }
          ListHeaderComponent={
            products.length > 0 ? (
              <View style={st.summary}>
                <View>
                  <Text style={st.summaryLabel}>Produits</Text>
                  <Text style={st.summaryValue}>{products.length}</Text>
                </View>
                <View>
                  <Text style={st.summaryLabel}>Unités en stock</Text>
                  <Text style={st.summaryValue}>{products.reduce((n, p) => n + p.available, 0)}</Text>
                </View>
                <View>
                  <Text style={st.summaryLabel}>Valeur (coût)</Text>
                  <Text style={st.summaryValue}>{compactMoney(totalValue)}</Text>
                </View>
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            <EmptyState
              icon="cube-outline"
              title={filter === 'tous' ? 'Aucun produit' : 'Rien à signaler'}
              text={filter === 'tous' ? 'Réceptionnez votre premier stock.' : 'Aucun produit dans cette catégorie.'}
            />
          }
          renderItem={({ item }) => {
            const out = item.available === 0;
            const low = !out && item.available <= item.minStock;
            const isOpen = expanded === item.key;
            const single = item.batches.length === 1;
            return (
              <View style={st.card}>
                <Pressable
                  style={st.row}
                  onPress={() => (single ? router.push(`/lot/${item.batches[0].id}`) : setExpanded(isOpen ? null : item.key))}
                >
                  <View style={[st.level, { backgroundColor: out ? colors.danger : low ? colors.warning : colors.accentBright }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={st.name} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={st.meta} numberOfLines={1}>
                      {item.reference}
                      {isSuperAdmin && item.shopName ? ` · ${item.shopName}` : ''}
                      {single ? '' : ` · ${item.batches.length} lots`}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    <Text style={[st.qty, out && { color: colors.danger }]}>{item.available}</Text>
                    {out ? <Badge label="Rupture" tone="danger" /> : low ? <Badge label="Stock bas" tone="warning" /> : <Text style={st.meta}>en stock</Text>}
                  </View>
                  <Ionicons name={single ? 'chevron-forward' : isOpen ? 'chevron-up' : 'chevron-down'} size={18} color="#b0bab7" />
                </Pressable>
                {isOpen &&
                  item.batches.map((b) => (
                    <Pressable key={b.id} style={st.batch} onPress={() => router.push(`/lot/${b.id}`)}>
                      <Text style={st.batchCode}>{b.batch_code}</Text>
                      <Text style={st.meta}>{b.quantity_available} dispo.</Text>
                      <Ionicons name="chevron-forward" size={16} color="#b0bab7" />
                    </Pressable>
                  ))}
              </View>
            );
          }}
        />
      )}

      {isAdmin && (
        <Pressable style={st.fab} onPress={() => router.push('/reception')} accessibilityLabel="Réceptionner du stock">
          <Ionicons name="add" size={24} color="#fff" />
          <Text style={st.fabText}>Réception</Text>
        </Pressable>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  top: { padding: 16, paddingBottom: 8, gap: 10 },
  summary: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: colors.accentSoft, borderRadius: radius.md, padding: 14, marginBottom: 2 },
  summaryLabel: { fontSize: 12, color: colors.accentDeep },
  summaryValue: { fontSize: 18, fontWeight: '800', color: colors.accentDeep, marginTop: 2 },
  card: { backgroundColor: '#fff', borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  level: { width: 6, alignSelf: 'stretch', borderRadius: 3 },
  name: { fontSize: 15, fontWeight: '700', color: colors.text },
  meta: { fontSize: 13, color: colors.muted },
  qty: { fontSize: 20, fontWeight: '800', color: colors.ink },
  batch: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 30, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.border },
  batchCode: { flex: 1, fontSize: 14, fontWeight: '600', color: colors.accentDeep },
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.accent,
    borderRadius: radius.pill,
    paddingHorizontal: 20,
    height: 54,
  },
  fabText: { color: '#fff', fontWeight: '700', fontSize: 16 },
});
