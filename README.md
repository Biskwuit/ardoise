# Ardoise

Client PRONOTE non officiel pour Android, construit avec Expo (React Native).

## Fonctionnalités
- Connexion par ENT (CAS), QR code ou recherche d'établissement à proximité
- Emploi du temps (jour / semaine, glisser pour changer de jour), devoirs, notes avec courbe de moyenne et simulateur
- Cantine Turboself : solde, réservations, recharge, carte à présenter à la borne
- Amis : classement des moyennes 👑 et alerte quand vous mangez à la même heure (chiffré de bout en bout via des relais Nostr, sans serveur)
- Assistant IA, notifications, thème personnalisable, plusieurs comptes, mode hors ligne
- Mises à jour intégrées depuis les releases GitHub

## Installer
Télécharge le dernier `ardoise-X.Y.Z.apk` dans [Releases](../../releases) et ouvre-le sur ton téléphone.

## Développer
```
npm install
npx expo prebuild --platform android
cd android && ./gradlew assembleRelease
```
Publier une version : `./scripts/release.sh X.Y.Z "notes"`.

## Licence
GPL-3.0 (voir `LICENSE`). Utilise [Pawnote](https://github.com/LiterateInk/Pawnote) et [turboself-api](https://www.npmjs.com/package/turboself-api) (GPL-3.0). Ardoise n'est affilié ni à Index Éducation, ni à Turboself. Police Fixel (SIL OFL).
