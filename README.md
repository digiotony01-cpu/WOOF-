# WOOF

Application de balades, d’exploration et de souvenirs avec son chien. [Ouvrir la démo](https://woof-demo-canine.digiotony01.chatgpt.site/)

## Lancer la démo

Depuis la racine du dépôt, lance `python3 -m http.server 8080 --directory dist`, puis ouvre `http://localhost:8080`. Le dossier `dist/` contient les fichiers statiques et `.openai/hosting.json` la configuration de publication Sites.

Les tags `sites-v*` identifient les versions sauvegardées dans Sites.

## Données des lieux utiles

L’annuaire statique réunit les refuges, fourrières et vétérinaires de [Mission Museaux](https://missionmuseaux.fr/aide/sources-des-donnees) et les animaleries et toiletteurs du jeu de données [magOSM](https://www.data.gouv.fr/datasets/localisations-des-magasins-dans-openstreetmap). Le fichier `dist/data/lieux-utiles-france.json` conserve la provenance et les dates des extractions. Les données sont sous licence [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).

Pour le régénérer, télécharge le manifeste et les fichiers départementaux de Mission Museaux dans le même dossier. Extrais les types `pet` et `pet_grooming` du service WFS magOSM `magosm:shops_point` au format GeoJSON en EPSG:4326. Lance ensuite la commande suivante.

```bash
python3 scripts/import-directory.py dossier-mission-museaux dist/data/lieux-utiles-france.json --shops commerces.geojson
```

© OpenStreetMap et ses contributeurs, Mission Museaux, Insee Sirene, Service-Public.fr (DILA) et magOSM. [Licence des données OpenStreetMap](https://www.openstreetmap.org/copyright)

## Fonctionnement de la démo

Les promenades simulées, la progression, les écussons et le carnet d’amis sont stockés dans le navigateur. Les cartes de progression et les affiches sont générées sur l’appareil. Sur les navigateurs compatibles, le partage ouvre le menu système. Les images peuvent aussi être téléchargées.

Le logo éditable est dans `scripts/woof-mark.svg`. La boucle originale `dist/ambiance.mp3` peut être reconstruite avec `python3 scripts/make-ambience.py` (NumPy et ffmpeg).
