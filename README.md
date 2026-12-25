# NÉON DÉRIVE — L'héritage de Sacha

Jeu d'aventure spatiale en 3D (Three.js 0.188.0), jouable dans le navigateur sur mobile et PC.
Tout tient dans `index.html` : ouvrez-le avec un accès à Internet (Three.js vient du CDN jsDelivr).

## Ce qu'on y fait

- Piloter librement dans deux systèmes, reliés par une porte : planètes, stations, ceintures, trous noirs, orages, créatures.
- Entrer dans les atmosphères, se poser, rouler et marcher au sol, s'amarrer et se promener dans les stations, explorer des épaves à pied.
- Suivre une histoire en deux actes (vingt chapitres), avec des choix, des cinématiques, plusieurs fins et une nouvelle partie+.
- Accepter des contrats (livraison, approvisionnement, prime, minage, sauvetage, course), commercer, miner.
- Améliorer le vaisseau, en acheter un autre, changer d'arme et de couleurs, recruter un équipage et des ailiers, bâtir sa base.
- Déclencher des pouvoirs (impulsion électromagnétique, ralenti, miroir), soigner sa réputation, tenter la contrebande.
- Jouer le défi du jour ou les cuirassés à la chaîne, prendre des photos, piloter en inclinant le téléphone.
- **À plusieurs** (sur la page publiée, entre personnes connectées à claude.ai) : classement, pilotes visibles en direct, arène en coopération.
- En français ou en anglais (réglages).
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
| `01` à `07` | socle, qualité, traduction (`03_en` : textes anglais, `04_i18n`), textes néon |
| `10` | sons et musique |
| `15` à `17` | nébuleuse, étoiles, soleil, planètes |
| `20` à `23` | modèles 3D (`21_shipkit` : détails de coque, tuyères, canons, antennes) |
| `30` à `33` | particules, explosions, tirs, pièces animées des vaisseaux |
| `40` | données : univers, commerce, vaisseaux, scénario |
| `41`, `42` | second système, modèle de la base |
| `45`, `46` | monde spatial et surfaces |
| `50` à `57` | joueur, combat, boss |
| `58`, `59` | sensations (esquive, armes, cockpit), progression et butin |
| `60` à `69` | missions, arène, rencontres, combat, ailiers, univers, à pied, lieux, progression |
| `70` à `74` | interface, acte II, écran du pilote, confort, à plusieurs |
| `80`, `82` | boucle principale, commandes et manette |

## Liens utiles

- `index.html#boss` : entraînement contre le premier boss, sans enregistrement.
- `index.html#acte2` : aperçu du début de l'acte II, sans enregistrement.
- La sauvegarde est faite dans le navigateur (`localStorage`).
