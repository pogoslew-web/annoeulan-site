# Annoeulan

Site statique : ouvrir index.html.

## Onglet « Vote » (choisir le prochain jeu pendant une LAN)

- **Sur le serveur de la LAN** : copier `vote.php`, `vote.js` et `vote.css` à côté de `index.php` / `index.html`.
  PHP doit pouvoir écrire dans un dossier `data/` (créé automatiquement) : l'état du vote y est gardé dans `data/vote-state.json`.
  Chacun entre son pseudo dans l'onglet Vote ; le nombre de joueurs connectés filtre les jeux compatibles,
  et le tirage au sort comme le vote sont partagés en direct sur tous les appareils.
- **Sans serveur** (GitHub Pages, fichier ouvert en local) : l'onglet passe automatiquement en mode « un seul appareil »
  (nombre de joueurs réglé à la main, vote en se passant l'appareil).

`mobile-nav.js` / `mobile-nav.css` : barre d'onglets en bas de l'écran sur téléphone (accueil et fiches).
