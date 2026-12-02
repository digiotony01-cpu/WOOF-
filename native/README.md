# WOOF sur téléphone

Cette application Capacitor embarque les fichiers web de WOOF. Elle utilise le service de localisation Android et Core Location sur iOS pendant une balade démarrée dans l’application. Les mesures sont mises en mémoire sur le téléphone. WOOF les récupère quand l’écran revient et conserve une interruption visible si la collecte a été arrêtée.

## Préparer une version de test

Depuis `native/`, exécuter `npm ci` puis `npm run sync`.

- Android utilise le SDK 35 et JDK 21. Depuis `native/android/`, `./gradlew :app:assembleDebug` génère `app/build/outputs/apk/debug/app-debug.apk`. `./gradlew :app:installDebug` l’installe sur un téléphone connecté et autorisé. Lancer une balade depuis WOOF et autoriser la position précise. Si les notifications sont autorisées, la notification permet de revenir à WOOF pendant la sortie.
- iPhone utilise le projet `ios/App/App.xcodeproj`. Dans Xcode sur macOS, sélectionner une équipe de signature et un iPhone. Lors de la première balade, autoriser la localisation pendant l’utilisation de WOOF et la position exacte.

Le carnet de l’application installée utilise un espace de stockage distinct du navigateur. La sauvegarde WOOF permet de transférer les balades terminées et les photos.

Pour valider le suivi sur le terrain, démarre une balade, verrouille l’écran, avance quelques minutes, puis compare le tracé et le temps au déverrouillage. Répète avec une pause volontaire avant de verrouiller, puis termine la balade pour vérifier la sauvegarde et l’arrêt de la collecte. La fermeture forcée peut arrêter la session système.

Pour le pilote, fais ces essais sur iPhone et Android avec un carnet neuf puis avec un carnet déjà rempli. Sur un même trajet, compare une sortie avec écran allumé, une avec l’écran verrouillé et une avec un passage sans réseau. Vérifie que le tracé indique les interruptions, que le compteur respecte les pauses et que chaque sortie apparaît une seule fois après la réouverture. Note la version du système, la durée de l’essai et la variation de batterie. Télécharge les compteurs WOOF depuis Paramètres lorsque le testeur souhaite les transmettre.
