import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, useNavigation } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { compactMoney, money, shortDay } from '../../lib/format';
import type { DashboardFigures } from '../../lib/types';
import { Card, ErrorBanner, IconBubble, Loading, SectionTitle, styles as ui } from '../../components/ui';
import { colors, radius } from '../../lib/theme';

export default function HomeScreen() {
  const { user, session, isAdmin, signOut } = useAuth();
  const navigation = useNavigation();
  const shopId = user?.shop_id;
  const [data, setData] = useState<DashboardFigures | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const path = shopId ? `/dashboard/shop/${shopId}` : '/dashboard/general';
      setData(await api.get<DashboardFigures>(path));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Chargement impossible.');
    }
  }, [shopId]);

  useFocusEffect(
    useCallback(() => {
      load();
      navigation.setOptions({
        headerRight: () => (
          <Pressable onPress={signOut} hitSlop={12} style={{ marginRight: 16 }} accessibilityLabel="Se déconnecter">
            <Ionicons name="log-out-outline" size={24} color={colors.muted} />
          </Pressable>
        ),
      });
    }, [load, navigation, signOut]),
  );

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  if (!data && !error) return <Loading />;

  const trend = data?.sales_trend.slice(-14) ?? [];
  const max = Math.max(1, ...trend.map((p) => p.total));
  const firstName = user?.name.split(' ')[0] ?? '';

  return (
    <ScrollView
      contentContainerStyle={s.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
    >
      <View>
        <Text style={s.hello}>Bonjour {firstName} 👋</Text>
        <Text style={s.shop}>{data?.shop?.name ?? user?.shop?.name ?? 'Toutes les boutiques'}</Text>
      </View>

      <ErrorBanner message={error} />

      {data && (
        <>
          <View style={s.hero}>
            <Text style={s.heroLabel}>Ventes du jour</Text>
            <Text style={s.heroValue}>{money(data.revenue.today)}</Text>
            <View style={s.heroRow}>
              <View>
                <Text style={s.heroSmallLabel}>Cette semaine</Text>
                <Text style={s.heroSmall}>{compactMoney(data.revenue.this_week)} FCFA</Text>
              </View>
              <View>
                <Text style={s.heroSmallLabel}>Ce mois</Text>
                <Text style={s.heroSmall}>{compactMoney(data.revenue.this_month)} FCFA</Text>
              </View>
              {isAdmin && (
                <View>
                  <Text style={s.heroSmallLabel}>Marge brute</Text>
                  <Text style={s.heroSmall}>{compactMoney(data.gross_profit)} FCFA</Text>
                </View>
              )}
            </View>
          </View>

          <View style={s.actions}>
            <QuickAction icon="cart" label="Nouvelle vente" onPress={() => router.navigate('/vendre')} />
            <QuickAction icon="cube" label="Voir le stock" onPress={() => router.navigate('/stock')} />
            {isAdmin ? (
              <QuickAction icon="download" label="Réception" onPress={() => router.push('/reception')} />
            ) : (
              <QuickAction icon="wallet" label="Ma caisse" onPress={() => router.navigate('/caisse')} />
            )}
          </View>

          {!session && (
            <Pressable onPress={() => router.navigate('/caisse')}>
              <Card style={s.notice}>
                <IconBubble name="lock-closed" tone="warning" />
                <View style={{ flex: 1 }}>
                  <Text style={s.noticeTitle}>Aucune caisse ouverte</Text>
                  <Text style={s.noticeText}>Ouvrez votre caisse pour commencer à vendre.</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={colors.muted} />
              </Card>
            </Pressable>
          )}

          {(data.alerts.low_stock > 0 || data.alerts.out_of_stock > 0) && (
            <Pressable onPress={() => router.navigate({ pathname: '/stock', params: { filtre: 'alerte' } })}>
              <Card style={s.notice}>
                <IconBubble name="warning" tone="danger" />
                <View style={{ flex: 1 }}>
                  <Text style={s.noticeTitle}>Alertes de stock</Text>
                  <Text style={s.noticeText}>
                    {data.alerts.out_of_stock} en rupture · {data.alerts.low_stock} stock bas
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={colors.muted} />
              </Card>
            </Pressable>
          )}

          <SectionTitle>Ventes des 14 derniers jours</SectionTitle>
          <Card>
            {trend.length === 0 ? (
              <Text style={ui.emptyText}>Pas encore de vente sur la période.</Text>
            ) : (
              <>
                <View style={s.chart}>
                  {trend.map((p) => (
                    <View key={p.date} style={s.barWrap}>
                      <View style={[s.bar, { height: `${Math.max(4, (p.total / max) * 100)}%` }]} />
                    </View>
                  ))}
                </View>
                <View style={s.chartLegend}>
                  <Text style={s.legend}>{shortDay(trend[0].date)}</Text>
                  <Text style={s.legend}>Max {compactMoney(max)} FCFA</Text>
                  <Text style={s.legend}>{shortDay(trend[trend.length - 1].date)}</Text>
                </View>
              </>
            )}
          </Card>

          <SectionTitle>Produits les plus vendus</SectionTitle>
          <Card style={{ paddingVertical: 4 }}>
            {data.top_products.length === 0 && <Text style={[ui.emptyText, { padding: 12 }]}>Aucune vente ce mois-ci.</Text>}
            {data.top_products.slice(0, 5).map((p, i) => (
              <View key={p.product_id} style={[s.topRow, i > 0 && s.divider]}>
                <Text style={s.rank}>{i + 1}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={s.topName} numberOfLines={1}>
                    {p.name}
                  </Text>
                  <Text style={s.topQty}>{p.quantity} vendus</Text>
                </View>
                <Text style={s.topRevenue}>{money(p.revenue)}</Text>
              </View>
            ))}
          </Card>

          <View style={s.miniRow}>
            <Card style={s.mini}>
              <Text style={s.miniLabel}>Valeur du stock</Text>
              <Text style={s.miniValue}>{compactMoney(data.stock.value)} FCFA</Text>
            </Card>
            <Card style={s.mini}>
              <Text style={s.miniLabel}>Caisses ouvertes</Text>
              <Text style={s.miniValue}>{data.cash_sessions.open}</Text>
            </Card>
          </View>
        </>
      )}
    </ScrollView>
  );
}

function QuickAction({ icon, label, onPress }: { icon: 'cart' | 'cube' | 'download' | 'wallet'; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.action, pressed && { opacity: 0.7 }]}>
      <View style={s.actionIcon}>
        <Ionicons name={icon} size={22} color={colors.accent} />
      </View>
      <Text style={s.actionLabel}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  container: { padding: 16, gap: 14, paddingBottom: 32 },
  hello: { fontSize: 15, color: colors.muted },
  shop: { fontSize: 22, fontWeight: '800', color: colors.ink, marginTop: 2 },
  hero: { backgroundColor: colors.accentDeep, borderRadius: radius.lg, padding: 20, gap: 4 },
  heroLabel: { color: '#bfe6d8', fontSize: 14, fontWeight: '600' },
  heroValue: { color: '#fff', fontSize: 32, fontWeight: '800', letterSpacing: -0.8 },
  heroRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14 },
  heroSmallLabel: { color: '#9fd3c1', fontSize: 12 },
  heroSmall: { color: '#fff', fontSize: 16, fontWeight: '700', marginTop: 2 },
  actions: { flexDirection: 'row', gap: 10 },
  action: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 14,
    alignItems: 'center',
    gap: 8,
  },
  actionIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  actionLabel: { fontSize: 13, fontWeight: '600', color: colors.ink },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  noticeTitle: { fontSize: 15, fontWeight: '700', color: colors.ink },
  noticeText: { fontSize: 13, color: colors.muted, marginTop: 2 },
  chart: { height: 110, flexDirection: 'row', alignItems: 'flex-end', gap: 5 },
  barWrap: { flex: 1, height: '100%', justifyContent: 'flex-end' },
  bar: { backgroundColor: colors.accent, borderRadius: 4, minHeight: 4 },
  chartLegend: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  legend: { fontSize: 12, color: colors.muted },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  rank: { width: 26, height: 26, borderRadius: 8, backgroundColor: colors.accentSoft, color: colors.accentDeep, textAlign: 'center', lineHeight: 26, fontWeight: '800', overflow: 'hidden' },
  topName: { fontSize: 15, fontWeight: '600', color: colors.text },
  topQty: { fontSize: 13, color: colors.muted },
  topRevenue: { fontSize: 14, fontWeight: '700', color: colors.ink },
  miniRow: { flexDirection: 'row', gap: 10 },
  mini: { flex: 1, gap: 4 },
  miniLabel: { fontSize: 13, color: colors.muted },
  miniValue: { fontSize: 18, fontWeight: '800', color: colors.ink },
});
