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

Les balades GPS, les simulations, la progression, les écussons et le carnet d’amis sont stockés dans le navigateur. Les balades GPS nécessitent la géolocalisation et WOOF au premier plan. Si l’écran est verrouillé ou si l’on quitte l’onglet, le suivi se met en pause et peut être repris. Sur les appareils compatibles, le marcheur peut maintenir l’écran allumé. Le premier point GPS est sauvegardé tout de suite, puis les points sont sauvegardés par petits lots. La mise en pause et la fin de la balade déclenchent une sauvegarde immédiate. Le fond de carte en ligne provient d’OpenStreetMap. Les cartes de progression et les affiches sont générées sur l’appareil. Sur les navigateurs compatibles, le partage ouvre le menu système. Les images peuvent aussi être téléchargées.

Les itinéraires préparés restent disponibles après fermeture de la page. Pour un parcours qui dispose d’un tracé, le suivi indique une position estimée sur le tracé et signale les écarts après deux mesures suffisamment précises. Depuis une balade GPS enregistrée, le GPX exporte les coordonnées par segment, sans les horaires ni les informations du chien.

Dans Promenade, le lecteur GPX ouvre les routes et les segments à partir d’un fichier local. Plusieurs segments sont proposés séparément, ce qui évite de relier des portions interrompues. Dans Paramètres, la sauvegarde JSON permet de transférer manuellement le carnet vers un autre navigateur. La fusion ajoute les balades terminées, les fiches chiens, les amis, les favoris et la progression, et préserve les données locales en cas de doublon. Les anciens exports JSON WOOF sont également lisibles. L’export avec photos regroupe les portraits et les photos des balades terminées. Il accepte jusqu’à 500 images, dans la limite de 36 Mo d’images et de 64 Mo pour le fichier complet. Le carnet seul se télécharge aussi séparément. La restauration conserve les portraits déjà présents. Les balades en cours restent sur leur appareil.

Dans Aventures, « Trois jours dehors » suit les jours de balade GPS pour chaque chien. Un même chien doit avoir un trajet enregistré sur trois jours de la semaine locale, du lundi au dimanche. Une sortie compte par jour et le premier objectif atteint rapporte 25 points, une seule fois par semaine pour le carnet.

Dans l’historique privé, filtre les balades par chien et par période. « Refaire ce parcours » prépare le guidage à partir d’une ancienne balade GPS. Si l’enregistrement a été interrompu, choisis un segment à refaire. Le bilan et la carte de progression continuent de couvrir toutes les sorties du type sélectionné (GPS ou simulation).

Le logo éditable est dans `scripts/woof-mark.svg`. La boucle originale `dist/ambiance.mp3` peut être reconstruite avec `python3 scripts/make-ambience.py` (NumPy et ffmpeg).

## Tracés de balades et sites des animaleries

Le catalogue par durée combine la sélection WOOF et des tracés publics simplifiés de [magOSM et OpenStreetMap](https://www.data.gouv.fr/datasets/itineraires-de-randonnee-dans-openstreetmap) en France métropolitaine (ODbL 1.0), ainsi que des [itinéraires pédestres du SITG](https://sitg.ge.ch/donnees/ffp-itin-pedestres-thematiques) autour de Genève (classe A, accès libre). Les extractions datent du 30 novembre 2026. Pour régénérer les données à partir des deux GeoJSON, utilise `python3 scripts/import-outings.py france.geojson geneve.geojson dist/data/outings`. Le script conserve les tracés nommés continus et les répartit par secteur. L’application estime la durée et propose une boucle ou un aller-retour sur le tracé existant. Les conditions d’accès aux chiens sont à vérifier pour les tracés du catalogue public. [Conditions de réutilisation SITG](https://sitg.ge.ch/ressources/conditions-utilisation-donnees)

Les liens des magasins vérifiés et les sites des enseignes sont maintenus dans `scripts/store-websites.json`. L’import de l’annuaire réapplique ces liens par identifiant de lieu, ou par nom exact de l’enseigne pour les fiches sans site web.
