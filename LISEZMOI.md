# Mes dépenses

Application de suivi des dépenses au quotidien, en FCFA, organisée par **période de paie**.

- **Installable** sur téléphone et ordinateur (PWA) et **utilisable sans internet**.
- **Base locale** (IndexedDB) sur chaque appareil, **synchronisée** avec une base PostgreSQL hébergée chez **Supabase**.
- Connexion par **code reçu par e-mail**, sans mot de passe. Chaque personne ne voit que ses propres données, ce que la base garantit elle-même (Row Level Security).

## Fonctions

- **Saisie d'une dépense** : montant, date, catégorie (avec création d'une catégorie via « Autre »), description, commerçant, moyen de paiement (espèces, mobile money, carte…), type essentiel ou plaisir, récurrence (quotidienne, hebdomadaire, mensuelle) et tags.
- **Historique** : filtres par période, catégorie, paiement et type, plus une recherche.
- **Dashboard par période de paie** :
  - total, budget restant, comparaison avec la période précédente, moyenne par jour et projection ;
  - courbe du cumul ;
  - répartition par catégorie et budgets par catégorie ;
  - six dernières périodes ;
  - part essentiel / plaisir et moyens de paiement ;
  - plus grosses dépenses ;
  - dépenses récurrentes à saisir.
- **Réglages** :
  - budget et catégories (renommer, changer la couleur, fixer un budget, supprimer) ;
  - jour de paie habituel (25 par défaut) et date réelle de chaque paie ;
  - export et import CSV ;
  - données d'exemple.

## Lancer en local

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # tests unitaires
npm run build      # version de production dans dist/
```

Sans configuration Supabase, l'app fonctionne en **mode local** : les données restent sur l'appareil.

## Mettre en ligne (gratuit)

### 1. Créer la base Supabase (environ 5 minutes)

1. Créez un compte sur https://supabase.com, puis un projet. Choisissez par exemple la région Europe (Paris ou Francfort).
2. Dans **SQL Editor**, collez le contenu de `supabase/schema.sql` puis cliquez sur **Run**.
3. Dans **Authentication > URL Configuration**, mettez l'adresse du site comme *Site URL*, par exemple `https://mes-depenses.vercel.app`.
4. Dans **Authentication > Emails > Templates**, modifiez les modèles **Magic Link** et **Confirm signup** pour qu'ils affichent le code, par exemple : `<p>Votre code : <strong>{{ .Token }}</strong></p>`. Ce code est indispensable sur iPhone : l'app installée sur l'écran d'accueil ne partage pas sa connexion avec Safari, où s'ouvrirait le lien.
5. Dans **Project Settings > API**, copiez la *Project URL* et la clé *anon public*.

### 2. Héberger le site sur Vercel

1. Mettez ce dossier dans un dépôt GitHub.
2. Sur https://vercel.com, cliquez sur **Add New > Project** et choisissez ce dépôt. Vercel détecte Vite tout seul.
3. Dans **Environment Variables**, ajoutez `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` avec les valeurs copiées à l'étape 1.4.
4. Cliquez sur **Deploy**.

La clé *anon* peut être publique : la sécurité repose sur les règles RLS de la base. Ne mettez **jamais** la clé *service_role* dans l'app.

### 3. Installer l'app sur le téléphone

- **Android (Chrome)** : ouvrez le site, puis menu ⋮ > **Installer l'application**.
- **iPhone (Safari)** : ouvrez le site, puis Partager > **Sur l'écran d'accueil**.

## Reprendre les données de la première version

Dans l'ancienne version, allez dans Budget et réglages > **Télécharger en CSV**. Dans la nouvelle, allez dans Réglages > **Importer un CSV**. Les catégories inconnues sont créées automatiquement.

## Architecture

| Fichier | Rôle |
|---|---|
| `src/lib/db.ts` | Base locale Dexie (IndexedDB) et opérations d'écriture |
| `src/lib/sync.ts` | Synchronisation avec Supabase : envoi des lignes modifiées, récupération des nouveautés ; la version la plus récente gagne |
| `src/lib/useSync.ts` | Déclenche la synchro après chaque saisie, au retour du réseau, à l'ouverture et toutes les 2 minutes |
| `src/lib/periods.ts` | Calcul des périodes de paie |
| `src/lib/recurrence.ts` | Occurrences dues des dépenses récurrentes |
| `src/lib/csv.ts` | Export et import CSV |
| `src/components/` | Écrans : dépenses, dashboard, réglages, compte |
| `supabase/schema.sql` | Tables PostgreSQL et règles de sécurité |

Les suppressions sont **logiques** (`deleted = true`) pour pouvoir être transmises aux autres appareils.
