# MyBoutique — application mobile

Application Android et iPhone pour **vendre** et **gérer le stock** au quotidien.
Elle se connecte à la même API Laravel que l'administration web : les ventes,
les caisses et le stock sont les mêmes partout.

![Aperçu des écrans](docs/apercu.png)

## Fonctionnalités

| Écran | Ce qu'on y fait | Qui |
| --- | --- | --- |
| **Accueil** | Ventes du jour, de la semaine et du mois, graphique sur 14 jours, produits les plus vendus, alertes de stock | Tous |
| **Vendre** | Catalogue des produits en stock, recherche, **scan du code-barres**, panier, prix modifiable (jamais sous le prix minimum), remise, monnaie à rendre, paiement Espèces / Wave / Orange Money / Free Money / Carte | Tous |
| **Ventes** | Historique avec recherche et filtre par moyen de paiement, reçu détaillé, **partage du reçu** (WhatsApp, SMS…), annulation avec motif | Annulation : admins |
| **Stock** | Stock par produit, filtres « stock bas » et « rupture », détail de chaque lot, **inventaire** (quantité comptée + motif), **réception** de marchandise avec calcul du prix minimum | Inventaire et réception : admins |
| **Caisse** | Ouverture avec fond de caisse, suivi en direct, clôture avec calcul de l'écart, dernières sessions | Tous |

Les droits viennent du serveur : un caissier ne voit pas les coûts d'achat et ne peut ni annuler une vente,
ni faire un inventaire, ni réceptionner du stock.

## Lancer l'application en développement

Prérequis : Node.js 20+ et l'application **Expo Go** sur le téléphone (Play Store / App Store).
Tous les modules utilisés (caméra, stockage sécurisé, vibrations) sont inclus dans Expo Go.

```bash
cd mobile
npm install
```

L'app doit joindre l'API. Sur un téléphone, `127.0.0.1` désigne le téléphone lui-même :
indiquez l'adresse IP de l'ordinateur qui fait tourner Laravel (même réseau Wi-Fi) ou l'URL de production.

```bash
# côté Laravel, écouter sur le réseau local
php artisan serve --host=0.0.0.0 --port=8000
```

```bash
# côté mobile (remplacer par l'IP de votre ordinateur)
EXPO_PUBLIC_API_URL=http://192.168.1.20:8000/api npx expo start
```

Scannez le QR code affiché avec l'appareil photo (iPhone) ou avec Expo Go (Android).
L'adresse par défaut peut aussi être changée dans `app.json` → `expo.extra.apiUrl`.

## Publier sur le Play Store et l'App Store

La compilation se fait dans le cloud avec EAS (pas besoin d'Android Studio ni de Xcode) :

```bash
npx eas-cli@latest login
npx eas-cli@latest build --platform android   # fichier .aab pour le Play Store
npx eas-cli@latest build --platform ios       # nécessite un compte Apple Developer
```

Avant de publier : mettre l'URL de production de l'API dans `app.json` (`extra.apiUrl`)
et vérifier les identifiants `com.myboutique.app` (Android `package`, iOS `bundleIdentifier`).

## Code

- `src/app/` — les écrans (Expo Router : un fichier = un écran, `(tabs)` = barre d'onglets)
- `src/lib/api.ts` — appels à l'API Laravel (jeton Sanctum gardé dans le trousseau sécurisé)
- `src/lib/auth.tsx` — connexion, utilisateur et session de caisse en cours
- `src/components/ui.tsx` — boutons, champs, cartes aux couleurs MyBoutique

```bash
npm run typecheck   # TypeScript
npm run lint        # ESLint (config Expo)
npm run web         # aperçu dans le navigateur
```
