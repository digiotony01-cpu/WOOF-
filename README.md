# WOOF

[Ouvrir la démo](https://woof-demo-canine.digiotony01.chatgpt.site/)

Cette archive contient les fichiers du code publié dans Sites sous la version 13, commit `8c05579b`. La démo fonctionne avec des fichiers statiques et conserve ses données de test dans le navigateur.

## Déposer les fichiers sur GitHub

1. Décompresse `WOOF-v13.zip` sur un ordinateur.
2. Dans le dépôt [digiotony01-cpu/WOOF-](https://github.com/digiotony01-cpu/WOOF-), choisis **téléchargez un fichier existant**.
3. Dépose le contenu de l’archive à la racine du dépôt. Tu dois y voir `dist/`, `.openai/` et ce `README.md`. Affiche les fichiers cachés si `.openai/` est masqué.
4. Valide l’ajout sur la branche `main`.

`dist/index.html` est le point d’entrée de la démo. Les scripts, styles, images et bibliothèques sont dans `dist/`. Le dossier `.openai/` contient la configuration utilisée par Sites.

## Transférer les 13 versions avec Git

Cette méthode est destinée à la personne qui peut écrire dans le dépôt GitHub. Elle remplace l’étape de dépôt manuel ci-dessus pour un dépôt encore vide.

```bash
git clone -b main WOOF-historique.git.bundle WOOF
cd WOOF
git remote set-url origin https://github.com/digiotony01-cpu/WOOF-.git
git push --atomic origin main --tags
```

Les tags `sites-v1` à `sites-v13` correspondent aux versions sauvegardées dans Sites. Pour les prochaines versions, pousser aussi le commit et le tag vers GitHub au moment de la publication.

## Lancer la démo depuis le dépôt

Depuis la racine du dépôt, lance `python3 -m http.server 8000 --directory dist`, puis ouvre `http://localhost:8000`.
