export const APP_LOGIN_URL = import.meta.env.VITE_APP_URL ?? 'http://localhost:5173/login'

export const CONTACT = {
  phoneDisplay: '+221 77 813 01 32',
  phoneHref: 'tel:+221778130132',
  whatsapp: '221778130132',
}

/** API Laravel : les offres affichées sur le site viennent de la base de données (GET /plans). */
export const API_URL: string = import.meta.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:8000/api'

export const TRIAL_DAYS = 10
