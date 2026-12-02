# Feuillets

**Feuillets** est un carnet numérique personnel qui reprend les gestes du papier — une couverture, une reliure, des pages que l’on tourne — avec la liberté du numérique. Il rassemble aussi une **bibliothèque de projets** déployés sur GitHub, accessibles depuis un seul lien.

## Lancer l’application

```bash
npm install
npm run dev
```

L’application est disponible sur `http://localhost:5173/`.

Pour vérifier la version de production :

```bash
npm run build
npm run preview
```

## Le carnet

- **Bibliothèque de carnets** : couverture personnalisable (couleur, matière, photo), titre, sous-titre, date, duplication, suppression.
- **Carnet relié** : pages papier, reliure, ombres, animation de page qui se retourne, balayage tactile, navigation par boutons, indicateur et accès direct à une page.
- **Composition libre** : photos (classique, bordure, polaroid, arrondi, papier collé), textes, titres, dates, lieux, légendes, citations, autocollants, rubans, filets, dessins et extraits de carte.
- **Édition des éléments** : déplacement, redimensionnement, rotation, ordre, suppression, cadrage et légende des photos.
- **Carte des souvenirs** : lieux associés aux pages, recherche Nominatim, ajout manuel, extraits de carte enregistrés dans le carnet.
- **Recherche globale** : titres, dates, lieux, catégories, légendes et textes des pages.
- **Chronologie** : tous les souvenirs classés par année.
- **Export PDF** : couverture comprise, page par page, à partir du rendu réel des pages.
- **Sauvegarde locale** : IndexedDB, enregistrement automatique, assets séparés, sauvegarde/restauration complète en JSON.
- **Hors-ligne** : application PWA mise en cache après le premier chargement.
- **iPad, iPhone et ordinateur** : double page sur grand écran, page simple et zoom sur mobile.

## La bibliothèque de projets

La page **Projets** (`/#/projets`) rassemble les projets déployés sur GitHub de `louskyfly`, avec recherche, filtres par famille (Jeux, Pédagogie, Outils, Explorations), tri et deux modes d’affichage.

Les données sont volontairement versionnées dans [`src/data/projects.ts`](src/data/projects.ts) : elles ne dépendent d’aucune clé API au chargement et l’étagère reste rapide et fiable. Chaque projet pointe vers sa version en ligne et vers son dépôt GitHub.

Pour ajouter ou modifier un projet, éditez le tableau `PROJECTS` dans ce fichier. Pour rafraîchir la liste depuis GitHub, on peut lister les dépôts et leurs pages avec l’API GitHub, puis reporter les entrées utiles.

## Données et confidentialité

Tout reste sur l’appareil :

- les carnets et leurs métadonnées dans le store `notebooks` ;
- les photos et dessins dans le store `assets` ;
- un indicateur de première utilisation dans `meta`.

Les images importées sont redimensionnées (côté long limité à 1800 px) puis compressées avant stockage. Les photos sont enregistrées **avant** d’être ajoutées à la page : une fermeture accidentelle ne les perd pas. L’enregistrement des pages est différé (debounce) puis protégé contre les courses entre sauvegardes.

La carte utilise OpenStreetMap pour l’affichage et Nominatim pour la recherche de lieux. Aucune géolocalisation n’est demandée automatiquement.

## Déploiement

L’application est publiée sur GitHub Pages :

**https://louskyfly.github.io/feuillets/**

Pour republier après une modification :

```bash
npm run deploy:pages
```

La commande construit l’application avec le base path `/feuillets/`, puis publie `dist` sur la branche `gh-pages`. La source Pages du dépôt doit pointer vers cette branche (dossier racine).

Un workflow GitHub Actions prêt à l’emploi se trouve dans `deploy/github-pages.yml`. Pour l’activer, copiez-le dans `.github/workflows/deploy.yml` avec un jeton GitHub disposant du scope `workflow`.

## Structure

```text
src/
  components/       écrans, livre, pages, inspecteur, dialogues
  data/projects.ts  bibliothèque de projets
  lib/              stockage IndexedDB, export PDF, géo, utilitaires
  styles.css        direction artistique complète
public/             icônes, favicon
```

## Notes

Le carnet « Carnet de bienvenue » créé au premier lancement est un exemple : il peut être supprimé ou conservé comme guide. Après suppression du dernier carnet, la bibliothèque reste vide (le carnet d’exemple ne réapparaît pas).
