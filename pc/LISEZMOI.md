# Kenbu – version PC (essai avant Steam)

Le jeu web (`dist/`) emballé avec Electron pour tourner comme un programme Windows ou Linux.
Le jeu lui-même n'est pas modifié : `main.cjs` le sert par une adresse interne `app://kenbu/`.

- `npm install` (une fois, dans ce dossier), puis `npm run paquet:windows` ou `npm run paquet:linux` :
  construit le jeu, le copie dans `jeu/`, et produit `sortie/Kenbu-win32-x64.zip` (≈ 180 Mo).
- `npm start` : lance la version PC sur place (après un paquet, pour avoir `jeu/`).
- Touches : F11 plein écran, F3 compteur d'images par seconde (en bas, avec le nom de la carte graphique),
  F12 outils de diagnostic.
- Compteur (`preload.cjs`) : ne compte que les images réellement dessinées (le jeu ne redessine que
  quand quelque chose bouge) ; `window.kenbuMesure()` le lit dans les tests.
- Dossier séparé du jeu, avec son propre `package.json`, pour que les tests sur GitHub ne téléchargent pas Electron.

Reste à faire pour Steam : polices embarquées (le jeu les prend encore chez Google Fonts, donc en ligne),
steamworks.js (succès, sauvegardes Steam Cloud, overlay), icône Windows, essai sur Steam Deck.
