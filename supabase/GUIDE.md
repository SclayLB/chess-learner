# Guide d'intégration Supabase

Supabase est **100% gratuit** pour ce projet :
- $0/mois
- 500 MB de base de données
- 50,000 utilisateurs mensuels
- Requêtes API illimitées

## Activation en 3 étapes (5 minutes)

### Étape 1 : Créer un projet Supabase

1. Allez sur [supabase.com](https://supabase.com)
2. Cliquez sur **"Start your project"** ou **"New project"**
3. Connectez-vous avec GitHub (recommandé)
4. Créez un nouveau projet :
   - **Name** : `chess-learner`
   - **Database Password** : Choisissez un mot de passe fort
   - **Region** : Choisissez la plus proche (ex: `eu-west-1` pour l'Europe)
5. Cliquez sur **"Create new project"**
6. Attendez 2-3 minutes que le projet soit créé

### Étape 2 : Exécuter le schéma SQL

1. Dans votre projet Supabase, allez dans **SQL Editor** (menu de gauche)
2. Cliquez sur **"New query"**
3. Copiez-collez le contenu du fichier `supabase/schema.sql`
4. Cliquez sur **"Run"** pour exécuter
5. Vérifiez que la table `analyses` a été créée dans **Table Editor**

### Étape 3 : Configurer Vercel

1. Allez sur [vercel.com/dashboard](https://vercel.com/dashboard)
2. Sélectionnez votre projet **chess-learner**
3. Allez dans **Settings** → **Environment Variables**
4. Ajoutez les deux variables :

   | Name | Value |
   |------|-------|
   | `NEXT_PUBLIC_SUPABASE_URL` | `https://votre-projet.supabase.co` |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `votre-cle-anon-publique` |

   Pour trouver ces valeurs :
   - Dans Supabase : **Project Settings** → **API**
   - Copiez **Project URL** et **anon public key**

5. Cliquez sur **"Save"**
6. Allez dans **Deployments** → **Redeploy** pour appliquer les changements

## Vérification

Une fois configuré, chaque analyse sera automatiquement sauvegardée dans Supabase.
Vous pourrez voir les données dans **Table Editor** → **analyses**.

## limitations du plan gratuit

- Les projets sont mis en pause après 1 semaine d'inactivité
- 500 MB de stockage (suffisant pour des milliers d analyses)
- Pas de backups automatiques (exportez vos données importante ment)

## Support

Pour plus d'informations : [supabase.com/docs](https://supabase.com/docs)
