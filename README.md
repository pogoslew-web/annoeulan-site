# Annoeulan

Site statique : ouvrir index.html.

## Onglet « Vote » (choisir le prochain jeu pendant une LAN)

- **Sur le serveur de la LAN** : copier `vote.php`, `vote.js` et `vote.css` à côté de `index.php` / `index.html`.
  PHP doit pouvoir écrire dans un dossier `data/` (créé automatiquement) : l'état du vote y est gardé dans `data/vote-state.json.php`.
  Chacun entre son pseudo dans l'onglet Vote ; le nombre de joueurs connectés filtre les jeux compatibles,
  et le tirage au sort comme le vote sont partagés en direct sur tous les appareils.
- **Sans serveur** (GitHub Pages, fichier ouvert en local) : l'onglet passe automatiquement en mode « un seul appareil »
  (nombre de joueurs réglé à la main, vote en se passant l'appareil).

`mobile-nav.js` / `mobile-nav.css` : barre d'onglets en bas de l'écran sur téléphone (accueil et fiches).

## Panneau d'administration (LAN uniquement)

Fichiers à copier sur le serveur LAN (à côté de `index.html`) : `admin.php`, `admin.css`, `site.php`, `content.js`, `content.css`, le dossier `lib/`, ainsi que `vote.php`, `vote.js`, `vote.css`.

- PHP 7.4 ou plus récent, sans base de données. Le dossier `data/` est créé tout seul et doit être accessible en écriture par le serveur web.
- Ouvrir `http://192.168.1.10/admin.php` depuis un PC du réseau local. **Au premier passage, on choisit le code administrateur** (6 caractères minimum).
- Le panneau refuse toute connexion venant de l'extérieur du réseau local. Après 5 codes faux, l'appareil est bloqué 5 minutes.
- Ce qu'on peut gérer : bandeau d'annonce, actualités, règles, tournois (inscriptions, places, vainqueur), statut et note de chaque jeu (dispo, bientôt, bug, masqué…), votes et tirages (clore, annuler, retirer un joueur, réserver les votes à l'organisateur), IP du serveur, date de la prochaine LAN, sauvegarde/restauration en JSON et journal des actions.
- Code oublié : supprimer `data/admin.json.php` sur le serveur, puis rouvrir `admin.php` pour en choisir un nouveau.
- Sur GitHub Pages, le site reste statique : le lien « Administration » affiche seulement un message.
