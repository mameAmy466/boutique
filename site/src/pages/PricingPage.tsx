import { useState } from 'react'
import { Link } from 'react-router-dom'
import { TRIAL_DAYS } from '../config'
import { formatFcfa, PLAN_AUDIENCE, planBullets, usePlans } from '../content'

export function PricingPage() {
  const [annual, setAnnual] = useState(false)
  const plans = usePlans()

  return (
    <section className="page">
      <p className="eyebrow">Tarifs</p>
      <h1>Simple, Pro et Pro Max.</h1>
      <p className="lede">
        Chaque offre comprend l’administration sur ordinateur et l’application mobile. L’application s’ouvre après
        connexion, avec l’abonnement choisi.
      </p>
      <p className="trial-banner">
        <strong>{TRIAL_DAYS} jours d’essai gratuit</strong> sur l’offre de votre choix, sans engagement.
      </p>
      <div className="billing" role="group" aria-label="Période de facturation">
        <button type="button" className={annual ? '' : 'is-on'} onClick={() => setAnnual(false)}>
          Mensuel
        </button>
        <button type="button" className={annual ? 'is-on' : ''} onClick={() => setAnnual(true)}>
          Annuel
        </button>
      </div>
      <div className="price-grid">
        {plans.map((plan) => (
          <article key={plan.code} className={plan.code === 'pro' ? 'price featured' : 'price'}>
            <h2>{plan.name}</h2>
            <p className="audience">{PLAN_AUDIENCE[plan.code] ?? ''}</p>
            <p className="amount">
              {formatFcfa(annual ? plan.annual_price : plan.monthly_price)}
              <span>{annual ? '/ an' : '/ mois'}</span>
            </p>
            <ul>
              {planBullets(plan).map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
            <Link className="btn btn-accent" to={`/contact?offre=${plan.code}`}>
              Commencer l’essai
            </Link>
          </article>
        ))}
      </div>
    </section>
  )
}
