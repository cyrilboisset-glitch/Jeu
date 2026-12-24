# NÉON DÉRIVE — L'héritage de Sacha

Jeu d'aventure spatiale en 3D (Three.js 0.188.0), jouable dans le navigateur sur mobile et PC.
Tout tient dans `index.html` : ouvrez-le avec un accès à Internet (Three.js vient du CDN jsDelivr).

## Ce qu'on y fait

- Piloter librement dans un système : cinq planètes, cinq stations, une ceinture d'astéroïdes.
- Entrer dans les atmosphères, se poser, charger des marchandises, s'amarrer aux stations.
- Suivre une histoire en douze chapitres (deux boss, deux fins).
- Accepter des contrats (livraison, approvisionnement, prime, minage, sauvetage, course), commercer, miner.
- Améliorer le vaisseau ou en acheter un autre.

## Modifier le jeu

`index.html` est généré : modifiez les fichiers de `src/`, puis lancez

```sh
python3 build.py
```

Les fichiers `src/*.js` sont assemblés dans l'ordre de leur nom en un seul module, dans `src/page.html`.

| Fichiers | Contenu |
| --- | --- |
| `01` à `07` | socle, qualité, post-traitement, textes néon |
| `10` | sons et musique |
| `15` à `17` | nébuleuse, étoiles, soleil, planètes |
| `20` à `23` | modèles 3D |
| `30` à `32` | particules, explosions, tirs |
| `40` | données : univers, commerce, vaisseaux, scénario |
| `45`, `46` | monde spatial et surfaces |
| `50` à `60` | joueur, combat, boss, missions |
| `70`, `80` | interface, boucle principale |

## Liens utiles

- `index.html#boss` : entraînement contre le premier boss, sans enregistrement.
- La sauvegarde est faite dans le navigateur (`localStorage`).
