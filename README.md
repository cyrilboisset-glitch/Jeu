# NÉON DÉRIVE — L'héritage de Sacha

Jeu d'aventure spatiale en 3D (Three.js 0.188.0), jouable dans le navigateur sur mobile et PC.
Tout tient dans `index.html` : ouvrez-le avec un accès à Internet (Three.js vient du CDN jsDelivr).

## Ce qu'on y fait

- Piloter librement dans un système : cinq planètes, cinq stations, une ceinture d'astéroïdes.
- Entrer dans les atmosphères, se poser, charger des marchandises, s'amarrer aux stations.
- Suivre une histoire en douze chapitres (deux boss, deux fins).
- Accepter des contrats (livraison, approvisionnement, prime, minage, sauvetage, course), commercer, miner.
- Améliorer le vaisseau, en acheter un autre, changer d'arme et de peinture.
- Esquiver en tonneau, voler en vue poursuite, large ou cockpit.
- Monter en niveau, équiper des modules ramassés sur les ennemis, abattre des as, retrouver les huit journaux de Sacha, débloquer des trophées.
- Jouer l'**arène** : vagues sans fin, un boss toutes les cinq vagues, une amélioration au choix après chaque vague, record à battre.
- Au doigt, à la souris et au clavier, ou à la manette.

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
| `20` à `23` | modèles 3D (`21_shipkit` : détails de coque, tuyères, canons, antennes) |
| `30` à `33` | particules, explosions, tirs, pièces animées des vaisseaux |
| `40` | données : univers, commerce, vaisseaux, scénario |
| `45`, `46` | monde spatial et surfaces |
| `50` à `57` | joueur, combat, boss |
| `58`, `59` | sensations (esquive, armes, cockpit), progression et butin |
| `60` à `63` | missions, arène, rencontres |
| `70`, `72` | interface, écran du pilote |
| `80`, `82` | boucle principale, commandes et manette |

## Liens utiles

- `index.html#boss` : entraînement contre le premier boss, sans enregistrement.
- La sauvegarde est faite dans le navigateur (`localStorage`).
