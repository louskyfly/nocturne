# Nocturne

**Nocturne** est un carnet numérique personnel et une bibliothèque de projets, dans une édition sombre inspirée des magazines et du design suisse. On y ouvre des carnets comme du papier, on y tourne les pages, et on retrouve au même endroit tous les projets déployés sur GitHub.

**En ligne :** https://louskyfly.github.io/nocturne/  
**Projets :** https://louskyfly.github.io/nocturne/#/projets

## Lancer l’application

```bash
npm install
npm run dev
```

L’application locale est disponible sur `http://localhost:5173/`.

Pour vérifier la version de production :

```bash
npm run build
npm run preview
```

## Le carnet

- **Deux parties** : **Souvenirs** pour ce qui a été vécu, **Inspiration** pour les moodboards, les matières et les idées.
- **Dossiers personnalisés** : créez, renommez et supprimez des dossiers dans chaque partie, puis rangez-y vos carnets.
- **Bibliothèque de carnets** : couverture personnalisable (couleur, matière, photo), titre, sous-titre, date, duplication, suppression.
- **Carnet relié** : pages papier, reliure, ombres, animation de page qui se retourne, balayage tactile, navigation par boutons, indicateur et accès direct à une page.
- **Composition libre** : photos (classique, bordure, polaroid, arrondi, papier collé), textes, titres, dates, lieux, légendes, citations, autocollants, rubans, filets, pastilles de couleur, dessins et extraits de carte.
- **Édition des éléments** : déplacement, redimensionnement, rotation, ordre, suppression, cadrage et légende des photos.
- **Écriture au stylet** : une couche d’annotation directe sur la page, avec pression du stylet, surligneur, gomme, couleurs et option « stylet seul » pour ignorer la paume sur iPad. Les annotations sont conservées, exportées en PDF et peuvent être effacées depuis les réglages de page.
- **Moodboard assisté par IA** : depuis Inspiration, choisissez une image de référence et quelques pensées. Une IA visuelle (CLIP, exécutée sur l’appareil via transformers.js, WebGPU ou WebAssembly) comprend ce que montre l’image (sujet, style, ambiance, lumière), cherche des photos libres sur Openverse et Wikimedia Commons, compare chaque résultat à la référence et ne garde que les plus ressemblantes, sans doublons, puis explore les images voisines des meilleures trouvailles. Le modèle (~55 à 90 Mo) est téléchargé une seule fois puis mis en cache. Le vocabulaire visuel est précalculé par `node scripts/build-concepts.mjs`.
- **Carte des souvenirs** : lieux associés aux pages, recherche Nominatim, ajout manuel, extraits de carte enregistrés dans le carnet.
- **Recherche globale** : titres, dates, lieux, catégories, légendes et textes des pages.
- **Chronologie** : tous les souvenirs classés par année, y compris les planches d’inspiration.
- **Export PDF** : couverture comprise, page par page, à partir du rendu réel des pages (annotations au stylet incluses).
- **Sauvegarde locale** : IndexedDB, enregistrement automatique, assets séparés, sauvegarde/restauration complète en JSON.
- **Hors-ligne** : application PWA mise en cache après le premier chargement.
- **iPad, iPhone et ordinateur** : double page sur grand écran, page simple et zoom sur mobile.

## La bibliothèque de projets

La page **Projets** rassemble les projets déployés sur GitHub de `louskyfly`, avec recherche, filtres, tri et deux modes d’affichage.

- **Synchronisation automatique** : les dépôts publics sont relus depuis l’API GitHub à l’ouverture et toutes les deux minutes quand la page reste ouverte ; un bouton « Synchroniser » permet de forcer la mise à jour.
- **Détection des déploiements** : URL `homepage`, GitHub Pages, ou version en ligne connue. Les dépôts sans version déployée sont ignorés.
- **Classement automatique** : chaque projet est rangé dans **Jeux**, **Pédagogie**, **Outils** ou **Explorations** à partir de son nom, de sa description et de ses sujets.
- **Classement manuel** : le bouton « Ranger » permet de fixer une catégorie. Les choix sont conservés localement et prioritaires sur l’automatique.
- **Visuels** : captures éditoriales des projets, avec repli typographique pour les nouveaux projets et les dépôts sans image.
- **Cache** : les données et visuels déjà chargés restent disponibles si GitHub est momentanément indisponible.

Les données connues sont aussi versionnées dans [`src/data/projects.ts`](src/data/projects.ts) pour afficher la collection immédiatement, même hors connexion.

## Direction artistique

- Fond charbon `#191715`, surfaces `#24211E`.
- Accent terracotta `#B76548`, beige chaud `#D8C7B3`, ivoire `#F4EFE7`.
- **DM Serif Display** pour les titres, **DM Sans** pour les textes, **DM Mono** pour les détails.
- Grilles éditoriales, compositions asymétriques, filets fins, peu de dégradés et aucune esthétique SaaS générique.
- Le papier des carnets reste chaud et lumineux pour contraster avec l’interface nocturne.

## Données et confidentialité

Tout reste sur l’appareil :

- les carnets et leurs métadonnées dans le store `notebooks` ;
- les photos et dessins dans le store `assets` ;
- les préférences de classement des projets dans `localStorage`.

Les images importées sont redimensionnées (côté long limité à 1800 px) puis compressées avant stockage. Les photos sont enregistrées **avant** d’être ajoutées à la page. L’enregistrement des pages est différé puis protégé contre les courses entre sauvegardes.

La carte utilise OpenStreetMap pour l’affichage et Nominatim pour la recherche de lieux. Aucune géolocalisation n’est demandée automatiquement.

## Déploiement

L’application est publiée sur GitHub Pages :

**https://louskyfly.github.io/nocturne/**

Pour republier après une modification :

```bash
npm run deploy:pages
```

La commande construit l’application avec le base path `/nocturne/`, puis publie `dist` sur la branche `gh-pages`.

Un workflow GitHub Actions prêt à l’emploi se trouve dans `deploy/github-pages.yml`. Pour l’activer, copiez-le dans `.github/workflows/deploy.yml` avec un jeton GitHub disposant du scope `workflow`.

## Structure

```text
src/
  components/       écrans, livre, pages, inspecteur, dialogues
  data/projects.ts  collection de projets connue
  lib/              stockage, export PDF, géo, synchronisation projets
  styles.css        direction artistique complète
public/             icônes, visuels de projets
```

## Notes

Le carnet « Carnet de bienvenue » créé au premier lancement est un exemple : il peut être supprimé ou conservé comme guide. Après suppression du dernier carnet, la bibliothèque reste vide (le carnet d’exemple ne réapparaît pas).


## Espace Création

Onglet **Création** (remplace l’ancien mode Inspiration) : des cartes pour les prompts, les idées et les moodboards IA.
- Prompt : texte en police mono, tags, bouton Copier.
- Idée : texte + photo facultative.
- Moodboard IA : une photo de référence → l’IA visuelle (CLIP, sur l’appareil) cherche des photos libres qui lui ressemblent (Openverse, Wikimedia Commons) → on retire celles qu’on n’aime pas → une carte avec palette et crédits.
- Filtres, recherche, épingles, couleurs. Données dans IndexedDB `nocturne-creation`, à part des carnets.
- Pensé téléphone : barre d’onglets en bas, bouton + au pouce, fiches en bas d’écran.
- L’appli se met à jour seule (vérif au lancement, au retour sur l’appli et toutes les 30 min).
