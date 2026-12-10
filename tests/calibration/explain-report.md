# Rapport des explications

Produit par `npm run explain` le 2026-12-10, 3,0 min, profil standard, moteur Stockfish 19 Lite WASM.

Jeu : 5 miniatures et 12 parties réelles (`tests/reference/`), les deux camps.

## Niveau de certitude le plus fort par faute

| | certain | probable | indicatif seulement | total |
| --- | --- | --- | --- | --- |
| Toutes les fautes | 51 % | 20 % | 29 % | 99 |
| Erreurs et gaffes | 54 % | 21 % | 25 % | 48 |
| Imprécisions | 47 % | 20 % | 33 % | 51 |

Motif enregistré : matériel perdu 29, gain manqué 7, mat permis 10, mat manqué 4, aucun 49.

Faits produits sur les fautes : materiel 36, ecart 29, sans_defense 18, mat 14, clouage 9, decouverte 7, fourchette 7, enfilade 3.

Coups sans faute portant une explication (mat, gain de matériel ou motif) : 234 sur 1005.

Anomalies : 0

## Toutes les erreurs et gaffes, à relire

**Mat du lettré 2.g4** — Gaffe

- *Certain* — Après g4, les Noirs matent en 1 : 2...Qh4#.

**Mat du berger 3...Nf6** — Gaffe

- *Certain* — Après Nf6, les Blancs matent en 1 : 4.Qxf7#.

**Mat de Légal 4...g6** — Erreur

- *Certain* — Dans la variante du moteur, g6 coûte aux Noirs un fou et un pion contre un cavalier (1 point de matériel) : 4...g6 5.Nxe5 dxe5 6.Qxg4 Nc6 7.O-O Nd4 8.Qd1 Bh6 9.d3 … Avec 4...Nc6, ils ne perdaient rien.
- *Probable* — Réfutation — attaque à la découverte (5.Nxe5) : en quittant f3, le cavalier blanc libère la dame blanche en d1, qui attaque le fou noir en g4.

**Mat de Légal 5...Bxd1** — Gaffe

- *Certain* — Après Bxd1, les Blancs matent en 2 : 6.Bxf7+ Ke7 7.Nd5#.

**Partie de l'Opéra (Morphy, 1858) 9...b5** — Erreur

- *Indicatif* — Le moteur préfère 9...Qc7 (+2.29, contre +4.19 après b5) : 9...Qc7 10.a4 Na6 11.Bxa6 bxa6 12.Bxf6 … Les variantes ne montrent ni perte de matériel ni motif tactique reconnu : l'écart tient à des éléments de position que l'application ne sait pas encore nommer.

**Piège Blackburne-Shilling 5.Nxf7** — Gaffe

- *Probable* — Réfutation — fourchette (5...Qxg2) : la dame noire en g2 attaque la tour blanche en h1 et le pion blanc en e4.

**Piège Blackburne-Shilling 7.Be2** — Gaffe

- *Certain* — Après Be2, les Noirs matent en 1 : 7...Nf3#.

**DrKing_Schultz — MagnusCarlsen (2026.11.03) 31...b3** — Gaffe

- *Certain* — 31...Bxd4 gagnait un cavalier et un pion contre un fou (1 point de matériel) : 31...Bxd4 32.Rxd4 bxc3 33.bxc3 Qb2 34.Qd1 Qxc3 35.Kh2 Qe3 …

**DrKing_Schultz — MagnusCarlsen (2026.11.03) 32.Bb1** — Gaffe

- *Indicatif* — Le moteur préfère 32.Bxf5 (+1.83, contre +0.07 après Bb1) : 32.Bxf5 Bxd4 33.Bxc8 Be3 34.Ra6 Qc7 … Les variantes ne montrent ni perte de matériel ni motif tactique reconnu : l'écart tient à des éléments de position que l'application ne sait pas encore nommer.

**DrKing_Schultz — MagnusCarlsen (2026.11.03) 33...Be6** — Erreur

- *Certain* — Dans la variante du moteur, Be6 coûte aux Noirs un fou et un pion (4 points de matériel) : 33...Be6 34.Qg6 Rc8 35.Rxd5 Rc6 36.Rd4 Bc8 37.Qh5 …
- *Probable* — Réfutation — clouage (34.Qg6) : la dame blanche en g6 cloue le fou noir en e6 devant la dame noire en b6.

**DrKing_Schultz — MagnusCarlsen (2026.11.03) 34.Kh2** — Gaffe

- *Probable* — Manqué — clouage (34.Qg6) : la dame blanche en g6 cloue le fou noir en e6 devant la dame noire en b6.

**DrKing_Schultz — MagnusCarlsen (2026.11.03) 37.gxf5** — Erreur

- *Indicatif* — Le moteur préfère 37.Ra4 (0.00, contre -1.35 après gxf5) : 37.Ra4 Kg7 38.Qg3 Kh7. Les variantes ne montrent ni perte de matériel ni motif tactique reconnu : l'écart tient à des éléments de position que l'application ne sait pas encore nommer.

**DrKing_Schultz — MagnusCarlsen (2026.11.03) 41...Rfg8** — Gaffe

- *Certain* — Dans la variante du moteur, Rfg8 coûte aux Noirs une tour contre un fou (2 points de matériel) : 41...Rfg8 42.Bxf5+ Rg6 43.Bxg6+ Rxg6 44.f5 Bxf5 45.Rxg6 Bxg6 46.Qf3 … Avec 41...Rg6, ils gagnaient une tour contre un fou et un pion (1 point de matériel).
- *Probable* — Réfutation — clouage (42.Bxf5+) : le fou blanc en f5 cloue le fou noir en e6 devant la dame noire en d7.

**DrKing_Schultz — MagnusCarlsen (2026.11.03) 33...b4** — Erreur

- *Certain* — Dans la variante du moteur, b4 coûte aux Noirs un pion (1 point de matériel) : 33...b4 34.Be4 Nb6 35.axb4 Qb5 36.Bd3 Qa4 37.Be2 d5 38.Bd3 … Avec 33...Ne3, ils ne perdaient rien.

**DrKing_Schultz — MagnusCarlsen (2026.11.03) 34.axb4** — Erreur

- *Certain* — 34.Be4 gagnait un cavalier et un pion contre un fou (1 point de matériel) : 34.Be4 Nb6 35.axb4 Qb5 36.Bd3 Nc4 37.Bxc4 Qxc4 38.c3 …

**DrKing_Schultz — MagnusCarlsen (2026.11.03) 53...Kg6** — Erreur

- *Indicatif* — Le moteur préfère 53...f5 (-1.56, contre -0.17 après Kg6) : 53...f5 54.Qc8 g4 55.hxg4 fxg4 56.b4 … Les variantes ne montrent ni perte de matériel ni motif tactique reconnu : l'écart tient à des éléments de position que l'application ne sait pas encore nommer.

**MagnusCarlsen — javirec (2026.11.05) 28.Rf1** — Erreur

- *Certain* — 28.Bh4 gagnait un pion (1 point de matériel) : 28.Bh4 Rf8 29.Ng4 Qe8 30.Nxh6+ Kh8 31.Qxe8 Rxe8 32.Nf7+ Kg8 …
- *Probable* — Réfutation — fourchette (29...Qe8) : la dame noire en e8 attaque la dame blanche en g6 et le cavalier blanc en c6.
- *Probable* — Manqué — clouage (28.Bh4) : le fou blanc en h4 cloue le cavalier noir en f6 devant la dame noire en e7.

**MagnusCarlsen — javirec (2026.11.05) 33.exf6** — Erreur

- *Indicatif* — Le moteur préfère 33.Rxf6 (+2.79, contre +1.04 après exf6) : 33.Rxf6 Qe8 34.Rxf8+ Kxf8 35.Qxe8+ Kxe8 … Les variantes ne montrent ni perte de matériel ni motif tactique reconnu : l'écart tient à des éléments de position que l'application ne sait pas encore nommer.

**MagnusCarlsen — javirec (2026.11.05) 33...Qd7** — Gaffe

- *Certain* — Dans la variante du moteur, Qd7 coûte aux Noirs un cavalier et un pion (4 points de matériel) : 33...Qd7 34.Rf3 Rf7 35.fxg7 Rxf3 36.gxf3 Qd5 37.Qf6 …

**MagnusCarlsen — javirec (2026.11.05) 34...Qf7** — Erreur

- *Probable* — Réfutation — attaque à la découverte (35.fxg7) : en quittant f6, le pion blanc libère la tour blanche en f3, qui attaque la dame noire en f7.

**MikeZhuk — MagnusCarlsen (2026.11.05) 18...Bxd4** — Erreur

- *Probable* — Réfutation — attaque à la découverte (19.c5) : en quittant c4, le pion blanc libère le fou blanc en f1, qui attaque la dame noire en a6.

**MikeZhuk — MagnusCarlsen (2026.11.05) 20.Bxd4** — Erreur

- *Certain* — 20.cxb6 gagnait un cavalier contre un pion (2 points de matériel) : 20.cxb6 Bxe3 21.Nc4 Bxf2+ 22.Kxf2 Qc5+ 23.Qe3 Qxe3+ 24.Kxe3 …
- *Probable* — Manqué — pièce mal défendue (20.cxb6) : le cavalier noir en b6 est pris par un pion, de moindre valeur.

**MikeZhuk — MagnusCarlsen (2026.11.05) 21.cxb6** — Gaffe

- *Certain* — Dans la variante du moteur, cxb6 coûte aux Blancs un fou (3 points de matériel) : 21.cxb6 Rxd2 22.g4 Bg6 23.bxa7 Qxa7 24.Re2 Rd3 25.Rc3 …
- *Probable* — Réfutation — pièce sans défense (21...Rxd2) : le cavalier blanc en d2 n'est défendu par aucune pièce.
- *Probable* — Manqué — fourchette (22.Qxb7) : la dame blanche en b7 attaque la tour noire en a8 et le pion noir en c6.

**MikeZhuk — MagnusCarlsen (2026.11.05) 33.Rf3** — Erreur

- *Certain* — Dans la variante du moteur, Rf3 coûte aux Blancs une tour (5 points de matériel) : 33.Rf3 Be4 34.Qc5 Rd3 35.Qb6 Rxf3 36.Kg1 …
- *Probable* — Réfutation — clouage (33...Be4) : le fou noir en e4 cloue la tour blanche en f3 devant le roi blanc en g2.

**MikeZhuk — MagnusCarlsen (2026.11.05) 34.Qxf7** — Erreur

- *Certain* — Après Qxf7, les Noirs matent en 13 : 34...Rxf2+ 35.Kg1 Rxf3 36.Qxf3 Bxf3 37.g4 b4 38.h4 b3 39.h5 Bxg4 40.Kf1 …

**wolfeyvgc — MagnusCarlsen (2026.11.07) 14.Qh5** — Gaffe

- *Probable* — Réfutation — pièce mal défendue (15...Nxe5) : la tour blanche en e5 est prise par un cavalier, de moindre valeur.

**wolfeyvgc — MagnusCarlsen (2026.11.07) 15.Nxf7** — Gaffe

- *Certain* — Dans la variante du moteur, Nxf7 coûte aux Blancs un fou et deux cavaliers contre une tour et trois pions (1 point de matériel) : 15.Nxf7 gxh5 16.Nxd8 Rexd8 17.Nxd5 Rxd5 18.Bxc4 Rd8 19.Bxd5+ Rxd5 … Avec 15.Qd1, ils ne perdaient rien.
- *Probable* — Réfutation — pièce mal défendue (15...gxh5) : la dame blanche en h5 est prise par un pion, de moindre valeur.
- *Probable* — Manqué — pièce mal défendue (16.dxe5) : le fou noir en e5 est pris par un pion, de moindre valeur.

**wolfeyvgc — MagnusCarlsen (2026.11.07) 18.h3** — Erreur

- *Certain* — Dans la variante du moteur, h3 coûte aux Blancs un cavalier et un pion (4 points de matériel) : 18.h3 Kh8 19.Ne2 Bxd4 20.g4 Bg6.

**JuliusJJ12 — MagnusCarlsen (2026.11.07) 6.b4** — Erreur

- *Certain* — Dans la variante du moteur, b4 coûte aux Blancs un pion (1 point de matériel) : 6.b4 cxb4 7.axb4 Bxb4 8.Bb2 Nf6 9.e5 Ne4 10.Nxe4 Bxe4 … Avec 6.d4, ils ne perdaient rien.

**JuliusJJ12 — MagnusCarlsen (2026.11.07) 8.Ng5** — Gaffe

- *Certain* — Dans la variante du moteur, Ng5 coûte aux Blancs deux cavaliers et un pion contre un fou (4 points de matériel) : 8.Ng5 Qxg5 9.Bb2 Bxc3 10.Bxc3 Nc6 11.Bg2 Nd8 12.h4 …
- *Probable* — Réfutation — pièce sans défense (8...Qxg5) : le cavalier blanc en g5 n'est défendu par aucune pièce.

**MagnusCarlsen — Dimeax (2026.11.07) 9...O-O** — Gaffe

- *Certain* — Dans la variante du moteur, O-O coûte aux Noirs un pion (1 point de matériel) : 9...O-O 10.dxe5 dxe5 11.Qxe5 Qxe5 12.Nxe5 Nc5 13.Nd4 Ne4 14.f3 … Avec 9...Nf5, ils ne perdaient rien.

**MagnusCarlsen — Dimeax (2026.11.07) 13...Bg6** — Erreur

- *Indicatif* — Le moteur préfère 13...Nb4 (+2.53, contre +4.09 après Bg6) : 13...Nb4 14.Kd2 Nbc6 15.Nd3 Rfd8 16.c3 … Les variantes ne montrent ni perte de matériel ni motif tactique reconnu : l'écart tient à des éléments de position que l'application ne sait pas encore nommer.

**HugoKeleti-official — MagnusCarlsen (2026.11.07) 27.a3** — Erreur

- *Certain* — Dans la variante du moteur, a3 coûte aux Blancs un pion (1 point de matériel) : 27.a3 fxg3 28.fxg3 Bxg3 29.Rf1 Rd7 30.Nf3 f5 31.Nd4 Re4 … Avec 27.Rf1, ils ne perdaient rien.
- *Probable* — Réfutation — fourchette (28...Bxg3) : le fou noir en g3 attaque la tour blanche en e1 et le pion blanc en h4.

**HugoKeleti-official — MagnusCarlsen (2026.11.07) 28.Rxe6** — Erreur

- *Certain* — Dans la variante du moteur, Rxe6 coûte aux Blancs deux tours contre un cavalier et deux pions (5 points de matériel) : 28.Rxe6 fxe6 29.fxg3 Kc8 30.Nxc6 Rd7 31.Rxd5 exd5 …
- *Probable* — Réfutation — pièce mal défendue (28...fxe6) : la tour blanche en e6 est prise par un pion, de moindre valeur.

**MagnusCarlsen — bearvssharkfan (2026.11.07) 9.Bd3** — Erreur

- *Indicatif* — Le moteur préfère 9.c5 (+1.94, contre +0.74 après Bd3) : 9.c5 dxc5 10.dxc5 N6d7 11.h3 a5 … Les variantes ne montrent ni perte de matériel ni motif tactique reconnu : l'écart tient à des éléments de position que l'application ne sait pas encore nommer.

**MagnusCarlsen — bearvssharkfan (2026.11.07) 11...Nc6** — Erreur

- *Indicatif* — Le moteur préfère 11...c5 (+0.75, contre +2.06 après Nc6) : 11...c5 12.d5 Nc6 13.Qe4 Nd4 14.Nxd4 … Les variantes ne montrent ni perte de matériel ni motif tactique reconnu : l'écart tient à des éléments de position que l'application ne sait pas encore nommer.

**MagnusCarlsen — bearvssharkfan (2026.11.07) 13...Nb4** — Erreur

- *Probable* — Manqué — clouage (14...Qxf6) : la dame noire en f6 cloue le cavalier blanc en f3 devant la tour blanche en f1.

**PietroCheckmate — MagnusCarlsen (2026.11.07) 13.Nb1** — Erreur

- *Indicatif* — Le moteur préfère 13.d5 (+1.42, contre +0.11 après Nb1) : 13.d5 Nb8 14.e5 exd5 15.cxd5 dxe5 … Les variantes ne montrent ni perte de matériel ni motif tactique reconnu : l'écart tient à des éléments de position que l'application ne sait pas encore nommer.

**PietroCheckmate — MagnusCarlsen (2026.11.07) 14.Bf4** — Gaffe

- *Certain* — Dans la variante du moteur, Bf4 coûte aux Blancs un pion (1 point de matériel) : 14.Bf4 Nxf3+ 15.Qxf3 Nxd4 16.Qd1 c5 17.Nc3 Bc6 … Avec 14.Nbd2, ils ne perdaient rien.

**ColeooyChess — MagnusCarlsen (2026.11.07) 24.h5** — Erreur

- *Probable* — Réfutation — pièce mal défendue (25...Rxh5) : la dame blanche en h5 est prise par une tour, de moindre valeur.

**Elbebiber — MagnusCarlsen (2026.11.28) 14...g5** — Erreur

- *Certain* — Dans la variante du moteur, g5 coûte aux Noirs un pion (1 point de matériel) : 14...g5 15.hxg5 c6 16.d5 Ra6 17.c5 Qxg5 18.cxd6 Bd7 … Avec 14...Nf6, ils ne perdaient rien.

**Elbebiber — MagnusCarlsen (2026.11.28) 21...Qf6** — Erreur

- *Indicatif* — Le moteur préfère 21...Bxf5 (-0.60, contre +0.85 après Qf6) : 21...Bxf5 22.Qxf5 Re6 23.Re2 Rf6 24.Qe4. Les variantes ne montrent ni perte de matériel ni motif tactique reconnu : l'écart tient à des éléments de position que l'application ne sait pas encore nommer.

**Elbebiber — MagnusCarlsen (2026.11.28) 23.Qe2** — Gaffe

- *Indicatif* — Le moteur préfère 23.e4 (+0.81, contre -0.86 après Qe2) : 23.e4 Kh8 24.Qc3 Rg8 25.Rd3 Rg7 … Les variantes ne montrent ni perte de matériel ni motif tactique reconnu : l'écart tient à des éléments de position que l'application ne sait pas encore nommer.

**Elbebiber — MagnusCarlsen (2026.11.28) 25.Kf1** — Erreur

- *Probable* — Réfutation — enfilade (26...Bg4) : le fou noir en g4 attaque la dame blanche en e2, et derrière lui la tour blanche en d1.
- *Probable* — Manqué — clouage (25.Qh5) : la dame blanche en h5 cloue le cavalier noir en h6 devant le roi noir en h8.

**Elbebiber — MagnusCarlsen (2026.11.28) 25...Bg4** — Gaffe

- *Probable* — Manqué — enfilade (26...Bg4) : le fou noir en g4 attaque la dame blanche en e2, et derrière lui la tour blanche en d1.

**Elbebiber — MagnusCarlsen (2026.11.28) 29.Rd2** — Gaffe

- *Indicatif* — Le moteur préfère 29.Kd2 (+0.47, contre -2.37 après Rd2) : 29.Kd2 Bxd1 30.Kxd1 c5 31.Rh1 cxd4 … Les variantes ne montrent ni perte de matériel ni motif tactique reconnu : l'écart tient à des éléments de position que l'application ne sait pas encore nommer.

**Elbebiber — MagnusCarlsen (2026.11.28) 30.Rxc2** — Erreur

- *Probable* — Réfutation — pièce mal défendue (31...Rxf2) : la dame blanche en f2 est prise par une tour, de moindre valeur.
- *Probable* — Manqué — clouage (31.Rh1) : la tour blanche en h1 cloue le cavalier noir en h6 devant le roi noir en h8.

**Elbebiber — MagnusCarlsen (2026.11.28) 31.Qxg2** — Gaffe

- *Certain* — Après Qxg2, les Noirs matent en 2 : 31...Qxe3+ 32.Kd1 Qxe1#.

## Coups sans faute expliqués : un sur dix, à relire

**Mat du lettré 2...Qh4#**

- *Certain* — Qh4# : échec et mat.

**Partie de l'Opéra (Morphy, 1858) 9.Bg5**

- *Probable* — Clouage (9.Bg5) : le fou blanc en g5 cloue le cavalier noir en f6 devant la dame noire en e7.

**Piège Blackburne-Shilling 5...Qxg2**

- *Certain* — Dans la variante du moteur, Qxg2 gagne une dame contre un cavalier (6 points de matériel) : 5...Qxg2 6.Nc3 Qxh1+ 7.Bf1 Nf3+ 8.Qxf3 Qxf3 9.Nxh8 …
- *Probable* — Fourchette (5...Qxg2) : la dame noire en g2 attaque la tour blanche en h1 et le pion blanc en e4.

**DrKing_Schultz — MagnusCarlsen (2026.11.03) 48.Rh4**

- *Certain* — Dans la variante du moteur, Rh4 gagne un fou (3 points de matériel) : 48.Rh4 Qg7 49.Qxe6 Qg5 50.Qf7+ Qg7 51.Qxg7+ Kxg7 52.Rf4 …

**DrKing_Schultz — MagnusCarlsen (2026.11.03) 51...Kh6**

- *Certain* — Dans la variante du moteur, Kh6 gagne un pion (1 point de matériel) : 51...Kh6 52.b4 Qxd4 53.Kb3 f5 54.b5 f4 55.b6 f3 56.b7 …

**MagnusCarlsen — javirec (2026.11.05) 11.Rxf5**

- *Certain* — Dans la variante du moteur, Rxf5 gagne un pion (1 point de matériel) : 11.Rxf5 Ne5 12.Rf1 d5 13.exd5 O-O 14.Ng3 …

**MagnusCarlsen — javirec (2026.11.05) 46.dxe5**

- *Certain* — Dans la variante du moteur, dxe5 gagne un pion (1 point de matériel) : 46.dxe5 Ke6 47.Kf4 Kf7 48.Ke4 Kf8 49.e6.

**MikeZhuk — MagnusCarlsen (2026.11.05) 19.c5**

- *Certain* — Dans la variante du moteur, c5 gagne un cavalier contre deux pions (1 point de matériel) : 19.c5 Qa5 20.cxb6 Bxe3 21.Nc4 Bxf2+ 22.Kxf2 Qc5+ 23.Qe3 …
- *Probable* — Attaque à la découverte (19.c5) : en quittant c4, le pion blanc libère le fou blanc en f1, qui attaque la dame noire en a6.

**MikeZhuk — MagnusCarlsen (2026.11.05) 35...Rxf3**

- *Certain* — Rxf3 force le mat en 8 : 35...Rxf3 36.Qxf3 Bxf3 37.g4 b4 38.h4 Rc2 39.g5 b3 40.g6+ Kh8 41.Kf1 …

**wolfeyvgc — MagnusCarlsen (2026.11.07) 13...Bxf6**

- *Certain* — Dans la variante du moteur, Bxf6 gagne un fou contre un pion (2 points de matériel) : 13...Bxf6 14.Nxd5 Qxd5 …

**wolfeyvgc — MagnusCarlsen (2026.11.07) 28...c3**

- *Probable* — Attaque à la découverte (28...c3) : en quittant c4, le pion noir libère le fou noir en f7, qui attaque le fou blanc en a2.

**JuliusJJ12 — MagnusCarlsen (2026.11.07) 17...Ne4+**

- *Certain* — Dans la variante du moteur, Ne4+ gagne une tour et un pion contre un cavalier (3 points de matériel) : 17...Ne4+ 18.Rxe4 Bxe4 19.c4 bxc4 20.Bf1 Bd5 21.Kc3 O-O.
- *Probable* — Fourchette (17...Ne4+) : le cavalier noir en e4 attaque le roi blanc en d2 et le pion blanc en g3.

**JuliusJJ12 — MagnusCarlsen (2026.11.07) 31...a4**

- *Certain* — a4 force le mat en 6 : 31...a4 32.Kd1 a3 33.Ke1 a2 34.Kd2 a1=Q 35.Ke2 Qb2+ 36.Kd1 Rc1#.

**JuliusJJ12 — MagnusCarlsen (2026.11.07) 36...Rc1#**

- *Certain* — Rc1# : échec et mat.

**MagnusCarlsen — Dimeax (2026.11.07) 35.fxg7**

- *Certain* — Dans la variante du moteur, fxg7 gagne un pion et une promotion contre un cavalier (6 points de matériel) : 35.fxg7 Kc7 36.g8=Q h5 37.Qg7 …

**HugoKeleti-official — MagnusCarlsen (2026.11.07) 27...fxg3**

- *Certain* — Dans la variante du moteur, fxg3 gagne un pion (1 point de matériel) : 27...fxg3 28.fxg3 Bxg3 29.Rf1 Rd7 30.Nf3 f6 31.Nd4 e5 32.Nf5 …

**HugoKeleti-official — MagnusCarlsen (2026.11.07) 37...Bd4**

- *Certain* — Dans la variante du moteur, Bd4 gagne une promotion contre un pion (7 points de matériel) : 37...Bd4 38.Kc2 g1=Q 39.Bh6 Be3 40.Bxe3 Nxe3+ 41.Kd3 …

**MagnusCarlsen — bearvssharkfan (2026.11.07) 20...exd5**

- *Probable* — Attaque à la découverte (20...exd5) : en quittant e6, le pion noir libère la dame noire en e7, qui attaque la dame blanche en e2.

**PietroCheckmate — MagnusCarlsen (2026.11.07) 18...exf4**

- *Certain* — Dans la variante du moteur, exf4 gagne un pion (1 point de matériel) : 18...exf4 19.Qd2 Bf6 20.Nc3 Be5 21.Kh1 g5 22.Bc2 b5.

**PietroCheckmate — MagnusCarlsen (2026.11.07) 37...Be6**

- *Certain* — Dans la variante du moteur, Be6 gagne une tour contre un pion (4 points de matériel) : 37...Be6 38.e5 c5 39.Rxb3 Bxb3 40.exd6 Rxd6 41.Kh2.

**PietroCheckmate — MagnusCarlsen (2026.11.07) 51.Kc7**

- *Certain* — Le mat était déjà inévitable : 51...Qc5+ 52.Kb7 Qxd6 53.h4 Rb5+ 54.Ka7 Qa3#. 51.Kb7 le retardait : mat en 10 au lieu de 4.

**ColeooyChess — MagnusCarlsen (2026.11.07) 27...Bxg2**

- *Certain* — Dans la variante du moteur, Bxg2 gagne une tour contre un fou (2 points de matériel) : 27...Bxg2 28.Kxg2 Rf8 29.Nf3 Bd8 30.a4 Rhf5 31.Rh1 Be7 32.Kg3 …
- *Probable* — Pièce mal défendue (27...Bxg2) : la tour blanche en g2 est prise par un fou, de moindre valeur.

**ColeooyChess — MagnusCarlsen (2026.11.07) 45...g2**

- *Certain* — Dans la variante du moteur, g2 gagne une promotion contre un pion (7 points de matériel) : 45...g2 46.Rxf2 g1=Q 47.Rxf5 exf5 48.b5 f4 49.Kf3 Qf1+ 50.Ke4 …

**Elbebiber — MagnusCarlsen (2026.11.28) 30...Rxg2**

- *Certain* — Dans la variante du moteur, Rxg2 gagne deux pions (2 points de matériel) : 30...Rxg2 31.Kd3 Rxf2 32.exf4 Rxf3+ 33.Kd2 Rxe1 34.Kxe1 Rxf4 …

