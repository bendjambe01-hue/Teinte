# Teinte – projet Android (Capacitor)

## Structure
```
teinte-android/
├── www/                    ← le jeu (c'est ici que tout se passe)
│   ├── index.html
│   ├── css/style.css
│   └── js/game.js
├── resources/              ← icônes et écran de démarrage
├── capacitor.config.json   ← nom de l'appli et identifiant (appId)
├── package.json
├── PRIVACY_POLICY.md       ← modèle de politique de confidentialité
└── README.md
```
Le jeu est 100 % hors ligne : aucune dépendance externe, aucun site à contacter.

## Ce qu'il faut installer (une seule fois)
1. **Node.js** (version LTS) : https://nodejs.org
2. **Android Studio** : https://developer.android.com/studio (il installe Java et Android SDK)

## Étape 1 – Générer le projet Android
Ouvrez un terminal dans le dossier `teinte-android`, puis :
```
npm install @capacitor/core @capacitor/cli @capacitor/android
npm install --save-dev @capacitor/assets
npx cap add android
npx capacitor-assets generate --android
npx cap sync android
```
(`capacitor-assets` crée toutes les icônes à partir du dossier `resources/`.)

## Étape 2 – Tester
```
npx cap open android
```
Android Studio s'ouvre. Branchez votre téléphone (mode développeur + débogage USB) ou lancez un émulateur, puis cliquez sur ▶ (Run).

## Étape 3 – Choisir l'identifiant définitif
L'identifiant `com.teinte.jeu` doit être unique sur le Play Store et ne peut plus changer après publication. Changez-le AVANT l'étape 1 dans `capacitor.config.json` (par ex. `com.votrenom.teinte`).
Pour changer le numéro de version, modifiez `versionCode` (+1 à chaque mise à jour) et `versionName` dans `android/app/build.gradle`.

## Étape 4 – Créer le fichier AAB signé
Dans Android Studio :
1. Menu **Build ▸ Generate Signed App Bundle / APK…**
2. Choisissez **Android App Bundle** ▸ Next
3. **Create new…** pour créer votre clé de signature (keystore) : choisissez un mot de passe et notez-le.
   ⚠️ Sauvegardez le fichier `.jks` et les mots de passe en lieu sûr (plusieurs copies). Sans eux, vous ne pourrez plus mettre à jour l'appli.
4. Choisissez la variante **release** ▸ Create
5. Le fichier se trouve dans `android/app/release/app-release.aab`

## Étape 5 – Publier sur Google Play
1. Créez un compte sur https://play.google.com/console (frais d'inscription uniques, ~25 $).
2. **Créer une application** ▸ remplissez les informations (nom, langue, gratuite).
3. Fiche du Store : description, captures d'écran du téléphone, icône 512×512 (`resources/play-store-icon-512.png`), image de présentation 1024×500 (à créer).
4. Publiez votre politique de confidentialité sur une page web (modèle : `PRIVACY_POLICY.md`) et collez son adresse dans la console.
5. Remplissez les questionnaires (classification du contenu, sécurité des données, public cible, publicités : « Oui » si vous ajoutez AdMob).
6. **Production ▸ Créer une version** ▸ téléversez le `.aab`.
7. Les comptes personnels récents doivent d'abord faire un test fermé avec un minimum de testeurs pendant quelques semaines : vérifiez les règles actuelles dans la console.

## Plus tard : les publicités
Le code contient déjà les emplacements `ads.levelDone()` (pub entre niveaux) et `ads.rewarded()` (pub vidéo pour gagner un indice) dans `www/js/game.js`. Ils sont vides pour l'instant : il faudra brancher Google AdMob (plugin Capacitor AdMob) avant de publier avec des pubs.

## Mettre à jour le jeu
Modifiez les fichiers dans `www/`, puis `npx cap sync android`, augmentez `versionCode`, et regénérez l'AAB.
