#!/usr/bin/env python3
"""Assemble le jeu en un seul fichier : src/page.html + src/anime*.css + src/*.js (par ordre de nom) -> index.html."""
import pathlib

root = pathlib.Path(__file__).resolve().parent
src = root / 'src'
code = '\n'.join(p.read_text(encoding='utf-8').rstrip() + '\n' for p in sorted(src.glob('*.js')))
page = (src / 'page.html').read_text(encoding='utf-8')
assert page.count('/*@@CODE@@*/') == 1
css = (src / 'anime.css').read_text(encoding='utf-8').rstrip() + '\n' + (src / 'anime-fonts.css').read_text(encoding='utf-8').rstrip()
assert page.count('/*@@ANIME@@*/') == 1
page = page.replace('/*@@ANIME@@*/', css)
(root / 'index.html').write_text(page.replace('/*@@CODE@@*/', code.rstrip()), encoding='utf-8')
print(f'index.html : {len((root / "index.html").read_text(encoding="utf-8").splitlines())} lignes')
