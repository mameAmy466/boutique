import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { dateTime, money } from '../../lib/format';
import type { CashRegister, CashSession } from '../../lib/types';
import { Badge, Button, Card, Chip, ErrorBanner, Field, IconBubble, Loading, SectionTitle } from '../../components/ui';
import { colors, radius } from '../../lib/theme';

const digits = (v: string) => v.replace(/[^0-9]/g, '');

export default function CashScreen() {
  const { user, session, refreshSession } = useAuth();
  const userId = user?.id;
  const [registers, setRegisters] = useState<CashRegister[] | null>(null);
  const [history, setHistory] = useState<CashSession[]>([]);
  const [busy_by, setBusyBy] = useState<Record<number, string>>({});
  const [current, setCurrent] = useState<CashSession | null>(null);
  const [registerId, setRegisterId] = useState<number | null>(null);
  const [opening, setOpening] = useState('');
  const [declared, setDeclared] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [closed, setClosed] = useState<CashSession | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [regs, sessions] = await Promise.all([api.get<CashRegister[]>('/cash-registers'), api.get<CashSession[]>('/cash-sessions')]);
      await refreshSession();
      // Caisses déjà ouvertes par un autre utilisateur : on ne peut pas les ouvrir.
      const taken: Record<number, string> = {};
      for (const ses of sessions) {
        if (ses.status === 'open' && ses.user_id !== userId) taken[ses.cash_register_id] = ses.user?.name ?? 'un autre utilisateur';
      }
      setBusyBy(taken);
      setRegisters(regs);
      setRegisterId((cur) => (cur && !taken[cur] ? cur : (regs.find((r) => !taken[r.id])?.id ?? null)));
      setCurrent(sessions.find((s) => s.status === 'open' && s.user_id === userId) ?? null);
      setHistory(sessions.filter((s) => s.user_id === userId && s.status === 'closed').slice(0, 5));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Chargement impossible.');
      setRegisters([]);
    }
  }, [refreshSession, userId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function open() {
    if (!registerId) return;
    setBusy(true);
    setError(null);
    try {
      await api.post('/cash-sessions/open', { cash_register_id: registerId, opening_amount: Number(opening || 0) });
      setOpening('');
      setClosed(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ouverture impossible.');
    } finally {
      setBusy(false);
    }
  }

  async function close() {
    if (!current) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.post<CashSession>(`/cash-sessions/${current.id}/close`, { declared_amount: Number(declared || 0) });
      setDeclared('');
      setClosed(res);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Clôture impossible.');
    } finally {
      setBusy(false);
    }
  }

  if (registers === null) return <Loading />;

  const active = current ?? session;

  return (
    <ScrollView
      contentContainerStyle={st.container}
      keyboardShouldPersistTaps="handled"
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
    >
      <ErrorBanner message={error} />

      {closed && (
        <Card style={{ gap: 8, borderColor: colors.accent }}>
          <Text style={st.title}>Caisse clôturée</Text>
          <Row label="Montant attendu" value={money(closed.expected_amount)} />
          <Row label="Montant déclaré" value={money(closed.closing_amount)} />
          <Row
            label="Écart"
            value={money(closed.difference)}
            tone={Number(closed.difference) === 0 ? 'ok' : Number(closed.difference) < 0 ? 'bad' : 'warn'}
          />
        </Card>
      )}

      {active ? (
        <>
          <View style={st.hero}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={st.heroLabel}>{active.cash_register?.name ?? 'Caisse'}</Text>
              <Badge label="Ouverte" tone="success" />
            </View>
            <Text style={st.heroValue}>{money(Number(active.opening_amount) + Number(active.sales_sum_total ?? 0))}</Text>
            <Text style={st.heroSub}>Montant théorique (fond + ventes)</Text>
            <View style={st.heroRow}>
              <Stat label="Fond de caisse" value={money(active.opening_amount)} />
              <Stat label="Ventes" value={`${active.sales_count ?? 0}`} />
              <Stat label="Encaissé" value={money(active.sales_sum_total ?? 0)} />
            </View>
            <Text style={st.heroSub}>Ouverte {dateTime(active.opened_at).toLowerCase()}</Text>
          </View>

          <Button title="Encaisser une vente" icon="cart" onPress={() => router.navigate('/vendre')} />

          <Card style={{ gap: 12 }}>
            <Text style={st.title}>Clôturer la caisse</Text>
            <Text style={st.meta}>Comptez l’argent présent dans la caisse et saisissez le montant. L’écart sera calculé automatiquement.</Text>
            <Field label="Montant compté (FCFA)" value={declared} onChangeText={(v) => setDeclared(digits(v))} keyboardType="number-pad" placeholder="0" />
            <Button title="Clôturer" icon="lock-closed" variant="secondary" onPress={close} loading={busy} disabled={declared === ''} />
          </Card>
        </>
      ) : (
        <Card style={{ gap: 14 }}>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <IconBubble name="wallet" />
            <View style={{ flex: 1 }}>
              <Text style={st.title}>Ouvrir ma caisse</Text>
              <Text style={st.meta}>Indiquez le fond de caisse pour commencer la journée.</Text>
            </View>
          </View>
          {registers.length === 0 ? (
            <Text style={st.meta}>Aucune caisse n’est configurée pour votre boutique. Demandez à votre administrateur d’en créer une.</Text>
          ) : (
            <>
              {registers.length > 1 && (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {registers
                    .filter((r) => !busy_by[r.id])
                    .map((r) => (
                      <Chip key={r.id} label={r.shop && !user?.shop_id ? `${r.name} · ${r.shop.name}` : r.name} active={registerId === r.id} onPress={() => setRegisterId(r.id)} />
                    ))}
                </View>
              )}
              {registers
                .filter((r) => busy_by[r.id])
                .map((r) => (
                  <Text key={r.id} style={st.meta}>
                    🔒 {r.name} est déjà ouverte par {busy_by[r.id]}.
                  </Text>
                ))}
              <Field label="Fond de caisse (FCFA)" value={opening} onChangeText={(v) => setOpening(digits(v))} keyboardType="number-pad" placeholder="Ex. 20 000" />
              {registerId ? (
                <Button title="Ouvrir la caisse" icon="lock-open" onPress={open} loading={busy} />
              ) : (
                <Text style={st.meta}>Toutes les caisses sont occupées. Demandez à la personne de clôturer sa caisse, ou à l’administrateur d’en créer une autre.</Text>
              )}
            </>
          )}
        </Card>
      )}

      {history.length > 0 && (
        <>
          <SectionTitle>Mes dernières sessions</SectionTitle>
          {history.map((h) => (
            <Card key={h.id} style={{ gap: 4 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={st.name}>{h.closed_at ? dateTime(h.closed_at) : ''}</Text>
                <Text style={st.name}>{money(h.sales_sum_total ?? 0)}</Text>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={st.meta}>
                  {h.cash_register?.name} · {h.sales_count ?? 0} ventes
                </Text>
                <Text style={[st.meta, { color: Number(h.difference) === 0 ? colors.accent : colors.danger, fontWeight: '700' }]}>
                  Écart {money(h.difference)}
                </Text>
              </View>
            </Card>
          ))}
        </>
      )}
    </ScrollView>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <Text style={st.statLabel}>{label}</Text>
      <Text style={st.statValue}>{value}</Text>
    </View>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone?: 'ok' | 'warn' | 'bad' }) {
  const color = tone === 'ok' ? colors.accent : tone === 'bad' ? colors.danger : tone === 'warn' ? colors.warning : colors.text;
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <Text style={st.meta}>{label}</Text>
      <Text style={[st.name, { color }]}>{value}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  container: { padding: 16, gap: 14, paddingBottom: 40 },
  title: { fontSize: 17, fontWeight: '800', color: colors.ink },
  name: { fontSize: 15, fontWeight: '700', color: colors.text },
  meta: { fontSize: 13, color: colors.muted },
  hero: { backgroundColor: colors.accentDeep, borderRadius: radius.lg, padding: 20, gap: 4 },
  heroLabel: { color: '#bfe6d8', fontSize: 15, fontWeight: '700' },
  heroValue: { color: '#fff', fontSize: 32, fontWeight: '800', letterSpacing: -0.8, marginTop: 6 },
  heroSub: { color: '#9fd3c1', fontSize: 13 },
  heroRow: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 14 },
  statLabel: { color: '#9fd3c1', fontSize: 12 },
  statValue: { color: '#fff', fontSize: 15, fontWeight: '700', marginTop: 2 },
});
