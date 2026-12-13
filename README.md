# Le Festin d’Homère 🍩

Chaque restaurant reçoit une mention de « D’oh ! » à « Donut d’or ». Clique sur son nom pour voir les avis et voter avec le mot de passe de l’équipe. Le premier avis est enregistré à l’ajout. Pour les anciens restaurants, la catégorie initiale reste affichée jusqu’au premier vote.

Pour changer ton avis, saisis `/modifier Chez Mario` dans le champ du nom, choisis ta nouvelle mention et valide avec le mot de passe. Le nom doit correspondre exactement à un seul restaurant. Les autres votes sont conservés.

Pour supprimer un restaurant et tous ses votes, saisis `/supprimer Chez Mario` avec le nom exact du restaurant, entre le mot de passe et confirme la suppression.


Le navigateur conserve un identifiant local. Revoter remplace son avis. Changer de navigateur ou effacer les données du site permet de voter à nouveau.

Le classement utilise la médiane des mentions, la moins favorable des deux centrales pour un nombre pair. En cas d’égalité, on retire une médiane de chaque liste et on recommence. Si une liste s’épuise avant l’autre sans départage, elle passe en premier.

Le site utilise HTML, CSS, JavaScript et la bibliothèque standard de Python 3. Les tests se lancent avec `python3 -m unittest`.

## Démarrer

Depuis ce dossier, lancer `python3 app.py` puis ouvrir http://127.0.0.1:8000.


## Déploiement sur le VPS

Chaque push sur `main` lance les tests et publie l’image sur GitHub Container Registry avec deux tags, `latest` et le SHA du commit. Le VPS récupère la version du commit par SSH et Docker Compose attend que le service soit sain. Pour relancer le déploiement, ouvre **Actions → Déployer le Festin → Run workflow** sur `main`.

