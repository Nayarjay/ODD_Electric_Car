# ⚡ Electro Runner

MVP web d'un **endless runner** de sensibilisation : passe progressivement de la
voiture thermique à la voiture électrique. Plus ta voiture devient électrique,
plus elle est autonome, propre, rapide… et agréable à jouer.

## 🎮 Jouer

Aucune installation, aucune dépendance : ouvre simplement `index.html` dans un
navigateur (ou sers le dossier en statique) :

```
python -m http.server 8741
# puis http://localhost:8741
```

## 🕹️ Contrôles

| Plateforme | Action |
|---|---|
| PC | `←` / `→` changer de voie, `Espace` boost (Électrique premium) |
| Mobile | Tap moitié gauche / droite de l'écran |

## 🧩 Principe

- Route verticale à 3 voies, les objets descendent vers la voiture.
- L'énergie baisse en continu : à 0, c'est le game over.
- Collecte 🔋 batteries, ⚡ bornes, 🪙 pièces vertes, 🍃 feuilles.
- Évite 🚧 obstacles, 🛢️ bidons d'essence, 💨 nuages noirs.
- Chaque course rapporte des **crédits verts** à dépenser dans la boutique :
  Batterie +, Recharge rapide, Éco-conduite, Moteur propre et **Conversion
  électrique** (Thermique → Hybride → Électrique → Électrique premium).
- La progression est sauvegardée en `localStorage`.

## 📁 Fichiers

- `index.html` — structure et écrans (accueil, jeu, game over, boutique, aide)
- `style.css` — interface responsive, aucun asset externe
- `game.js` — boucle de jeu Canvas, équilibrage, boutique, sauvegarde

L'équilibrage se règle dans les constantes en tête de `game.js`
(`CAR_LEVELS`, `OBJECT_TYPES`, `UPGRADES`, `TICK`).

## 🚀 Déploiement

Site 100 % statique : déposer les 3 fichiers sur GitHub Pages, Netlify ou
Vercel suffit..
