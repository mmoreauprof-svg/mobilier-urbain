# Rapport de relecture — Guide commun V3 appliqué au code de MobilierUrbain

**Date** : 2026-12-05 · **Version relue** : commit `87b5e1c` (arbre de travail propre, aucune modification non commitée)
**Référentiel** : `_Global\GuideCommunRelectureCodeV3.md` (v3 du 19/10/2026 — nouveauté : section 16 « Rendu et mise en page », périmètre d'une relecture, « un contrôle doit savoir échouer »)
**Destinataire** : Développement

---

## 1. Synthèse

**17 constats** : 2 élevés, 5 moyens, 7 mineurs, 3 informatifs. Les 8 premiers (F1–F8) méritent une correction ; les autres sont des améliorations de robustesse, de tests ou de documentation.

Neuf des constats ont été **reproduits en direct** dans l'application (serveur local, navigateur intégré, mesures `getBoundingClientRect`/`elementFromPoint`, captures d'écran) ; les autres reposent sur la lecture du code et sont signalés comme tels. Les données de test créées pendant ces vérifications ont été supprimées (base IndexedDB et `localStorage` du navigateur de test remis à vide).

| # | Gravité | Section guide | Constat | Reproduit |
|---|---|---|---|---|
| F1 | **Élevé** | 5a, 5b, 15 | `nombre` d'un fichier `.gpkg` importé rendu **sans échappement ni validation** → exécution de code, sans aucun clic (badge de l'icône) | ✅ |
| F2 | **Élevé** | 6, 8, 13 | La dernière position GPS n'expire **jamais** : après une perte de signal, les objets sont enregistrés **silencieusement à l'ancien emplacement** | ✅ |
| F3 | Moyen | 16 | La bannière d'erreur **recouvre** des contrôles (case « Corbeilles » du filtre sur PC ; bouton Recentrer, case « Bancs », liste « Type » du formulaire sur mobile) | ✅ + captures |
| F4 | Moyen | 6, 8, 5b | Import : objets invalides **écrits avant d'être validés** (uid NULL, lat/lon NaN) ; « Remplacer » **non atomique** ; un objet invalide en base bloque ensuite l'affichage de tous les suivants | ✅ |
| F5 | Moyen | 6, 7 | Un formulaire « Nouveau » rouvert après « Modifier l'emplacement » contient les **champs résiduels** de l'objet précédent | ✅ |
| F6 | Moyen | 6 | **Double soumission** du formulaire = 2 objets au même point, sans alerte de doublon | ✅ |
| F7 | Moyen (à confirmer) | 6, 12 | Cache des tuiles OSM : réponses « opaques », sans plafond → risque de saturer le quota du navigateur et de faire échouer les écritures IndexedDB | ❌ (appareil réel requis) |
| F8 | Moyen | 6 | Aucune demande de **stockage persistant** : les relevés (uniquement locaux) peuvent être purgés par le navigateur | lecture |
| F9 | Mineur | 14 | Le résumé « N/N tests OK » ne signale pas une **exécution interrompue** (« 0/0 tests OK » possible) | lecture |
| F10 | Mineur | 2, 14 | Le harnais de test est une **copie manuelle** du DOM d'`index.html` : le câblage réel n'est pas testé | lecture |
| F11 | Mineur | 6 | `storage.js` n'écoute pas `onabort` : une transaction avortée peut ne **jamais se terminer** | lecture |
| F12 | Mineur | 3b, 6 | `compteur_local` non validé : une valeur corrompue produit des `uid` `XX-NaN` identiques | lecture |
| F13 | Mineur | 13 | Dérives documentation ↔ code (voir §4) | lecture |
| F14 | Mineur | 16 | Manifest : `"purpose": "any maskable"` sur des icônes à coins arrondis transparents | lecture + image |
| F15 | Mineur | 16 | `ajusterPanneauxMobilesViewport` ignore la zone sûre iPhone et ne réinitialise pas ses styles en passant sur PC | lecture (non vérifié) |
| F16 | Info | 8 | Fusion fondée sur l'horloge de chaque appareil ; dates invalides comptées « version locale à jour » | lecture |
| F17 | Info | 5, 11, 12 | Pas de CSP ; zoom de page désactivé ; sous-domaines `{s}` OSM dépréciés | lecture |

**Échelle** — *Élevé* : données faussées ou code exécuté sans action volontaire de l'utilisateur. *Moyen* : perte ou blocage de fonctionnalité dans un scénario réaliste. *Mineur* : robustesse, tests, documentation.

---

## 2. Périmètre de la relecture (V3 — « Périmètre d'une relecture »)

Le guide demande, pour une première application de la V3, une lecture **intégrale** de tous les fichiers de l'application.

**Lus en entier** : `app/index.html`, `app/css/style.css`, `app/js/*.js` (13 fichiers), `app/service-worker.js`, `app/manifest.json`.

**Lus en partie** : `app/tests/test.html` (2 406 lignes) — moteur de test et doubles (l. 1–420), tests de popups/XSS/service worker (l. 590–710), tests de sélection de carte du 06/09 (l. 1190–1270), tests d'import et d'effacement (l. 1875–2010), fin d'exécution (l. 2370–2406), plus la **liste complète des 134 noms de tests** pour la matrice composant → tests. Le guide demande de lire le moteur, les doubles et les tests des exigences critiques : c'est fait ; les ~1 500 lignes restantes (tests déjà revus lors des relectures précédentes) n'ont pas été relues.

**Non relus** : `app/lib/` (Leaflet 1.9.4, geopackage-js 4.2.8 — sondage par motif uniquement, cf. §5) ; fichiers SVG des icônes (existence vérifiée par le service worker et les tests) ; `app/icons/app-icon-512.png` regardée visuellement.

**Empreintes SHA-1 des fichiers relus** (pour prouver, lors de la prochaine relecture, quels fichiers n'ont pas changé) :

```
878060e7780df4f7f56b689feb30b9eebb162b4b  app/index.html
be5e5dbdbc8ab92cdf69ddb83a2ce26714f29eb3  app/css/style.css
ddf282cb510a80eb0ed639a47455ca296ee97510  app/js/commerce.js
e44d04d9f1ae46282b573cd703e6378faed96973  app/js/device.js
6ec0ab36c4cd53d791bb4636b75aefd2ba2165cc  app/js/filtres.js
7aac980d48dd6270de890e23f4b918b9050ae8a6  app/js/geo.js
a3397e15f902c0595386874fbbad53d1a6c25a6a  app/js/gpkg.js
64c27262fa7f3a7a0c969f48112dc1ecb2452069  app/js/icones.js
af45b5da0349d56a24223b88ed3cb364c71527b5  app/js/interface.js
42f625c87af173b96e296b4b104b6d47be9134fb  app/js/map.js
9b52dcfc8987f414dba61b4a9b2b1a8c8381a921  app/js/mobilier.js
fed04141e45ec803588bbde4568198d9ef5447c9  app/js/position.js
337003e3e5fcd49dabf0a8241c6ffc80ced519dc  app/js/pwa.js
92f8ffe36a86eefe9a0f1ca7fab190692502e6e1  app/js/storage.js
3b3650a1d7e3b5e9304e91a82bc10246d7a6e990  app/js/util.js
0dc4f9b3eaff31744e9ff5a1b06127f5be5d7d22  app/service-worker.js
d49b47a69687fcffe4d853efdb9791fbb3687c5e  app/manifest.json
```

**Méthode** : lecture, recherches par motif (sections 1, 5, 6, 10, 12), contrôles mécaniques (section 2), puis vérification en direct des soupçons les plus lourds. Les tests automatisés n'ont **pas** été exécutés (demande de l'utilisateur).

---

## 3. Constats détaillés

### F1 — `nombre` non échappé ni validé : exécution de code via un `.gpkg` importé  [Élevé]

**Fichiers** : `app/js/mobilier.js:24`, `app/js/icones.js:26-32`, `app/js/gpkg.js:113-154` (`lireCouche`).

**Constat.** Le correctif du 06/09 a traité le `uid`, mais pas la **même classe de défaut** sur un autre champ. `nombre` est inséré tel quel dans du HTML à deux endroits :
- popup : `` `...<br>Nombre : ${objet.nombre}${commentaireHtml}...` `` (`mobilier.js:24`) ;
- badge de l'icône : `` `<span class="badge-nombre">${nombre}</span>` `` dans un `L.divIcon` (`icones.js:32`). La condition `!nombre || nombre <= 1` vaut `false` pour une chaîne non numérique : on emprunte donc la branche `divIcon`.

`lireCouche` ne contrôle pas le **type** de `nombre`. SQLite étant faiblement typé, une colonne déclarée `INTEGER` peut contenir du texte dans un fichier réédité à la main ; le champ n'est écarté que s'il vaut `undefined` (et pas `null`, cf. F4).

**Reproduction** (navigateur, page réelle) : `iconeMobilier('Banc', '<img src=x onerror="window.__pwn++">')` ajouté à la carte + `construirePopupMobilier({... nombre: <même valeur>})` inséré dans le DOM → `window.__pwn === 2` (code exécuté **deux fois**). Le cas du badge s'exécute dès l'affichage du marqueur, **sans clic** : il suffit d'importer le fichier (ou de relancer l'application, les objets importés étant persistés).

**Correctif suggéré** (défense en profondeur, trois niveaux) :
1. **À l'import** (`lireCouche`) : exiger `Number.isInteger(valeur) && valeur >= 1` pour `nombre` ; sinon compter l'objet dans `champsManquants` (« champs manquants ou corrompus ») et l'écarter.
2. **À l'affichage** : ne jamais interpoler une valeur non maîtrisée sans conversion — `const n = Number.isInteger(+nombre) && +nombre >= 1 ? +nombre : 1;` dans `iconeMobilier` et `construirePopupMobilier`.
3. **Filet** : ajouter une Content-Security-Policy par `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; img-src 'self' data: https://*.tile.openstreetmap.org; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'">` (à valider avec Leaflet et sql.js) : sans `unsafe-inline` pour les scripts, un `onerror="..."` injecté ne s'exécute plus.

**Test suggéré** (doit échouer sur le code actuel) : popup et icône construits avec `nombre = '<img src=x onerror=...>'` → après `innerHTML`, aucun élément `img`/attribut `onerror` dans le DOM ; et `lireCouche` sur une ligne `nombre = 'abc'` → `champsManquants === 1`.

---

### F2 — La position GPS n'expire jamais : enregistrement silencieux au mauvais endroit  [Élevé]

**Fichiers** : `app/js/position.js:3-46`, `app/js/mobilier.js:56`, `app/js/commerce.js:53`, `app/js/position.js:51-58` (`recentrerSurPosition`).

**Constat.** `dernierePosition` est écrasée à chaque fix mais **jamais effacée ni datée**. `onPositionErreur` affiche une bannière (une seule fois) mais conserve la position. Conséquences :
- après une perte de signal (tunnel, intérieur, mode avion, autorisation retirée), « + Mobilier » / « + Commerce » ouvrent directement le formulaire et enregistrent l'objet **à la dernière position connue**, parfois plusieurs centaines de mètres plus loin, **sans aucun avertissement** (la bannière a pu être fermée, ou n'a été affichée qu'une fois) ;
- le repli « sélection manuelle sur la carte » (§6.4bis, censé couvrir « signal perdu ») ne se déclenche donc jamais après un premier fix ;
- la précision (`coords.accuracy`) n'est pas non plus prise en compte : sur PC, un fix Wi-Fi à plusieurs centaines de mètres est traité comme une « position GPS récente ».

**Contradiction avec la documentation** : `Specifications.md` §6.4bis parle de « position GPS **récente** » ; `Tests-Manuels.md` **Erreur 9, étape 3** attend un « repli sur sélection manuelle » après coupure du GPS — comportement que le code ne produit pas.

**Reproduction** : `onPositionRecue(...)` puis `onPositionErreur(...)` → `getDernierePosition()` renvoie toujours `[48.8032, 2.1673]`.

**Correctif suggéré** : mémoriser `position.timestamp` (et `coords.accuracy`) ; `getDernierePosition()` renvoie `null` si l'âge dépasse un seuil nommé (ex. `AGE_MAX_POSITION_MS = 60000`) ou si la dernière notification était une erreur ; afficher dans le formulaire l'âge/précision de la position retenue (« Position GPS : il y a 8 s, ±12 m ») pour que l'utilisateur puisse juger ; `recentrerSurPosition` à aligner. Ajuster `Tests-Manuels.md` (Erreur 9) si le comportement retenu diffère.

**Test suggéré** : `onPositionRecue` puis avance de l'horloge (`Date.now` substituée) au-delà du seuil → `getDernierePosition() === null` et « + Mobilier » affiche la bannière de sélection au lieu du formulaire ; idem après `onPositionErreur`.

---

### F3 — La bannière d'erreur recouvre des contrôles  [Moyen] — section 16 (nouvelle)

**Fichiers** : `app/css/style.css:16-37` (`.banniere-erreur`), `:346-363` et `:419-423` (`.panneau-filtres`), `:257-267` (`.panneau-formulaire`), `:290-312` (boutons flottants mobiles).

**Constat.** La bannière est `position: fixed; top: 78px; z-index: 3000` sur toute la largeur. Les correctifs du 23/08 l'ont décalée sous la barre d'outils/le zoom, mais **pas sous les éléments qui s'ouvrent ensuite** (panneau de filtres, formulaire plein écran) ni sous le bouton « Recentrer » mobile. Or son `z-index` (3000) dépasse tous les autres (1500–2500) : tout ce qu'elle recouvre est **inaccessible au clic**. La bannière « Position GPS indisponible » est l'état **par défaut** sur un PC sans GPS (visible dans toutes les captures prises) et fréquent sur le terrain.

**Mesures** (`getBoundingClientRect` + `elementFromPoint` au centre de chaque élément ; captures d'écran concordantes) :

| Largeur | Bannière | Élément recouvert | Effet |
|---|---|---|---|
| PC (1024 px) | y = 78 → 116 | Panneau Filtres (y = 54 → 276) : ligne **« Corbeilles »** (y ≈ 95) | case **inatteignable** ; « Distributeurs de sacs » (y ≈ 118) à moitié coupée |
| Mobile (375 px) | y = 78 → 130 | Bouton **Recentrer** (y = 54 → 85) | 7 px du bas masqués |
| Mobile (375 px) | idem | Panneau Filtres (y = 94 → 316) | 1re case **« Banc »** inatteignable |
| Mobile (375 px) | idem | Formulaire mobilier plein écran, liste **« Type »** (y = 109 → 143) | **couverte** tant que la bannière reste affichée |

La bannière reste fermable (× à droite), ce qui limite la gravité, mais l'utilisateur doit deviner qu'elle masque la case/le champ.

**Correctif suggéré** (au choix) : (a) placer la bannière **en bas** de l'écran (au-dessus de la barre d'onglets / en bas de fenêtre sur PC), hors de toute zone de contrôle ; (b) la décaler dynamiquement sous le dernier élément ouvert ; (c) l'abaisser sous les panneaux (`z-index` < 1500) et la masquer automatiquement au bout de N secondes ; (d) au minimum, descendre `.panneau-filtres` sous la bannière quand elle est visible. Vérifier aussi le formulaire PC (bulle ancrée près du haut de la carte : même recouvrement possible).

**Test suggéré** : avec la vraie feuille de style (déjà chargée par le harnais) **et** le panneau de filtres muni de sa classe `panneau-filtres` (le harnais ne la lui donne pas, cf. F10), bannière visible : pour chaque case, `document.elementFromPoint(centre)` doit être la case. Le test actuel (`top >= 75`) ne détecte pas ce défaut — il doit être **confronté au moins une fois à une capture d'écran** (V3 §14).

---

### F4 — Import : objets invalides écrits avant validation ; « Remplacer » non atomique  [Moyen]

**Fichiers** : `app/js/gpkg.js:113-154` (`lireCouche`), `:350-405` (`appliquerImport`), `app/js/mobilier.js:259-267`, `app/js/storage.js:59-67`.

**Constats** (trois faces du même défaut — la validation est trop faible et intervient trop tard) :

1. **`NULL` n'est pas « manquant »** : `lireCouche` ne considère un champ obligatoire manquant que s'il vaut `undefined`. Un `uid` `NULL` (cellule vide dans QGIS) passe, puis `put()` rejette avec **`DataError`** — *reproduit*. En mode « Fusionner », l'import s'arrête au milieu (objets précédents conservés, suivants perdus). Autres champs `NULL` : `etat`, `last_update`, `type_commerce`, `nombre` → affichés « null ».
2. **`lat`/`lon` non validés** : un point `NaN` (représentation OGC du point vide) passe ; `afficherMarqueurMobilier` lève `Invalid LatLng object: (NaN, NaN)` — *reproduit* — **après** que l'objet a été écrit en base. Conséquence durable : à chaque démarrage, `chargerMobilierExistant` (`forEach`) s'interrompt à cet objet : **tous les objets suivants ne s'affichent plus** et la bannière « Impossible de charger… » revient à chaque lancement. Seuls « Effacer » ou « Remplacer » réparent.
3. **« Remplacer » n'est pas atomique** : `viderStore` ×2 puis `viderMarqueurs()` puis écriture objet par objet. Un échec en cours d'écriture (cas 1 ou 2) laisse la base **vidée et partiellement remplie** ; le message (« l'état local peut être incomplet ») est honnête mais l'ancien contenu est irrécupérable. Même schéma, en plus bénin, pour `effacerDonnees` (deux `viderStore` successifs).
4. *Secondaire* : deux lignes de même `uid` dans le fichier → en « Fusionner »/« Remplacer », `afficherMarqueur*` crée deux marqueurs et `mobilierMarkers[uid]` n'en garde qu'un : le premier devient un **marqueur fantôme** non supprimable.

**Correctif suggéré** :
- Valider **tous** les objets avant la moindre écriture ; traiter `null`, chaîne vide, type inattendu comme « champ corrompu ». Schéma minimal : `uid` chaîne non vide ; `lat`/`lon` finis dans [-90, 90]/[-180, 180] ; `nombre` entier ≥ 1 ; `etat` ∈ {Bon, Moyen, Mauvais, HS} (mobilier) / {Occupé, Vacant} (commerce) ; `type_commerce` dans la liste ; `date_fermeture` vide ou `AAAA-MM` ; `last_update` date valide.
- Dédoublonner par `uid` à la lecture (compter les doublons).
- « Remplacer » en **une seule transaction IndexedDB** (`clear()` + `put()` dans la même transaction) : tout ou rien.
- `afficherMarqueur*` : `try/catch` par objet dans `chargerMobilierExistant`/`chargerCommercesExistants` (un objet invalide ne doit pas masquer les autres) ; supprimer l'éventuel marqueur existant du même `uid` avant d'ajouter.

**Tests suggérés** : `lireCouche` sur lignes `uid NULL`, `lat NaN`, `nombre 'abc'`, `etat 'X'` → toutes écartées et comptées ; import « Remplacer » avec un objet invalide → base locale **inchangée** ; démarrage avec un objet invalide en base → les autres objets s'affichent.

---

### F5 — Champs résiduels dans le formulaire « Nouveau » après « Modifier l'emplacement »  [Moyen]

**Fichiers** : `app/js/mobilier.js:65-93` et `:95-105`, `app/js/commerce.js:62-88` et `:90-100`, `app/js/map.js:76-80`.

**Constat.** Le correctif du 06/09 annule la sélection en attente avec `annulerSelectionCarteSiActive()` **sans appeler `onAnnuler`** (volontaire : ne pas rouvrir le panneau). Mais le panneau d'édition, masqué pendant la sélection, garde les valeurs saisies ; `ouvrirFormulaireMobilierNouveau`/`…CommerceNouveau` **ne réinitialisent pas le formulaire** (seul `fermerFormulaire*` fait `reset()`). Le formulaire « Nouveau » s'ouvre donc pré-rempli avec les données de l'objet en cours d'édition.

**Reproduction** : objet A (Corbeille, Mauvais, 7, « commentaire de A ») → Modifier → « Modifier l'emplacement » → sans cliquer, « + Mobilier » : le formulaire intitulé **« Nouveau mobilier urbain »** affiche `Corbeille / Mauvais / 7 / commentaire de A`. Un « Enregistrer » crée un **nouvel objet avec les attributs de A**.

**Correctif suggéré** : appeler `document.getElementById('form-mobilier-urbain').reset()` en tête de `ouvrirFormulaireMobilierNouveau` (puis ré-appliquer `dernierTypeMobilier` sur PC) ; idem commerce. Vérifier aussi que ouvrir un panneau (mobilier/commerce) en laissant l'autre ouvert (barre d'outils PC, onglets mobile) n'est pas voulu — les deux panneaux restent ouverts simultanément.

**Test suggéré** : édition de A, « Modifier l'emplacement », puis `ouvrirFormulaireMobilier()` → champs aux valeurs par défaut, titre « Nouveau… », `uidEnEditionMobilier === null`.

---

### F6 — Double soumission : deux objets, aucune alerte de doublon  [Moyen]

**Fichiers** : `app/js/mobilier.js:158-236`, `app/js/commerce.js:152-233`, `app/js/mobilier.js:272-275`.

**Constat.** Aucune garde contre une seconde soumission pendant que la première est en cours (`await listerMobilierUrbain()`, `await genererUid()`, `await enregistrer…`). Le formulaire n'est fermé (donc inactif) qu'à la fin. Double-clic/double-tap sur « Enregistrer », ou **répétition de la touche Entrée** (le bouton a le focus à l'ouverture sur PC, justement pour « Entrée seule suffit » — §6.6bis) : la seconde exécution lit la base **avant** que la première ait écrit, ne détecte donc pas le doublon de 5 m, et crée un second objet.

**Reproduction** : deux appels concurrents à `enregistrerMobilierDepuisFormulaire()` → 2 objets (`REV-001`, `REV-002`) au même point, sans `confirm()`.

**Correctif suggéré** : drapeau `enregistrementEnCours` (comme `exportEnCours` pour l'export) et/ou `bouton.disabled = true` pendant l'opération, levé dans un `finally`. Même garde côté commerce. **Test** : deux soumissions simultanées → un seul objet créé.

---

### F7 — Cache des tuiles OSM : réponses opaques et cache sans plafond  [Moyen — à confirmer]

**Fichiers** : `app/service-worker.js:118-130`, `app/js/map.js:7-10`.

**Constat.** Leaflet charge les tuiles par `<img>` sans `crossOrigin` : les requêtes sont **no-cors** et leurs réponses **opaques** (statut illisible, `ok` toujours faux). Le service worker les met en cache sans condition (`cache.put(request, copie)`) et **sans limite** de nombre. D'après le comportement documenté de Chrome, une réponse opaque est comptabilisée dans le quota de l'origine avec une **taille majorée** (de l'ordre de plusieurs Mo par réponse, quelle que soit sa taille réelle). Quelques centaines de tuiles pourraient donc épuiser le quota de l'origine — qui est partagé avec **IndexedDB**, où se trouvent les relevés : le risque est un `QuotaExceededError` à l'enregistrement d'un objet (échec signalé par l'alerte, mais saisie perdue).

*Non reproduit ici : nécessite un appareil réel et `navigator.storage.estimate()` après une session de terrain.* À vérifier avant de corriger.

**Correctif suggéré (si confirmé)** : `L.tileLayer(..., { crossOrigin: true })` (les tuiles OSM envoient des en-têtes CORS) pour obtenir des réponses transparentes ; ne mettre en cache que `reponse.ok` ; plafonner le cache (ex. 2 000 tuiles, purge des plus anciennes) ; afficher `navigator.storage.estimate()` dans un écran d'information.

---

### F8 — Pas de stockage persistant pour des données uniquement locales  [Moyen]

**Fichiers** : `app/js/storage.js`, `app/js/device.js` (aucun appel à `navigator.storage.persist()` dans le code — recherche par motif).

**Constat.** Les relevés n'existent qu'en IndexedDB/`localStorage` sur l'appareil (§2 : « pas de backend »). Sans `persist()`, le navigateur peut les purger sous pression de stockage ; Safari iOS les supprime aussi après une période d'inactivité pour un site non installé. La perte toucherait à la fois les données **et** `code_appareil`/`compteur_local` (risque de collision d'`uid`, cf. §3bis). Aucun rappel d'export n'est affiché hors de la confirmation d'« Effacer ».

**Correctif suggéré** : appeler `navigator.storage.persist()` au démarrage (et après le premier enregistrement) ; informer l'utilisateur si la persistance est refusée ; afficher « dernier export : date / N objets modifiés depuis » pour inciter à l'export régulier.

---

### F9 — Un run de tests interrompu s'affiche comme un succès  [Mineur] — section 14

**Fichier** : `app/tests/test.html:2374-2401` (`main`).

**Constat.** `main()` n'a pas de `catch` : si `chargerFichiersApp()` échoue, le bloc `finally` affiche `0/0 tests OK` ; si une exception survient **entre** deux `verifierAsync` (préparation hors test), la suite s'arrête et le résumé reste « k/k tests OK » — **sans ligne FAIL** ni mention d'interruption. Un lecteur (ou un script) qui compare `ok === total` conclut à tort à un succès.

**Correctif suggéré** : `catch (e) { resultats.push('FAIL - exécution interrompue : ' + e.message); }` + libellé « EXÉCUTION INTERROMPUE » dans le résumé ; comparer `total` au nombre attendu (constante tenue à jour, ou comptage des appels `verifier*` déclarés). Vérifier que ce contrôle **sait échouer** (retirer volontairement un fichier de la liste `fichiers`).

---

### F10 — Le harnais de test duplique `index.html` à la main  [Mineur] — sections 2, 14

**Fichier** : `app/tests/test.html:23-139`.

**Constat.** Le DOM du harnais est une copie écrite à la main (et sans les classes de la page réelle, p. ex. `#panneau-filtres` n'a pas `class="panneau-filtres"`). Les tests de câblage (ex. bouton « Effacer ») valident **le harnais**, pas `index.html` : retirer `#bouton-effacer` de la vraie page ne ferait échouer aucun test. Les mécanismes de cohérence (scripts, identifiants) ne sont contrôlés que par ce rapport.

Contrôles mécaniques réalisés ici (tous **conformes** à la date du rapport) : tous les `getElementById('…')` du JS existent dans `index.html` ; les `<script src>` de `index.html`, la liste `FICHIERS_APP` du service worker et la liste du harnais sont **identiques et dans le même ordre** ; chaque fichier de `FICHIERS_APP` existe.

**Correctif suggéré** : un test qui `fetch('../index.html')` + `DOMParser` et vérifie (1) que chaque identifiant utilisé par `app/js/*.js` existe ; (2) l'égalité des trois listes de scripts. Idéalement, construire le harnais à partir du `<body>` d'`index.html` plutôt que d'une copie. Au passage : le test d'« Effacer » vérifie `mobilierMarkers[...]` mais pas `map.hasLayer(marqueur)`.

---

### F11 — `storage.js` : transactions sans `onabort`  [Mineur]

**Fichier** : `app/js/storage.js:29-67` (`enregistrerDansStore`, `supprimerDeStore`, `viderStore`).

**Constat.** Les promesses ne se résolvent que sur `oncomplete`/`onerror`. Une transaction **avortée** sans événement `error` (échec de commit, quota) ne déclenche aucun des deux : la promesse reste **en attente indéfiniment** — le formulaire reste ouvert sans message, sans que le filet `unhandledrejection` ne se déclenche (aucun rejet). Par ailleurs `transaction.error` peut valoir `null` dans `onerror`, ce qui rejette avec `null` (les appelants testent `erreur && erreur.message`, donc sans conséquence ici).

**Correctif suggéré** : `transaction.onabort = () => reject(transaction.error || new Error('Transaction IndexedDB avortée'))` dans les trois fonctions ; **test** : transaction forcée à `abort()` → la promesse rejette.

---

### F12 — `compteur_local` non validé  [Mineur]

**Fichier** : `app/js/device.js:42-46`.

**Constat.** `parseInt(localStorage.getItem(...) || '0', 10) + 1` : si la valeur stockée est corrompue (`'abc'`), le résultat est `NaN`, enregistré tel quel (`'NaN'`) ; **tous** les `uid` suivants valent `XX-NaN` et s'écrasent mutuellement dans IndexedDB — silencieusement. Peu probable mais à effet catastrophique et invisible. De même, les accès `localStorage` (qui lèvent dans certains navigateurs en mode restreint) ne sont pas protégés.

**Correctif suggéré** : `Number.isInteger(compteur)` sinon lever une erreur explicite (traitée comme « Code appareil manquant » : alerte + ré-identification) ; encadrer les accès `localStorage` par `try/catch` avec bannière.

---

### F13 — Dérives documentation ↔ code  [Mineur] — section 13

Écarts constatés, par fichier :

- **`Tests-Manuels.md`**
  - *Erreur 9, étape 3* (et lien avec Parcours L) : attend un repli sur sélection manuelle après coupure du GPS — faux dans le code actuel (cf. F2).
  - *Parcours N, étape 3* : ne couvre que les touches **1 à 5** ; les raccourcis **6–8** (recyclage, §6.6bis) ne sont pas décrits.
- **`Specifications.md`**
  - §6.6 (l. 225-226) : la barre d'outils PC est décrite « (+ Mobilier, + Commerce, Filtres, Exporter, Importer) » — manquent **Recentrer** et **Effacer** ; l'écran Fichier mobile « regroupe Exporter/Importer » — manque **Effacer les données**.
  - §11, points 9-10 (l. 286-287) : « 6 couches : 5 pour le mobilier… » — c'est **9 couches (8 + 1)** depuis le 24/08.
- **`app/tests/test.html:280-283`** : commentaire « exerce le vrai attribut onclick généré par construirePopup… » — périmé depuis le 06/09 (l'action passe par `data-action` et un écouteur délégué).
- **`app/index.html`** : classe `bouton-filtres-mobile` sur `#bouton-filtres-mobile` sans aucune règle CSS (la mise en forme passe par l'identifiant) — résidu.

---

### F14 — Manifest : icônes « maskable » à coins arrondis  [Mineur] — section 16

**Fichier** : `app/manifest.json:12-25`, `app/icons/app-icon-192.png`/`512.png`.

**Constat.** Les deux icônes déclarent `"purpose": "any maskable"` alors qu'elles sont un carré arrondi **aux coins transparents** (vérifié sur `app-icon-512.png`). Un lanceur Android applique son propre masque et remplit les coins transparents (fond blanc ou noir) : rendu incertain, double arrondi. Le pictogramme lui-même est bien dans la zone sûre.

**Correctif suggéré** : fournir une version **pleine zone** (fond bleu carré) déclarée `maskable`, et conserver l'actuelle en `any` ; ou retirer `maskable`. *Rendu non vérifié sur un vrai téléphone.*

---

### F15 — Ajustement du panneau au viewport visuel (mobile)  [Mineur — non vérifié]

**Fichier** : `app/js/interface.js:139-154`.

**Constat (lecture).** (a) `panneau.style.height = (vv.height - 56) + 'px'` ignore la zone sûre iPhone ajoutée à la barre d'onglets (56 px **+** `env(safe-area-inset-bottom)`) : le bas du panneau peut passer sous la barre quand le clavier est fermé mais le viewport réduit. (b) Les styles inline `top`/`bottom`/`height` posés en mobile ne sont **jamais retirés** si la fenêtre repasse en largeur PC : ils priment alors sur les variables `--popover-*` de la bulle PC. Cas rare (bascule de largeur avec viewport réduit), non reproduit. Voir aussi le point du guide : une mesure prise à l'ouverture doit être recalculée quand la fenêtre change — `positionnerPanneauFormulaire` calcule la position **une fois** ; la bulle PC n'est pas repositionnée si la fenêtre est redimensionnée pendant qu'elle est ouverte.

---

### F16 — Fusion : dépendance aux horloges des appareils  [Info] — section 8

**Fichier** : `app/js/gpkg.js:382`, `:396`.

La règle « le plus récent gagne » compare des `last_update` produits par **l'horloge de chaque téléphone** : un appareil en retard de quelques heures verrait ses modifications récentes perdre silencieusement face à une version plus ancienne mais datée « plus tard ». Une date invalide (`NaN`) est comptée dans « ignorés (version locale déjà à jour…) » alors qu'elle signale un fichier corrompu. Règle d'égalité (`>` strict : le local gagne) cohérente avec la spécification. À documenter dans `Specifications.md` §6.5 ; à traiter par F4 pour les dates invalides.

---

### F17 — Défense en profondeur et choix à documenter  [Info]

- **Pas de CSP** (cf. F1) : la plateforme (GitHub Pages) ne permet pas d'en-têtes, mais une balise `<meta>` suffit.
- **Zoom de page désactivé** (`user-scalable=no`, `maximum-scale=1.0`, décision du 24/08 pour un bug iOS) : choix assumé, mais contraire à WCAG 1.4.4 (redimensionnement du texte) — à consigner comme dérogation connue.
- **Tuiles OSM** : le domaine `{s}.tile.openstreetmap.org` (sous-domaines a/b/c) est celui que le service worker reconnaît (`estTuileOsm`, test dédié) ; OSM recommande désormais `tile.openstreetmap.org` sans sous-domaine — si on change l'un, **changer l'autre** (le test `estTuileOsm` rejette explicitement l'URL sans sous-domaine). Le cache de tuiles à grande échelle reste soumis à la politique d'usage d'OSM.

---

## 4. Points examinés sans anomalie

- **Sections 1, 10, 12 (recherches par motif)** : aucun `TODO/FIXME/HACK`, `console.log`, `debugger` ; aucune clé, secret ni jeton ; **seuls** appels réseau sortants : tuiles OpenStreetMap (documenté §2) et `fetch` internes du service worker. `.claude/` et `Présentation/` exclus du dépôt (`.gitignore`).
- **Section 2 (cohérence structurelle)** : voir F10 — scripts, identifiants et listes de fichiers alignés ; `FICHIERS_APP` = inventaire réel.
- **Section 3a/3b (contrats)** : la liste des 8 types de mobilier est répétée en **six endroits** (options HTML, cases du filtre HTML, `FICHIERS_ICONE_MOBILIER`, `CATEGORIES_FILTRE`, `COUCHES_MOBILIER`, `TOUCHES_TYPE_MOBILIER`) — **alignés aujourd'hui** (mêmes 8 valeurs, même ordre ; le raccourci clavier dépend de l'ordre des `<option>`). Aucun test n'en garantit l'alignement : risque latent lors du prochain ajout de type (recommandation : un test comparant les six listes).
- **Section 5c** : `insererLigne`/`creerCouche` construisent le SQL à partir de **constantes internes** uniquement (noms de tables/colonnes) ; valeurs passées en paramètres liés.
- **Section 6/7 (état partagé)** : `annulerSelectionCarteEnCours`, `positionManuelle*`, `nouvellePosition*`, `uidEnEdition*`, `gpkgEnAttenteImport`, `exportEnCours` tracés — cohérents (réserve : F5). Les actions destructrices (Supprimer, Effacer, Remplacer) ont chacune un test ; « Effacer » (12/09) est bien conforme à sa spécification (pas de `localStorage` touché).
- **Corrections du 06/09 et du 12/09** : `annulerSelectionCarteSiActive()` et `data-uid`/`echapperAttribut` correctement appliqués aux 3 points d'entrée/sortie ; les tests du 06/09 **savent échouer** (le premier échoue sur l'ancienne version : la bannière resterait affichée).
- **Section 16 — largeurs** : barre d'outils PC (8 boutons) vérifiée à 768 px (bord à 643 px, sans chevauchement avec le zoom) ; aucun débordement horizontal constaté aux largeurs 375/768/1024.

---

## 5. Limites de la relecture (mode dégradé, section 9 et 11)

- **Section 9 (code mort)** et **section 11 (dépendances)** : sans linter ni gestionnaire de paquets, il s'agit d'un **sondage manuel non exhaustif**, pas d'une vérification complète. Aucun code mort évident (une classe CSS inutilisée, F13). Versions vendorisées confirmées : Leaflet **1.9.4**, geopackage-js **4.2.8** (en-tête de fichier) ; la bibliothèque geopackage contient 5 occurrences de `fetch(` (fonctions optionnelles non utilisées par l'application, à vérifier lors d'une mise à jour) et des URL de documentation ; aucune destination externe observée au runtime. Une vérification périodique des avis de sécurité reste à faire à la main (cf. `Specifications.md` §3).
- **Non vérifié sur appareil réel** : F7 (quota), F14 (rendu Android), F15 (iOS, zone sûre).
- Les tests automatisés n'ont pas été rejoués pour cette relecture.

---

## 6. Ordre de traitement suggéré

1. **F1** et **F2** (élevés) ; F4 en même temps que F1 (même code de validation à l'import).
2. **F3, F5, F6** (corrections courtes, tests simples) ; **F8**.
3. **F7** après vérification sur appareil ; F9–F12 (tests et robustesse) ; F13 (documentation) ; F14–F17.

Pour chaque correction, joindre un test qui **échoue sur le code actuel** (V3 §14), et, pour F3/F14/F15, une capture d'écran aux largeurs prévues (375, 768, 1024 px), y compris après redimensionnement de la fenêtre sans rechargement.
