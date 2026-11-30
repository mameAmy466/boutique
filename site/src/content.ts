import { useEffect, useState } from 'react'
import { API_URL } from './config'

export interface Plan {
  code: string
  name: string
  monthly_price: number
  annual_price: number
  features: Record<string, string>
}

/**
 * Copie de secours des offres (identique à database/seeders/PlanSeeder.php),
 * affichée seulement si l'API ne répond pas. Les vraies offres viennent de GET /plans.
 */
export const FALLBACK_PLANS: Plan[] = [
  {
    code: 'simple',
    name: 'Simple',
    monthly_price: 10000,
    annual_price: 100000,
    features: { max_shops: '1', max_users: '2', max_registers: '1', max_products: '500' },
  },
  {
    code: 'pro',
    name: 'Pro',
    monthly_price: 20000,
    annual_price: 200000,
    features: {
      max_shops: '5',
      max_users: '10',
      max_registers: '3',
      max_products: '5000',
      budget_enabled: 'true',
      advanced_reports_enabled: 'true',
      risk_analysis_advanced: 'true',
      excel_export: 'true',
    },
  },
  {
    code: 'pro_max',
    name: 'Pro Max',
    monthly_price: 30000,
    annual_price: 300000,
    features: {
      max_shops: '10',
      max_users: '30',
      max_registers: '10',
      max_products: 'unlimited',
      budget_enabled: 'true',
      multi_shop_dashboard: 'true',
      advanced_reports_enabled: 'true',
      risk_analysis_advanced: 'true',
      excel_export: 'true',
      transfers_enabled: 'true',
    },
  },
]

export const PLAN_AUDIENCE: Record<string, string> = {
  simple: 'Une boutique qui démarre',
  pro: 'Une équipe qui grandit',
  pro_max: 'Plusieurs points de vente',
}

let cache: Plan[] | null = null

/** Offres lues dans la base via l'API (mêmes données que l'application). */
export function usePlans(): Plan[] {
  const [plans, setPlans] = useState<Plan[]>(cache ?? FALLBACK_PLANS)
  useEffect(() => {
    if (cache) return
    let alive = true
    fetch(`${API_URL}/plans`, { headers: { Accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: Plan[]) => {
        if (!Array.isArray(data) || data.length === 0) return
        cache = data
        if (alive) setPlans(data)
      })
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [])
  return plans
}

// Même présentation que la page Offres de l'application (admin-web/src/lib/planFeatures.ts).
const FEATURE_ORDER = [
  'max_shops',
  'max_users',
  'max_registers',
  'max_products',
  'budget_enabled',
  'multi_shop_dashboard',
  'advanced_reports_enabled',
  'risk_analysis_advanced',
  'excel_export',
  'transfers_enabled',
]

function quota(value: string, one: string, many: string) {
  if (value === 'unlimited') return `${many.charAt(0).toUpperCase()}${many.slice(1)} illimités`
  const n = Number(value)
  const shown = Number.isFinite(n) ? n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f') : value
  return value === '1' ? `1 ${one}` : `Jusqu’à ${shown} ${many}`
}

const FEATURE_LABEL: Record<string, (v: string) => string | null> = {
  max_shops: (v) => quota(v, 'boutique', 'boutiques'),
  max_users: (v) => quota(v, 'utilisateur', 'utilisateurs'),
  max_registers: (v) => quota(v, 'caisse', 'caisses'),
  max_products: (v) => quota(v, 'article', 'articles'),
  budget_enabled: (v) => (v === 'true' ? 'Gestion des dépenses et budgets' : null),
  multi_shop_dashboard: (v) => (v === 'true' ? 'Tableau de bord multi-boutiques' : null),
  advanced_reports_enabled: (v) => (v === 'true' ? 'Rapports financiers détaillés' : null),
  risk_analysis_advanced: (v) => (v === 'true' ? 'Détection avancée des risques de perte' : null),
  excel_export: (v) => (v === 'true' ? 'Exports Excel / PDF' : null),
  transfers_enabled: (v) => (v === 'true' ? 'Transferts entre boutiques' : null),
}

/** Points affichés pour une offre : limites et options de la base, puis ce qui est inclus partout. */
export function planBullets(plan: Plan): string[] {
  const fromDb = FEATURE_ORDER.map((k) => (plan.features[k] === undefined ? null : FEATURE_LABEL[k](plan.features[k]))).filter(
    (x): x is string => x !== null,
  )
  return [...fromDb, 'Application mobile Android et iPhone', 'Paiements Wave, Orange Money et Free Money']
}

export function cheapestMonthly(plans: Plan[]): number {
  return Math.min(...plans.map((p) => p.monthly_price))
}

export const modules = [
  {
    title: 'Application mobile',
    text: 'Vente, stock et caisse sur Android et iPhone, avec le scan des codes-barres par l’appareil photo.',
  },
  {
    title: 'Gestion des stocks',
    text: 'Lots, réceptions, seuils et prix minimum calculé sur le coût de revient.',
  },
  {
    title: 'Ventes et caisse',
    text: 'Encaissement en espèces, Wave, Orange Money, Free Money ou carte, sessions de caisse et factures, sans vendre sous le prix minimum.',
  },
  {
    title: 'Rapports financiers',
    text: 'Dépenses, grand livre, compte de résultat, bilan et rapprochement bancaire.',
  },
  {
    title: 'Gestion multi-boutiques',
    text: 'Plusieurs magasins, équipes et transferts de stock depuis le même compte.',
  },
]

export function formatFcfa(amount: number) {
  return `${new Intl.NumberFormat('fr-FR').format(amount)} FCFA`
}
