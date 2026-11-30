import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { api } from '../../lib/api';
import { dateTime, money, PAYMENT_LABEL, SALE_STATUS_LABEL } from '../../lib/format';
import type { Paginated, PaymentMethod, Sale } from '../../lib/types';
import { Badge, Chip, EmptyState, ErrorBanner, IconBubble, Loading, SearchBar } from '../../components/ui';
import { colors, radius } from '../../lib/theme';

const FILTERS: (PaymentMethod | 'all')[] = ['all', 'cash', 'wave', 'orange_money', 'free_money', 'card'];

export default function SalesScreen() {
  const [sales, setSales] = useState<Sale[] | null>(null);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [search, setSearch] = useState('');
  const [payment, setPayment] = useState<PaymentMethod | 'all'>('all');
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    async (p = 1) => {
      const params = new URLSearchParams({ page: String(p) });
      if (search.trim()) params.set('search', search.trim());
      if (payment !== 'all') params.set('payment_method', payment);
      try {
        const res = await api.get<Paginated<Sale>>(`/sales?${params.toString()}`);
        setSales((prev) => (p === 1 ? res.data : [...(prev ?? []), ...res.data]));
        setPage(res.current_page);
        setLastPage(res.last_page);
        setError(null);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Chargement impossible.');
        if (p === 1) setSales([]);
      }
    },
    [search, payment],
  );

  // Recharge quand on revient sur l'onglet, et après une petite pause de frappe dans la recherche.
  useFocusEffect(
    useCallback(() => {
      load(1);
    }, [load]),
  );
  useEffect(() => {
    const t = setTimeout(() => load(1), 350);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <View style={{ flex: 1 }}>
      <View style={st.top}>
        <SearchBar value={search} onChangeText={setSearch} placeholder="N° de vente ou nom du client" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {FILTERS.map((f) => (
            <Chip key={f} label={f === 'all' ? 'Toutes' : PAYMENT_LABEL[f]} active={payment === f} onPress={() => setPayment(f)} />
          ))}
        </ScrollView>
        <ErrorBanner message={error} />
      </View>

      {sales === null ? (
        <Loading />
      ) : (
        <FlatList
          data={sales}
          keyExtractor={(s) => String(s.id)}
          contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 10 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              tintColor={colors.accent}
              onRefresh={async () => {
                setRefreshing(true);
                await load(1);
                setRefreshing(false);
              }}
            />
          }
          onEndReachedThreshold={0.4}
          onEndReached={() => page < lastPage && load(page + 1)}
          ListEmptyComponent={<EmptyState icon="receipt-outline" title="Aucune vente" text="Les ventes encaissées apparaîtront ici." />}
          renderItem={({ item }) => {
            const cancelled = item.status === 'cancelled';
            return (
              <Pressable onPress={() => router.push(`/vente/${item.id}`)} style={({ pressed }) => [st.row, pressed && { opacity: 0.75 }]}>
                <IconBubble name={cancelled ? 'close' : 'bag-check-outline'} tone={cancelled ? 'danger' : 'accent'} />
                <View style={{ flex: 1 }}>
                  <Text style={st.name} numberOfLines={1}>
                    {item.customer_name || 'Client comptoir'}
                  </Text>
                  <Text style={st.meta}>
                    {dateTime(item.created_at)} · {PAYMENT_LABEL[item.payment_method]}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Text style={[st.amount, cancelled && st.strike]}>{money(item.total)}</Text>
                  {item.status !== 'completed' ? (
                    <Badge label={SALE_STATUS_LABEL[item.status]} tone="danger" />
                  ) : (
                    <Ionicons name="chevron-forward" size={18} color="#b0bab7" />
                  )}
                </View>
              </Pressable>
            );
          }}
        />
      )}
    </View>
  );
}

const st = StyleSheet.create({
  top: { padding: 16, paddingBottom: 8, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff', borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: 12 },
  name: { fontSize: 15, fontWeight: '700', color: colors.text },
  meta: { fontSize: 13, color: colors.muted, marginTop: 2 },
  amount: { fontSize: 15, fontWeight: '800', color: colors.ink },
  strike: { textDecorationLine: 'line-through', color: colors.muted },
});
