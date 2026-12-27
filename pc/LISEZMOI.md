# Kenbu – version PC (essai avant Steam)

Le jeu web (`dist/`) emballé avec Electron pour tourner comme un programme Windows ou Linux.
Le jeu lui-même n'est pas modifié : `main.cjs` le sert par une adresse interne `app://kenbu/`.

- `npm install` (une fois, dans ce dossier), puis `npm run paquet:windows` ou `npm run paquet:linux` :
  construit le jeu, le copie dans `jeu/`, et produit `sortie/Kenbu-win32-x64.zip` (≈ 180 Mo).
- `npm start` : lance la version PC sur place (après un paquet, pour avoir `jeu/`).
- Touches : F11 plein écran, F3 compteur d'images par seconde (caché au départ ; en bas, avec le nom de la carte graphique),
  F12 outils de diagnostic.
- Parties gardées et réglages : dans le dossier Windows de l'utilisateur (`%APPDATA%/kenbu-pc`), pas dans celui du jeu :
  remplacer le dossier du jeu par une version plus récente ne les efface pas. Ne pas changer `name` dans `package.json`.
- Icône : `kenbu.ico`, tirée de `public/icon-512.png`.
- Compteur (`preload.cjs`) : ne compte que les images réellement dessinées (le jeu ne redessine que
  quand quelque chose bouge) ; `window.kenbuMesure()` le lit dans les tests.
- Dossier séparé du jeu, avec son propre `package.json`, pour que les tests sur GitHub ne téléchargent pas Electron.

Reste à faire pour Steam :
steamworks.js (succès, sauvegardes Steam Cloud, overlay), essai sur Steam Deck.
