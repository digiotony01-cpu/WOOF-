# WOOF

Application de balades, d’exploration et de souvenirs avec son chien. [Ouvrir la démo](https://woof-demo-canine.digiotony01.chatgpt.site/)

## Lancer la démo

Depuis la racine du dépôt, lance `python3 -m http.server 8080 --directory dist`, puis ouvre `http://localhost:8080`. Le dossier `dist/` contient les fichiers statiques et `.openai/hosting.json` la configuration de publication Sites.

La carte « Amis en balade » utilise le Worker `worker/index.js` et la base Sites D1 pour synchroniser deux appareils. Le serveur statique local permet d’essayer le reste de WOOF. Pour préparer l’archive Sites complète, exécute `node scripts/build-live-site.mjs /tmp/woof-site-v33` vers un dossier qui n’existe pas encore. Le dossier produit contient le Worker, les fichiers de l’app et la migration de la base.

Le partage commence en mode fantôme. Une session activée dure 15, 30 ou 60 minutes. Le lien privé ouvre le partage sur un seul appareil invité. L’app partage une zone approximative par défaut. La position et le prénom sont chiffrés sur le téléphone. Le serveur relaie la dernière position chiffrée et masque les mises à jour trop anciennes. La mise à jour nécessite que WOOF soit visible. En cas de perte du réseau, le dernier repère s’efface côté invité après 75 secondes au maximum. Le GPS de la balade et le partage en direct ont leurs propres commandes.

La « Vue 3D » utilise MapLibre GL JS 5.24.1 (licence BSD-3-Clause dans `dist/vendor/maplibre/LICENSE.txt`) et les données cartographiques d’OpenFreeMap et d’OpenStreetMap. Les bâtiments en volume dépendent de la couverture et du niveau de zoom. Le moteur 3D se charge à l’activation et le plan reste disponible si WebGL ou le fond vectoriel ne répond pas. [Attribution OpenFreeMap](https://openfreemap.org/quick_start/)

En mode « Mon chien », le compagnon est un modèle articulé chargé à la demande sur le plan, dans la vue en relief et sur la carte GPS. La foulée et l’orientation suivent les déplacements mesurés. Un repère fixe prend le relais quand le rendu 3D est indisponible. Le cercle reflète l’incertitude autour de la position affichée. Les déplacements courts et imprécis sont filtrés à l’affichage. En cours de sortie, déplacer la carte coupe le suivi automatique jusqu’au prochain recentrage manuel. [Three.js 0.179.1 · licence MIT](https://github.com/mrdoob/three.js/tree/r179)

La carte GPS occupe tout l’écran et ouvre le relief par défaut. Le chien apparaît dès l’attente du GPS, rejoint la position réelle au premier point valide et s’adapte au zoom du plan, du relief ou du satellite. « Aide GPS » explique les autorisations et permet de reprendre la même sortie. Un choix de fond est mémorisé et le plan prend le relais si le relief est indisponible. Le placement précis d’une zone ouvre temporairement le plan. Explorer dispose également d’un bouton plein écran.

« Voir les balades » propose jusqu’à six départs ou repères dans un rayon de 8 km autour du centre de la carte 3D. Déplace la carte puis sélectionne « Chercher ici » pour explorer un autre secteur. Les repères dont l’accès chiens est documenté et les tracés publics simplifiés ont des libellés différents. Si un tracé est disponible, sélectionner sa carte cadre l’itinéraire en 3D. La fiche du parcours permet de préparer la balade, consulter sa source ou la garder pour plus tard.

## Expériences

La balade en héros propose deux suites à choisir sur place. Elle utilise un repère documenté quand il en existe autour du secteur choisi. L’observation au retour et les timbres du passeport restent sur l’appareil. Les cartes souvenir peuvent être téléchargées ou partagées depuis un navigateur compatible.

La carte sensorielle agrège quatre types d’observations pendant 28 jours par repère public et moment de la journée. Elle enregistre un identifiant pseudonyme dérivé d’un jeton aléatoire du navigateur et du jour pour limiter les répétitions. La publication ne transmet aucune position GPS, prénom ou adresse. Les deux chapitres du relais sont chiffrés sur les appareils et accessibles pendant sept jours par invitation privée. L’auteur peut effacer le relais. Les références aux relais sont conservées sur l’appareil. La migration `drizzle/0001_woof_experiences.sql` ajoute les tables D1.

Les quatre programmes de refuge renvoient à leur organisation officielle. Les inscriptions, l’éligibilité et les créneaux sont gérés par les associations.

Les tags `sites-v*` identifient les versions sauvegardées dans Sites. Le projet [WOOF sur téléphone](native/README.md) contient les versions de test Android et iOS pour le suivi GPS écran verrouillé.

## Soutenir WOOF

La page `/#soutenir` propose un soutien ponctuel de montant libre pour WOOF, un abonnement solidaire à 4,99 € par mois et un accès aux formulaires publics des refuges. WOOF collecte l’abonnement et effectue en son nom les versements aux refuges choisis. La part de solidarité est de 50 % du montant encaissé après remboursement, arrondie au centime supérieur. Sur une mensualité entière, cela donne 2,50 € avant les frais et les taxes supportés par WOOF. Le choix du refuge est conservé pour les renouvellements de ce même abonnement.

### Activer Stripe

1. Crée un tarif Stripe de **4,99 EUR par mois**, à montant fixe, avec un prix TTC. Active un portail client Stripe hébergé avec résiliation et reçus par e-mail. Pour le soutien ponctuel à WOOF, crée un Payment Link avec un montant choisi par le payeur.
2. Crée un endpoint webhook Stripe vers `/api/billing/v1/webhook` sur le domaine de WOOF. Sélectionne `invoice.paid`, `charge.refunded` et `charge.dispute.created`. Le serveur lit l’état des factures et débits par l’API Stripe version `2024-06-20`.
3. Configure les valeurs dans l’environnement de Sites. Stocke la clé API et la clé de signature comme secrets serveur. Le frontend ne reçoit que les URL publiques et l’état du service.

| Variable | Valeur |
|---|---|
| `STRIPE_SECRET_KEY` | Clé serveur du compte WOOF avec les droits de lecture des tarifs, factures et débits, et de création des sessions Checkout |
| `STRIPE_WEBHOOK_SECRET` | Clé de signature de l’endpoint de WOOF |
| `STRIPE_WOOF_PRICE_ID` | Identifiant du tarif mensuel Stripe |
| `STRIPE_WOOF_PORTAL_URL` | Lien public du portail Stripe activé |
| `STRIPE_WOOF_SUPPORT_URL` | Lien public Stripe pour le soutien ponctuel |
| `WOOF_STRIPE_ENABLED` | `true` pour ouvrir les options de paiement configurées |

Teste avec les valeurs Stripe de test avant d’utiliser les valeurs de production. Vérifie le prix TTC en sortie de Checkout, la résiliation, une mensualité renouvelée et un remboursement. Le lien de soutien ponctuel peut être activé seul. La désactivation des nouveaux paiements conserve la réception des événements et l’accès à un portail déjà configuré.

### Reverser les parts aux refuges

`woof_solidarity_invoices` conserve les références Stripe et les montants confirmés, sans coordonnées de paiement. La vue `woof_solidarity_totals` regroupe le cumul dû et les sommes à vérifier par refuge et par environnement. Une facture est comptée une seule fois. Un remboursement réduit la part à reverser. Une contestation isole la ligne pour vérification manuelle, y compris si Stripe la clôture par la suite.

À chaque échéance, rapproche les lignes de production (`is_test = 0`) avec Stripe, traite les contestations, puis déduis les dons déjà versés pour ce refuge du cumul retenu. Verse le nouveau solde via son formulaire officiel et garde le reçu avec la date, le montant, le refuge et la référence. Le calcul du montant et le paiement du don sont deux opérations distinctes.

## Données des lieux utiles

L’annuaire statique réunit les refuges, fourrières et vétérinaires de [Mission Museaux](https://missionmuseaux.fr/aide/sources-des-donnees) et les animaleries et toiletteurs du jeu de données [magOSM](https://www.data.gouv.fr/datasets/localisations-des-magasins-dans-openstreetmap). Le fichier `dist/data/lieux-utiles-france.json` conserve la provenance et les dates des extractions. Les données sont sous licence [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).

Dans « Explorer → Lieux utiles », choisis une commune ou « Autour de moi ». Les mêmes filtres s’appliquent à la carte et à la liste. Un repère ouvre sa fiche avec les coordonnées de la source, le trajet, le site et le téléphone quand ils sont connus. Les regroupements se détaillent en zoomant ou ouvrent la liste des lieux au même point. « Chercher dans cette zone » relance la recherche autour du centre de la carte.

Pour le régénérer, télécharge le manifeste et les fichiers départementaux de Mission Museaux dans le même dossier. Extrais les types `pet` et `pet_grooming` du service WFS magOSM `magosm:shops_point` au format GeoJSON en EPSG:4326. Lance ensuite la commande suivante.

```bash
python3 scripts/import-directory.py dossier-mission-museaux dist/data/lieux-utiles-france.json --shops commerces.geojson
```

© OpenStreetMap et ses contributeurs, Mission Museaux, Insee Sirene, Service-Public.fr (DILA) et magOSM. [Licence des données OpenStreetMap](https://www.openstreetmap.org/copyright)

## Fonctionnement de la démo

Un nouveau carnet commence vide. Depuis Balade, tu peux ajouter ton chien avec son prénom, ouvrir Explorer ou essayer une simulation avec Shadow. Les champs détaillés de la fiche sont facultatifs à la création. Shadow sert de compagnon au trajet fictif et la balade simulée reste séparée des sorties GPS et de la récompense du jour.

Le bouton « Prendre une photo » est accessible dès l’écran Balade et depuis l’album. Une photo prise avant le départ apparaît dans l’album et rejoint la prochaine balade GPS enregistrée sur cet appareil. Pendant une promenade, le bouton « Photo » ouvre aussi la caméra et rattache la photo directement à la sortie, avec ou sans chien associé. Sur le web, le suivi reste au premier plan pendant l’aperçu intégré. Si le téléphone ouvre sa caméra système, les règles habituelles de suspension et de reprise GPS s’appliquent.

Les balades GPS, les simulations, la progression, les écussons et le carnet d’amis sont stockés dans le navigateur. Les balades GPS nécessitent la géolocalisation et WOOF au premier plan. Sur le web, le suivi se suspend hors écran et reprend automatiquement au retour dans le même onglet. La pause volontaire attend « Reprendre ». Le récapitulatif indique la durée hors suivi et le tracé laisse une coupure. Sur les appareils compatibles, le marcheur peut maintenir l’écran allumé. Le premier point GPS est sauvegardé tout de suite, puis les points sont sauvegardés par petits lots. La mise en pause et la fin de la balade déclenchent une sauvegarde immédiate. Le fond de carte en ligne provient d’OpenStreetMap. Les cartes de progression et les affiches sont générées sur l’appareil. Sur les navigateurs compatibles, le partage ouvre le menu système. Les cartes de balade et de bilan proposent un format Story 1080 × 1920 et un format Publication 1080 × 1350. La photo ajoutée à une carte est traitée sur l’appareil. La story de balade peut montrer le tracé GPS enregistré sur OpenStreetMap, avec le début et la fin masqués par défaut. La carte est facultative. L’affiche de disparition peut aussi être exportée en Story.

Dans Paramètres, « Aider à tester WOOF » permet de télécharger le nombre de préparations, de départs, d’interruptions et de sorties GPS terminées. Le bilan signale si une deuxième sortie a eu lieu un autre jour dans la semaine suivant la première. Il ne contient ni date précise, ni coordonnées, ni identité. Le partage du bilan se fait à l’initiative du testeur.

« Créer ma story », dans le récapitulatif, prépare l’image verticale de partage. « Partager sur mon téléphone » ouvre le menu système avec l’image prête à envoyer. Les applications disponibles dépendent du téléphone. L’image peut aussi être enregistrée depuis l’aperçu. La carte affiche le tracé GPS enregistré, les interruptions et le crédit OpenStreetMap. Les premiers et derniers mètres sont masqués par défaut, jusqu’à 120 mètres à chaque extrémité. L’aperçu permet de les afficher ou de retirer la carte. Si le fond est indisponible, le trajet reste visible sous forme de schéma. Les photos prises avant le départ rejoignent la prochaine balade GPS. Depuis l’album, une photo de balade peut ouvrir sa story et retrouver son tracé archivé.

Les itinéraires préparés restent disponibles après fermeture de la page. Pour un parcours qui dispose d’un tracé, le suivi indique une position estimée sur le tracé et signale les écarts après deux mesures suffisamment précises. Depuis une balade GPS enregistrée, le GPX exporte les coordonnées par segment, sans les horaires ni les informations du chien.

« Idées de balade », depuis Balade ou Explorer, donne accès aux durées, aux favoris et à l’import GPX. La fiche du parcours permet de voir le tracé ou de préparer le départ. Le nom du parcours préparé apparaît sur l’écran Balade, où il peut être retiré. Depuis l’historique complet sur Mon chien, le bilan de toutes les sorties GPS est partageable et l’album est accessible.

Les fiches distinguent l’accès des chiens, le terrain, l’eau potable et l’ombre. Les informations inconnues sont indiquées « À vérifier ». Pour les berges du Journans et les sources de l’Allondon, « Voir le tracé officiel complet » charge le fichier GPX de l’office de tourisme pour afficher et préparer le parcours. La boucle du Journans est distincte de l’objectif de 15 minutes. Le fichier de l’Allondon s’arrête aux sources et le retour reste à prévoir.

Quand WOOF retrouve une balade après une fermeture ou dans un autre onglet, tu peux la reprendre ou enregistrer le trajet déjà parcouru. Une balade terminée passe par un état local en attente d’archivage. Si l’archivage échoue après cette étape, le nom et les points restent disponibles après rechargement. Si l’appareil refuse toute écriture, garde WOOF ouvert pour préserver les dernières mesures en mémoire. Le panneau de récupération propose un export GPX dès qu’un segment contient au moins deux points.

Dans Promenade, le lecteur GPX ouvre les routes et les segments à partir d’un fichier local. Plusieurs segments sont proposés séparément, ce qui évite de relier des portions interrompues. Dans Paramètres, la sauvegarde JSON permet de transférer manuellement le carnet vers un autre navigateur. La fusion ajoute les balades terminées, les fiches chiens, les amis, les favoris et la progression, et préserve les données locales en cas de doublon. Les anciens exports JSON WOOF sont également lisibles. L’export avec photos regroupe les portraits et les photos des balades terminées. Il accepte jusqu’à 500 images, dans la limite de 36 Mo d’images et de 64 Mo pour le fichier complet. Le carnet seul se télécharge aussi séparément. La restauration conserve les portraits déjà présents. Les balades en cours restent sur leur appareil.

Dans Aventures, les paliers vont de 125 à 3 500 points cumulés, puis le Grand Sentier avance par niveaux de 500 points. La boutique affiche le solde disponible et permet de suivre un objet depuis son aperçu. L’objectif boutique reste dans ce navigateur. Un achat déduit les points du solde disponible. Le total cumulé continue de servir aux paliers et aux styles de story. Un défi hebdomadaire tourne entre trois objectifs GPS et le défi mensuel compte les jours de balade.

L’objectif « Balade du jour » apparaît sur Balade et au récapitulatif d’une sortie GPS du jour. Une balade enregistrée avec un tracé permet de récupérer 25 points, une seule fois par jour. La même récompense est visible dans Aventures → Défis. La carte se renouvelle selon la date locale et les points déjà gagnés restent dans le carnet.

Dans Aventures, « Trois jours dehors » suit les jours de balade GPS pour chaque chien. Un même chien doit avoir un trajet enregistré sur trois jours de la semaine locale, du lundi au dimanche. Une sortie compte par jour et le premier objectif atteint rapporte 25 points, une seule fois par semaine pour le carnet.

À l’ouverture de WOOF depuis son icône, une balade GPS en cours ou en attente de sauvegarde s’affiche directement dans Promenade. Dans l’historique privé, tu peux nommer une balade, la mettre en favori et la retrouver par nom, lieu ou chien. La recherche se combine avec les filtres par chien, période et favoris. La sauvegarde du carnet transfère les noms et les favoris des balades. Si la même balade existe déjà, la fusion actualise ces informations à partir de la modification la plus récente et conserve le tracé local. « Refaire ce parcours » prépare le guidage à partir d’une ancienne balade GPS. Si l’enregistrement a été interrompu, choisis un segment à refaire. Le bilan et la carte de progression continuent de couvrir toutes les sorties du type sélectionné (GPS ou simulation).

Le logo éditable est dans `scripts/woof-mark.svg`. Dans Paramètres, « Sons et ambiance » permet de régler les sons, d’écouter la signature d’ouverture et d’activer séparément la musique. Le motif d’ouverture ré–la–mi et ses variations sont synthétisés dans `dist/sound-cues.js`. La boucle originale `dist/ambiance.mp3` peut être reconstruite avec `python3 scripts/make-ambience.py` (NumPy et ffmpeg). Quand le navigateur demande une interaction pour jouer du son, l’ouverture continue automatiquement et le bouton « Entrer » peut déclencher la signature si les sons sont activés.

À l’ouverture puis sur l’accueil Balade, le chien du logo bâille à partir de deux jours d’absence, prend un air pensif à partir de cinq et s’anime au retour. L’écran du logo dure au plus 1,8 s et respecte le réglage de réduction des animations. La dernière visite reste sur l’appareil. Le lien `?mascotte=apercu#mascotte` montre le retour après plusieurs jours sans mettre à jour la date de dernière visite.

Le panorama des onglets suit le calendrier de l’appareil. Les décors changent les 1ers mars, juin, septembre et décembre, au prochain affichage ou à minuit si WOOF est visible. Les particules saisonnières se suspendent en arrière-plan et respectent la réduction des animations. Un fond photo choisi dans Balade conserve son propre décor.

### Crédits photos

Les photos d’illustration sont recadrées et compressées pour WOOF. [Licence Pexels](https://www.pexels.com/license/)

- Accueil, Helena Lopes. [Cheerful Golden Retriever Standing on Nature](https://www.pexels.com/photo/cheerful-golden-retriever-standing-on-nature-5268304/)
- Album, Stephanie Casanova. [Dog Standing on Mountain Peak Overlooking River](https://www.pexels.com/photo/dog-standing-on-mountain-peak-overlooking-river-15347381/)
- Cartes de partage, Вероника Сильченко. [Dog Sitting in Grass over a Lake](https://www.pexels.com/photo/dog-sitting-in-grass-over-a-lake-8963168/)

## Pilote et choix d’interface

Sur l’accueil, « Autour de moi » utilise la position pour cette session. « Choisir une ville » mémorise le secteur choisi. La proposition affiche les règles d’accès chiens documentées dans un rayon de 20 km et les distances à vol d’oiseau. Le catalogue garde les tracés publics et précise les accès à vérifier. Au lancement de la v31, la sélection documentée inclut vingt repères parisiens, dont certains correspondent à une halte à pied. La fiche de la Ville indique les entrées, les horaires et les conditions propres à chaque lieu.

L’accueil donne accès à la préparation en cours, au dernier parcours gardé et à une balade GPS favorite du carnet. La fiche publique permet de garder le parcours et de préparer un signalement. La date affichée correspond à la consultation de la source ou à l’extraction du tracé. Pour un point indicatif, « Ouvrir le repère » affiche son emplacement dans Google Maps. « Aller au départ » indique un départ, et « Aller au début du tracé » mène au premier point d’un tracé public ou importé.

Une première balade GPS peut démarrer depuis l’accueil. L’association à un chien est proposée dans le récapitulatif. Sur un tracé préparé, la géométrie est conservée sur l’appareil quand le stockage est disponible. La carte de fond dépend du fournisseur en ligne. Les trajets terminés sont stockés dans IndexedDB et les anciens trajets sont migrés après l’ouverture. L’export JSON contient toujours leurs points et permet le transfert entre appareils. Les compteurs de test peuvent inclure les ouvertures de liens partagés, les copies de lien et les retours du menu de partage. Ils restent locaux jusqu’à l’export volontaire.

Les liens de parcours ouvrent la fiche publique du départ. Les invitations « petite balade » ouvrent un défi pour la semaine locale. Chaque participant peut partager la durée et la distance de sa sortie par un lien distinct. En recevant le résultat d’un ami, on peut créer une carte commune avec les deux sorties. Dans Amis, le QR code encode les informations sélectionnées sur la fiche avant le partage. Les notes sur les rencontres sont privées et incluses dans l’export du carnet. Dans Entraide, « Aider un refuge » ouvre l’annuaire pour contacter directement un refuge.

Le paramètre `?pilote=paris` ouvre la carte sur Paris. Les parcours documentés autour de Bercy, Montsouris et du jardin Tino Rossi sont des points de départ pour le test. Le signalement accessible dans la fiche d’un parcours produit un texte avec la source publique. Le testeur choisit son destinataire.

| Référence | Parcours observé | Choix WOOF |
| --- | --- | --- |
| [Strava](https://support.strava.com/en-us/articles/17718841-how-do-i-share-my-strava-activity-to-instagram-stories-as-a-transparent-sticker) | Des statistiques partagées sur une photo choisie par l’utilisateur, avec respect des métriques masquées. | Carte prête à publier, photo et tracé GPS facultatifs, une statistique dominante et contrôle sur la visibilité du départ et de l’arrivée. |
| [AllTrails](https://support.alltrails.com/hc/en-us/articles/37227964040852-How-to-use-filters-to-find-trails) | Des filtres de découverte près de la carte, notamment pour l’accès avec un chien. | Durées accessibles depuis l’accueil et source d’accès disponible avant le départ. |
| [Duolingo](https://blog.duolingo.com/shape-language-duolingos-art-style/) | Couleurs saturées, formes cohérentes et mouvement sur les moments à retenir. | Violet, accent citron et animation de la récompense, avec respect du réglage de réduction des animations. |
| [Nike Run Club](https://www.nike.com/nrc-app?mi=defaultdashboard) | Une sortie guidée et des défis de pratique récurrents. | Départ visible, guidage au rythme du chien et défi hebdomadaire sur trois jours de balade. |

## Tracés de balades et sites des animaleries

Le catalogue par durée combine la sélection WOOF et des tracés publics simplifiés de [magOSM et OpenStreetMap](https://www.data.gouv.fr/datasets/itineraires-de-randonnee-dans-openstreetmap) en France métropolitaine (ODbL 1.0), ainsi que des [itinéraires pédestres du SITG](https://sitg.ge.ch/donnees/ffp-itin-pedestres-thematiques) autour de Genève (classe A, accès libre). Les extractions datent du 30 novembre 2026. Pour régénérer les données à partir des deux GeoJSON, utilise `python3 scripts/import-outings.py france.geojson geneve.geojson dist/data/outings`. Le script conserve les tracés nommés continus et les répartit par secteur. L’application estime la durée et propose une boucle ou un aller-retour sur le tracé existant. Les conditions d’accès aux chiens sont à vérifier pour les tracés du catalogue public. [Conditions de réutilisation SITG](https://sitg.ge.ch/ressources/conditions-utilisation-donnees)

Les liens des magasins vérifiés et les sites des enseignes sont maintenus dans `scripts/store-websites.json`. L’import de l’annuaire réapplique ces liens par identifiant de lieu, ou par nom exact de l’enseigne pour les fiches sans site web.
