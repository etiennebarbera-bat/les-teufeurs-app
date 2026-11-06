# Les Teufeurs — démarrer sur iMac

## 1. Installer
1. Téléchargez **Node.js LTS** sur [nodejs.org](https://nodejs.org/) et installez-le.
2. Décompressez `les-teufeurs-app.zip` (double-clic), puis ouvrez l’application **Terminal** (Applications → Utilitaires).
3. Dans Terminal, tapez `cd ` avec un espace, faites glisser le dossier `les-teufeurs-app` décompressé dans la fenêtre, puis appuyez sur Entrée.
4. Tapez `npm install` et appuyez sur Entrée. Quand c’est terminé, tapez `npm run dev`.
5. Ouvrez dans votre navigateur l’adresse indiquée, généralement **http://localhost:5173**. Laissez Terminal ouvert pendant l’utilisation.

## 2. Mettre l’application en ligne gratuitement
1. Pour Vercel : créez un compte gratuit sur [vercel.com](https://vercel.com/), importez le projet (via GitHub) et choisissez Vite. Commande de build : `npm run build`; dossier de sortie : `dist`.
2. Dans les paramètres Vercel du projet, ajoutez les variables `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` (les valeurs de `.env` fourni), puis relancez le déploiement.
3. Copiez l’adresse publique donnée par Vercel, par exemple `https://mon-projet.vercel.app`.
4. Dans Supabase, ouvrez **Authentication → URL Configuration**. Collez cette adresse dans **Site URL** et ajoutez-la dans **Redirect URLs**. Pour tester aussi en local, ajoutez `http://localhost:5173/**` aux Redirect URLs.

Le fichier `.env` contient l’URL Supabase et la clé publishable du projet configuré. `.env.example` est un modèle. Ne partagez jamais de clé `service_role` et n’en mettez jamais dans l’application.

Le schéma SQL exact est dans `supabase/01_schema.sql`. Il doit être appliqué dans Supabase SQL Editor. La première création de compte est en attente de validation (sauf l’administrateur `etienne.barbera@gmail.com`). L’application utilise les tables `profiles`, `events`, `participations`, `suggestions` et la vue `profiles_directory`, conformément aux colonnes du schéma.
