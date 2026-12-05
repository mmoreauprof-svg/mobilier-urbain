# Spécifications — Application de recensement mobilier urbain & commerces

> Ce document remplace et détaille `CdC AppliMobilier.md` (conservé comme archive). Il est mis à jour au fil de nos échanges. Chaque décision validée est marquée ✅, chaque point encore ouvert est marqué ❓.

## 1. Objectif

Application mobile personnelle permettant de recenser sur le terrain, à Viroflay, le mobilier urbain (bancs, corbeilles, arrêts de bus…) et les commerces, en pointant leur position sur une carte, puis de conserver ces données et de les exporter vers un SIG (QGIS).

Le recensement des commerces vise en particulier à **identifier les locaux commerciaux vacants**, en vue d'y installer de nouveaux commerces — d'où l'attention portée à l'état (occupé/vacant) et à la date de fermeture.

## 2. Contexte d'usage ✅ (revu)

- Usage **à deux**, chacun sur son téléphone (un **Android** et un **iPhone**), en parallèle sur le terrain — pas de compte, pas de backend, pas de synchronisation automatique entre les deux téléphones.
- La fusion des relevés des deux téléphones se fait **manuellement dans QGIS**, à partir des fichiers `.gpkg` exportés par chacun.
- **Variante de mode opératoire, constatée sur le terrain** ✅ (06/09) — s'ajoute aux modes ci-dessus, ne les remplace pas : le relevé peut aussi se faire **quartier par quartier** (par une ou deux personnes), avec un effacement des données locales entre deux quartiers (cf. §6.5ter) pour repartir d'une carte vide et y voir clair, chaque quartier étant exporté juste avant. La consolidation se fait ensuite **de façon incrémentale sur PC**, en import-fusionnant successivement chaque export de quartier (§6.5, mode "Fusionner") dans une base grandissante — ce mécanisme existait déjà pour fusionner deux téléphones et fonctionne tel quel pour fusionner des quartiers successifs d'un même téléphone, à la seule condition que `compteur_local` ne soit jamais remis à zéro entre deux quartiers (cf. §3bis).
- Pas de publication sur un store (Play Store / App Store).
- Utilisation **hors-ligne pendant la saisie sur le terrain** ✅ (revu le 2026-08-23, cf. §4) : une connexion est nécessaire pour installer l'app et pour récupérer les mises à jour, mais pas pour l'utiliser une fois installée.
- ⚠️ **Limite de vie privée connue et acceptée** (rapport d'audit du 23/08, point 2) : chaque tuile de carte affichée est demandée directement au serveur de tuiles OpenStreetMap, avec les coordonnées de la zone visible dans l'URL — comportement standard de l'usage direct d'OSM, pas un défaut d'implémentation. Cela signifie que le serveur de tuiles (et tout observateur du trafic réseau) peut déduire la position approximative de l'utilisateur à chaque affichage de carte, y compris hors d'une saisie. Décision assumée : aucune donnée de relevé n'est concernée (elle reste locale, cf. ci-dessus), seul l'usage normal de la carte l'est.

## 3. Architecture technique ✅

**PWA (Progressive Web App)** — installable sur l'écran d'accueil Android et iPhone depuis un seul code HTML/CSS/JS.

| Besoin | Choix technique | Raison |
|---|---|---|
| Fond de carte | Leaflet.js + tuiles OpenStreetMap | Gratuit, sans clé API, bien documenté |
| Position temps réel | API `navigator.geolocation.watchPosition` | Standard navigateur, suffisant en usage premier-plan |
| Stockage persistant | IndexedDB | Les relevés restent sur le téléphone d'une session à l'autre |
| Import / Export SIG | Format **GPKG**, via la librairie [`geopackage-js`](https://github.com/ngageoint/geopackage-js) (NGA) | Fonctionne en navigateur (WebAssembly / sql.js), lit et écrit de vrais fichiers `.gpkg` compatibles QGIS. Confirmé faisable ✅ |
| Installation | Ajout à l'écran d'accueil (manifest + service worker) | Se comporte comme une app native, sans store |

**Outillage de développement** ✅ : pas de bundler ni de framework — HTML/CSS/JS natifs (modules JS du navigateur), dans la continuité de votre pratique HTML historique. Les librairies (Leaflet, geopackage-js) sont téléchargées une fois et rangées dans le projet, sans dépendance à un CDN à l'usage. Serveur local de test : `python -m http.server` (Python déjà installé) — pas besoin de Node.js.

⚠️ **Conséquence assumée** (rapport d'audit du 23/08, point 4) : sans gestionnaire de paquets ni bundler, aucun outil type `npm audit` n'est disponible pour vérifier automatiquement les vulnérabilités des librairies vendorisées (Leaflet 1.9.4, geopackage-js/sql.js 4.2.8). Une vérification manuelle périodique (avis de sécurité publiés pour ces versions précises) est recommandée, à faire à l'occasion plutôt que selon un calendrier fixe.

### 3bis. Identifiants uniques entre les deux téléphones ✅

Deux téléphones saisissant en parallèle vont chacun générer des identifiants — il faut garantir qu'ils ne se chevauchent jamais lors de la fusion dans QGIS.

- **GeoPackage impose un `fid` de type INTEGER** pour chaque table (contrainte du format). Ce `fid` reste un simple numéro de ligne **local au fichier exporté**, sans signification entre appareils.
- On ajoute donc un champ métier séparé, **`uid` (TEXT)**, seul identifiant réellement unique et stable, construit ainsi : `{code_appareil}-{compteur_local}` (ex. `AND-014`, `IOS-007`).
- **`code_appareil`** : un court libellé (2-4 lettres) saisi une seule fois, au premier lancement de l'app sur chaque téléphone (ex. initiales de la personne). Stocké localement, jamais redemandé ensuite. Lettres uniquement (`^[A-Za-z]{2,4}$`, `codeAppareilValide()` dans `device.js`) : c'est un choix d'ergonomie (initiales mémorisables), pas une contrainte technique — le `uid` n'est jamais reparsé ailleurs dans le code, il circule partout comme une chaîne opaque.
- **`compteur_local`** : entier auto-incrémenté séparément sur chaque téléphone — pas de coordination nécessaire entre les deux appareils. Ne se remet **jamais** à zéro tout seul (ni par un import, cf. §6.5, ni par "Effacer les données", cf. §6.5ter — ces deux actions ne touchent que les données, jamais `localStorage`).
- ⚠️ **Ne jamais réutiliser un `code_appareil`** (06/09) : un même code ne doit jamais servir sur deux appareils physiques différents, y compris un téléphone de remplacement ou après une réinstallation. Si `compteur_local` repart de zéro (nouveau téléphone, cache/site data effacé) alors qu'un `code_appareil` a déjà servi par le passé, les nouveaux `uid` générés (`XXX-001`, `XXX-002`...) entreront en collision avec ceux déjà produits sous ce même code lors d'une fusion ultérieure — silencieusement, comme n'importe quelle collision de `uid` (§6.5). En cas de doute, choisir un nouveau code plutôt que d'en réutiliser un ancien.
- Le `uid` est utilisé pour tout le dédoublonnage (import fusionné, avertissement de proximité). Le `fid` GPKG n'est là que pour satisfaire le format du fichier.
- **Protection contre les collisions entre onglets d'un même appareil** ✅ (24/08, rapport d'audit point 1) : `genererUid()` (`app/js/device.js`) sérialise la lecture-incrémentation-écriture du compteur via `navigator.locks` (Web Locks API) quand le navigateur le supporte, pour empêcher que deux onglets ouverts en parallèle sur le même appareil ne lisent la même valeur avant que l'un des deux ne l'ait réécrite (collision silencieuse, révélée seulement à la fusion GPKG). Repli sans verrou sur un navigateur qui ne le supporterait pas — comportement identique à avant cette correction.
- **Compteur invalide** ✅ (relecture V3, 05/12, F11) : `genererUid()` relit le compteur via `Number()` et **refuse de générer un `uid`** (`Error('Compteur local invalide')`) si la valeur stockée n'est pas un entier ≥ 0 (valeur absente = 0, cas normal du tout premier objet). Avant, un compteur corrompu (`"abc"`, `"-3"`, `"1.5"`) produisait silencieusement un `uid` `XXX-NaN` ou une collision. L'enregistrement est alors interrompu avec un message explicite (le formulaire reste ouvert, rien n'est écrit) ; la réparation se fait à la main (`compteur_local` dans le stockage du site). Pareil si `localStorage` est inaccessible (mode privé strict, quota) : `getCodeAppareil`/`setCodeAppareil` ne lèvent plus d'exception non gérée et affichent la bannière d'erreur.

### 3ter. Installabilité PWA ✅ (étape 11)

- **Manifest** (`app/manifest.json`) : nom, icônes, `display: "standalone"` (l'app s'ouvre sans barre d'adresse ni chrome navigateur, comme une app native), couleur de thème reprenant le bleu de l'app (`#1a73e8`).
- **Icônes d'application** (générées, pas dessinées à la main comme les icônes de marqueurs) : punaise de localisation blanche sur fond bleu arrondi, cohérente avec le style des icônes de marqueurs. Générées en 4 tailles avec `Pillow` (`app/icons/app-icon-{32,180,192,512}.png`) : 192/512 pour le manifest (Android/Chrome), 180 pour `apple-touch-icon` (iOS, sans transparence — recommandation Apple), 32 pour l'onglet du navigateur.
- **Service worker** (`app/service-worker.js`) — revu le 2026-08-23, met désormais réellement l'app en cache (cf. §4) : deux caches distincts, un pour les fichiers de l'app (préchargés à l'installation, servis "cache d'abord") et un pour les tuiles de carte (mises en cache au fur et à mesure, "réseau d'abord, secours sur le cache"). Une constante `VERSION` en tête de fichier doit être incrémentée à chaque mise à jour publiée, pour que les appareils déjà installés basculent sur les nouveaux fichiers au lieu de resservir une ancienne version en cache (même mécanisme que le problème de cache HTTP déjà rencontré plusieurs fois côté développement, cf. `Tests-Manuels.md`).
- **Icônes « maskable »** ✅ (relecture V3, 05/12, F14) : le manifest déclare 4 icônes — `any` 192/512 (punaise sur fond bleu arrondi, inchangées) et `maskable` 192/512 (`app-icon-maskable-{192,512}.png`, fond bleu plein carré jusqu'aux bords, punaise contenue dans la zone de sécurité centrale). Sans icône maskable, Android placait l'icône `any` dans un disque blanc (bord blanc autour de l'icône). Générées avec Pillow à partir des icônes existantes. **Rendu non vérifié sur un vrai Android** (aucun appareil côté développement) — à contrôler après installation.
- Balises meta iOS (`apple-mobile-web-app-capable`, etc.) pour un rendu correct en plein écran une fois ajouté à l'écran d'accueil.

**Vérification** : hébergement GitHub Pages confirmé fonctionnel côté Claude (chargement de tous les fichiers en HTTPS, sans erreur). Sous cette vraie adresse HTTPS, l'enregistrement du service worker **réussit** (contrairement à un test antérieur sous serveur local, qui échouait systématiquement — la cause était donc bien l'absence de HTTPS, pas un problème de code) : worker activé, cache applicatif peuplé avec les 35 fichiers attendus. Le comportement hors-ligne complet (recharger la page sans réseau) n'a pas pu être simulé dans l'outil de Claude (pas de bascule hors-ligne disponible) — logique du service worker vérifiée par lecture de code et par l'état du cache, confirmation finale en conditions réelles à faire par l'utilisateur (ex. mode avion sur téléphone).

### 3quater. Hébergement et mise à jour ✅ (2026-08-23)

**Problème identifié** : l'architecture initiale servait l'app depuis un serveur local tournant sur le PC (`python -m http.server`), accessible aux téléphones uniquement via le Wi-Fi domestique. Incompatible avec l'usage réel (parcourir les rues de Viroflay, loin du PC). De plus, l'enregistrement d'un service worker (nécessaire pour l'installation et le cache hors-ligne) exige une connexion **HTTPS**, qu'un serveur local ne fournit pas.

**Décision** : hébergement du code sur **GitHub Pages**, gratuit, sans nouveau compte à créer (compte GitHub `mmoreauprof-svg` créé pour l'occasion). Dépôt public — sans conséquence puisque seul le *code* de l'app y est publié, jamais les données de relevé (qui restent uniquement dans le stockage local de chaque téléphone et les fichiers `.gpkg` exportés).

- **Adresse de l'app** : `https://mmoreauprof-svg.github.io/mobilier-urbain/app/`
- **Dépôt Git local inchangé** : GitHub n'est qu'une deuxième copie (un "remote") du dépôt local existant. Le développement continue de se faire localement (avec Claude), test via le serveur local `python -m http.server` comme avant.
- **Mise à jour** : une fois une nouvelle version testée et commitée localement, `git push` la publie sur GitHub Pages. Les appareils déjà installés reçoivent la mise à jour à leur prochaine connexion (le service worker vérifie automatiquement si une nouvelle version est disponible, cf. §3ter).
- Cette adresse remplace l'ancienne procédure d'installation par IP locale dans `Tests-Manuels.md`.

## 4. Fonctionnement hors-ligne ✅ (revu le 2026-08-23)

Le CdC initial demandait un fonctionnement hors-ligne complet. Une première décision (2026-08-09) l'avait écarté par simplicité — **revue depuis**, car incompatible avec l'usage réel de l'app (relever le mobilier urbain en marchant dans les rues, sans connexion garantie).

**Décision actuelle** : hors-ligne réel une fois l'app installée, via le service worker (§3ter) :
- **Fichiers de l'app** (HTML/CSS/JS, librairies, icônes) : préchargés en cache dès l'installation — l'app se lance et fonctionne entièrement hors-ligne (saisie, modification, suppression, export/import GPKG), une connexion n'étant nécessaire que pour l'installation initiale et les mises à jour.
- **Tuiles de la carte OpenStreetMap** : mises en cache progressivement, à chaque zone consultée en ligne. Une zone jamais affichée en ligne au préalable reste vide hors-ligne (aucune tentative de précharger toute la ville par avance, jugé disproportionné). **Recommandation pratique** : avant une session de terrain, ouvrir l'app une fois chez soi (Wi-Fi) et parcourir/zoomer sur les rues à visiter, pour que leurs tuiles soient en cache.
- La position GPS (`watchPosition`) fonctionne nativement hors-ligne (ne dépend pas du réseau).
- **Plafond du cache de tuiles** ✅ (relecture V3, 05/12, F7) : le cache des tuiles partage le quota du navigateur avec IndexedDB (où se trouvent les relevés) ; sans limite, il grossissait indéfiniment. Plafond **calculé**, pas arbitraire (`app/service-worker.js`) : nombre de tuiles OSM nécessaires pour couvrir un carré de ±2,5 km autour du centre de Viroflay (48,8032 ; 2,1673 — mêmes coordonnées que `map.js`) aux zooms 14 à 19, soit **13 573 tuiles** (valeur mesurée à l'exécution, vérifiée par un test). Au-delà, les tuiles les plus anciennement chargées sont supprimées en premier (une tuile revue en ligne redevient « récente ») ; purge déclenchée toutes les 100 écritures et à l'activation du service worker. Paramètres à ajuster dans le fichier si la zone de travail change : `CENTRE_COUVERTURE_TUILES`, `RAYON_COUVERTURE_M`, `ZOOM_MIN_PLAFOND`, `ZOOM_MAX_PLAFOND`.
  - ⚠️ **Limite connue** : les tuiles OSM sont chargées sans CORS, donc *opaques* ; Chrome peut compter plusieurs Mo de quota par réponse opaque (marge de sécurité). Le plafond est un plafond de *couverture*, pas une garantie d'espace : s'il se révélait trop haut en pratique, le baisser. La ligne « Espace utilisé : X Mo sur Y Mo » de l'écran Fichier (§6.5) permet de le mesurer sur les téléphones. Passer les tuiles en CORS (réponses mesurables) a été écarté : cela rendrait illisibles les tuiles déjà en cache hors-ligne.
- **Stockage persistant** ✅ (F8) : au démarrage, l'app demande `navigator.storage.persist()` (le navigateur peut refuser — Chrome décide selon l'usage/installation PWA, Safari applique ses propres règles) ; l'écran Fichier affiche le résultat (persistant ou non). Sans persistance, le navigateur peut effacer IndexedDB (relevés non exportés) en cas de manque d'espace — d'où l'importance d'exporter régulièrement.

## 5. Système de coordonnées ✅ (revu)

Le CdC initial recommandait Lambert-93 (EPSG:2154). **Décision : WGS84 (EPSG:4326)**, le référentiel natif du GPS des téléphones — pas de conversion nécessaire en saisie. Le référentiel (CRS) et le géoïde seront explicitement documentés dans les métadonnées du fichier GPKG exporté, pour une réimportation correcte dans QGIS.

## 6. Fonctionnalités

### 6.1 Carte
- Fond de carte OSM standard, centré par défaut sur Viroflay.
- Affichage de la position en temps réel (point bleu classique).
- Affichage des objets déjà enregistrés sous forme de marqueurs, avec icônes stylisées ✅ :
  - **Mobilier urbain** : une icône distincte par type, avec une couleur de fond propre par type pour une distinction rapide sur la carte (revu le 23/08, affiné le même jour) — **vert foncé** (`#1b5e20`) banc, **orange** (`#e65100`) corbeille, **marron** (`#5d4037`) distributeur de sacs, **bleu clair** (`#29b6f6`) arrêt de bus, **bleu** (`#1a73e8`, inchangé) abri bus, **violet** (`#7b1fa2`, nouvelle catégorie recyclage du 24/08 — d'abord turquoise `#00695c`, jugé trop proche du vert du banc et du commerce occupé, ajusté le même jour) pour les 3 types de recyclage — même symbole de recyclage classique (3 flèches) pour les 3, distingués par un petit pictogramme superposé (bouteille pour Recyclage verre, puce pour Recyclage électronique, astérisque générique pour Recyclage autre).
  - **Commerce** : une même icône, en **deux couleurs** selon l'état — **vert clair** (`#4caf50`, affiné le 23/08 — plus clair que le vert foncé du banc pour éviter toute confusion) pour Occupé, **rouge** (`#c62828`, revu le 23/08 — auparavant orange) pour Vacant.
- Fonction de zoom, dezoom, déplacement.
- **Badge de quantité** ✅ : quand `nombre` > 1 pour un mobilier urbain, un badge numérique se superpose à son icône (coin supérieur droit) indiquant le nombre d'éléments à cet endroit. Pas de badge quand `nombre` = 1 (cas par défaut, le plus courant). Fond **gris neutre** (`#333333`, revu le 23/08 — auparavant rouge) choisi pour rester lisible avec des chiffres blancs sans entrer en conflit visuel avec aucune des couleurs d'icônes ci-dessus.

### 6.1quater Filtre d'affichage par catégorie ✅

Un contrôle sur la carte (bouton "Filtres" en haut à gauche, sous le zoom) permet d'afficher/masquer indépendamment chaque catégorie d'objet, par une case à cocher :

- Les 8 types de mobilier urbain (Banc, Corbeille, Distributeur de sacs, Arrêt de bus, Abri bus, Recyclage verre, Recyclage électronique, Recyclage autre).
- Les commerces, en une seule catégorie (cohérent avec le regroupement retenu pour l'export GPKG, cf. §6.5bis — pas de filtre par `type_commerce` ou par état).

Toutes les catégories sont cochées (visibles) par défaut à l'ouverture. Le filtre agit uniquement sur l'affichage des marqueurs sur la carte ; il ne modifie jamais les données enregistrées.

### 6.1quinquies Recentrage manuel sur la position GPS ✅ (30/08)

Un bouton dédié ("Recentrer", à côté de "Filtres" sur PC, empilé juste en dessous du bouton flottant "Filtres" sur mobile) recentre la carte sur la dernière position GPS connue, à tout moment sur demande de l'utilisateur — distinct du recentrage automatique du §6.1 qui ne joue qu'au tout premier relevé GPS de la session, pour ne pas gêner une carte déjà déplacée/zoomée volontairement. Le niveau de zoom courant est conservé (seul le centre change). Si aucune position GPS n'a encore été reçue, un clic affiche la bannière d'erreur habituelle ("Position GPS indisponible — impossible de recentrer la carte.") au lieu de recentrer sur une position inexistante. Si la dernière position est **peu fiable** (cf. §6.4bis : ancienne, imprécise ou suivie d'une erreur GPS), la carte est quand même recentrée (aucune donnée n'est modifiée) mais une bannière prévient : « Position GPS peu fiable (…) — la carte a été recentrée sur la dernière position connue. » (relecture V3, F2).

⚠️ **Chevauchement corrigé** (relecture du 06/09, mineur) : sur mobile, le panneau de filtres ouvert (§6.1quater) recouvrait entièrement ce bouton (`top: 50px` vs `top: 54px`, tous deux ancrés à droite). Panneau de filtres redescendu à `top: 94px` pour dégager les deux boutons flottants.

### 6.1bis Détection de doublon ✅
Lors d'une nouvelle saisie, si un objet du **même type** existe déjà à **moins de 5 mètres**, un avertissement s'affiche avant l'enregistrement ("Un [type] existe déjà à proximité — enregistrer quand même ?"). Le seuil (5 m) est un paramètre modifiable dans le code, pas une saisie utilisateur.

⚠️ **Portée** : cette détection ne compare qu'aux données **déjà présentes sur le même téléphone** (via IndexedDB). Elle ne peut pas détecter qu'une personne sur l'autre téléphone a saisi le même objet en parallèle — ce cas de doublon inter-appareils sera visible et à traiter **visuellement dans QGIS** lors de la fusion des deux exports.

### 6.2 Saisie d'un mobilier urbain
Bouton dédié → enregistre la position actuelle → formulaire :

| Champ | Type | Détail |
|---|---|---|
| uid | TEXT | Identifiant unique inter-appareils, automatique (voir §3bis) |
| type_objet | Liste déroulante | Banc, Corbeille, Distributeur de sacs, Arrêt de bus, Abri bus, Recyclage verre, Recyclage électronique, Recyclage autre (3 derniers ajoutés le 24/08) |
| etat | Liste déroulante | Bon, Moyen, Mauvais, HS |
| nombre | Entier ≥ 1 | Défaut : 1 |
| commentaire | Texte libre | Optionnel |
| last_update | Date/heure | Automatique, non modifiable |
| coordonnées | Point GPS | Automatique au moment de la saisie |

### 6.3 Saisie d'un commerce
Bouton dédié → enregistre la position actuelle → formulaire :

| Champ | Type | Détail |
|---|---|---|
| uid | TEXT | Identifiant unique inter-appareils, automatique (voir §3bis) |
| nom_commerce | Texte libre | Optionnel si local vacant sans enseigne connue |
| type_commerce | Liste déroulante | Supérette, Coiffeur, Banque, Vêtements, Boulangerie, Restaurant, Onglerie, Opticien, Autre commerce, Autre service |
| etat | Liste déroulante | Occupé (commerce en activité), Vacant (local vacant, potentiellement disponible) — **défaut : Vacant** ✅, car l'objectif premier est de repérer les locaux vacants |
| date_fermeture | Mois/Année | Optionnel, si connu — mois et année de fermeture du commerce |
| commentaire | Texte libre | Optionnel |
| last_update | Date/heure | Automatique |
| coordonnées | Point GPS | Automatique |

### 6.4 Modification / suppression
- Sélection d'un objet existant (tap sur son marqueur) → popup avec deux boutons distincts **Modifier** et **Supprimer** (séparés depuis le 23/08 — auparavant un seul bouton "Modifier / Supprimer" ouvrant systématiquement le formulaire, la suppression n'étant possible que depuis son bouton interne).
- **Modifier** ouvre le formulaire pré-rempli, avec les mêmes boutons Enregistrer/Annuler qu'à la création (le bouton Supprimer, désormais redondant avec celui du popup, a été retiré du formulaire).
- **Supprimer** déclenche directement une confirmation (`confirm()` natif du navigateur — bouton OK déjà activé par défaut avec la touche Entrée) sans ouvrir le formulaire.
- `last_update` remis à jour à chaque modification.
- **Robustesse des formulaires** ✅ (relecture V3, 05/12, F5/F6/F12) :
  - **Un seul formulaire à la fois** : ouvrir le formulaire mobilier ferme le formulaire commerce (et inversement), y compris à l'édition — sinon deux formulaires ouverts pouvaient s'enregistrer l'un sur l'autre.
  - **Remise à zéro à l'ouverture d'une création** : `form.reset()` avant le pré-remplissage (dernier type, etc.), pour ne pas hériter des valeurs d'une saisie annulée.
  - **Garde anti-double-validation** : un second Enregistrer (double clic, Entrée répétée) pendant qu'un enregistrement est en cours est ignoré (`enregistrementMobilierEnCours` / `enregistrementCommerceEnCours`) — évite deux objets créés pour une seule saisie.
  - **Marqueur** : en cas de ré-affichage d'un même `uid`, le nouveau marqueur est créé *avant* de retirer l'ancien (plus de marqueur fantôme ni de carte vide si la création échoue).
  - **Quantité** : `nombre` doit être un entier ≥ 1 ; toute autre valeur est affichée comme 1 (badge, popup, champ d'édition — `normaliserNombre()`, `util.js`).
  - **Données locales invalides au démarrage** : un objet illisible n'empêche plus l'affichage des autres ; une bannière indique combien n'ont pas pu être affichés.

⚠️ **Faille corrigée** (relecture du 06/09, sécurité) : le `uid` de l'objet était inséré tel quel dans un attribut `onclick="...('${uid}')"` des boutons du popup, sans échappement (contrairement à `commentaire`/`nom_commerce`, déjà protégés). En usage normal le `uid` est généré en interne et sans risque, mais l'import GPKG (§6.5) ne validait pas son format : un fichier `.gpkg` réédité à la main avec un `uid` contenant des caractères spéciaux aurait pu casser l'attribut et exécuter du code arbitraire à l'ouverture du popup. Corrigé en abandonnant les `onclick` interpolés au profit d'attributs `data-uid`/`data-action` (jamais interprétés comme du code) lus par un écouteur de clic délégué, avec un nouvel échappement dédié au contexte attribut (`echapperAttribut`, `app/js/util.js`, distinct de `echapperHtml` qui protège le texte entre balises mais pas les guillemets d'un attribut).

### 6.4bis Sélection manuelle d'un point sur la carte ✅

Sans GPS fiable (PC de développement, ou signal faible en intérieur), la création d'un objet ne peut pas toujours se baser sur une position automatique. Comportement retenu, **sans détection de plateforme** :

- Clic sur « + Mobilier urbain » / « + Commerce » :
  - **Si une position GPS récente est disponible** : comportement inchangé, la position est capturée immédiatement (cf. §6.2, §6.3). **« Récente » est définie** (relecture V3, 05/12, F2 — auparavant la dernière position connue était utilisée sans limite d'âge, même après perte de signal) : relevé de **moins de 60 s** (`AGE_MAX_POSITION_MS`), précision **≤ 100 m** (`PRECISION_MAX_POSITION_M`) et **aucune erreur GPS depuis** ce relevé (`app/js/position.js`). Seuils modifiables dans le code.
  - **Position GPS peu fiable** (au moins un critère non respecté) : l'app **avertit puis laisse choisir** (`confirm`) — « La dernière position GPS est peu fiable : *motifs* (ex. elle date de 3 min ; sa précision est de ±250 m). OK = utiliser quand même cette position / Annuler = choisir l'emplacement sur la carte ». Choix de conception de l'utilisateur : à ajuster à l'usage si cela génère trop de messages (aucune mémorisation du choix, volontairement ; piste : relever les seuils). Rationale : `watchPosition` peut ne rien émettre quand l'utilisateur est immobile, d'où un avertissement plutôt qu'un refus automatique.
  - Le formulaire de création affiche d'où vient la position : « Position GPS : il y a 8 s, ±12 m. » ou « Position choisie sur la carte. ».
  - **Sinon** (aucune position) : un message invite à cliquer sur la carte (« Cliquez sur la carte pour choisir l'emplacement »), le curseur change, et le **prochain clic sur la carte** définit les coordonnées ; le formulaire s'ouvre alors normalement avec cette position.
- Ce mécanisme est universel : il n'est pas réservé au PC. Il reste disponible aussi sur téléphone si le GPS est indisponible ou imprécis (bâtiment, signal faible), pour positionner manuellement le point sur la carte.

### 6.4ter Modification de l'emplacement d'un objet existant ✅ (31/08)

Le formulaire d'édition (§6.4) comporte désormais un bouton **"Modifier l'emplacement"**, visible uniquement en modification (absent à la création, où la position est déjà déterminée par le GPS ou la sélection manuelle du §6.4bis). Ce bouton réutilise le mécanisme du §6.4bis :

- Le panneau se referme temporairement et le message **"Cliquez sur la carte pour choisir le nouvel emplacement de ce [type] — ou ici pour annuler"** s'affiche (message explicite, distinct de celui de la création, pour que l'utilisateur comprenne qu'il s'agit d'un déplacement et non d'une nouvelle saisie).
- Un clic sur la carte rouvre le panneau d'édition (tous les champs déjà saisis sont conservés) à ce nouveau point, avec une confirmation textuelle affichée dans le panneau ("Nouvel emplacement sélectionné — sera appliqué à l'enregistrement.").
- Un clic sur le message annule le déplacement et rouvre le panneau sans rien changer.
- Rien n'est appliqué tant que l'utilisateur ne valide pas "Enregistrer les modifications" ; "Annuler" abandonne le nouvel emplacement comme les autres champs modifiés.

**Détection de doublon** : au moment d'enregistrer un déplacement, la vérification de proximité (§6.1bis) s'applique à la **nouvelle** position, en comparant aux autres objets du même type **à l'exclusion de l'objet en cours de modification lui-même** — sinon son ancienne position (ou un déplacement de quelques mètres) se signalerait systématiquement comme un doublon de lui-même.

**Répercussions vérifiées** : le marqueur est déplacé sur la carte (`setLatLng`) sans être recréé ; l'export/import/fusion GPKG ne nécessite aucune adaptation, la position faisant déjà partie de l'objet comparé par `last_update` lors d'une fusion (§6.5bis) — un déplacement est traité comme n'importe quelle autre modification.

⚠️ **Anomalie corrigée** (relecture du 06/09) : quitter le formulaire pendant une sélection de nouvel emplacement en attente par un autre chemin que les 3 prévus (clic sur la bannière, clic sur la carte, nouvelle sélection démarrée) — onglet « Carte », raccourcis clavier M/C, ou ouverture de « Modifier » sur un *autre* objet — laissait l'écouteur de clic carte actif. Le clic suivant sur la carte appliquait alors le nouvel emplacement à l'objet en cours d'édition **au moment de ce clic**, pas nécessairement celui pour lequel la sélection avait été demandée. Corrigé en annulant systématiquement toute sélection en attente (`annulerSelectionCarteSiActive()`, `app/js/map.js`) à l'ouverture ou la fermeture de n'importe quel panneau mobilier/commerce/fichier.

### 6.5 Persistance, Import et Export ✅ (revu — 3 flux distincts, couches multiples)

1. **Restauration automatique au démarrage** — ce n'est *pas* un import : à chaque ouverture de l'app, les données déjà saisies sont relues depuis IndexedDB (stockage local du téléphone) et réaffichées sur la carte. Aucune action utilisateur, aucun fichier impliqué.

2. **Export** — bouton dédié → génère un fichier `.gpkg` contenant **9 couches** (voir §6.5bis), téléchargeable/partageable (mail, AirDrop, etc.) depuis le téléphone.

3. **Import d'un fichier externe** — bouton dédié → sélection d'un fichier `.gpkg` (reçu de l'autre téléphone, ou réédité depuis QGIS) → l'app propose un choix explicite :
   - **Remplacer** : le contenu importé remplace entièrement les données locales.
   - **Fusionner** ✅ (revu le 23/08 suite à un usage réel sur le terrain) : un objet dont le `uid` n'existe pas encore localement est ajouté. Un objet dont le `uid` existe déjà localement est **remplacé par la version importée si celle-ci a un `last_update` strictement plus récent** (modification faite sur l'autre appareil après la dernière synchronisation) ; sinon il est ignoré, comme avant. Un message de confirmation détaille le nombre d'objets ajoutés / mis à jour / ignorés.
   - ⚠️ **Suppression non gérée par la fusion** : un objet supprimé sur un appareil n'est jamais retiré des autres lors d'une fusion (l'import n'ajoute/ne met à jour que ce qui est présent dans le fichier — il ne peut pas savoir qu'une absence signifie une suppression). Convention adoptée en attendant mieux : marquer l'objet à retirer par un commentaire "A SUPPRIMER" plutôt que le supprimer directement, puis traiter manuellement dans QGIS lors de la fusion finale des exports des deux appareils.
   - Ces deux opérations parcourent **les 9 couches du fichier importé**, mais reconsolident toujours vers les **2 bases locales** (`mobilier_urbain`, `commerce`, cf. §6.5bis) — la séparation en couches n'existe que dans le fichier `.gpkg`, jamais dans le stockage local du téléphone.
   - **Validation stricte avant toute écriture** ✅ (relecture V3, 05/12, F1/F4) : un fichier `.gpkg` est une entrée non fiable (SQLite est faiblement typé : une colonne INTEGER peut contenir du texte). Chaque ligne est contrôlée ; une ligne invalide est **écartée et comptée** (message de résumé de l'import), jamais écrite : `uid` non vide, coordonnées numériques finies dans les limites (latitude ±90, longitude ±180), `type_objet` connu (couche mobilier), `etat` dans la liste (`Bon/Moyen/Mauvais/HS` ; `Occupé/Vacant`), `nombre` entier ≥ 1, `type_commerce` connu, `date_fermeture` au format `AAAA-MM` ou vide, `last_update` date valide. Une valeur NULL sur un champ obligatoire = ligne écartée ; sur un champ optionnel = chaîne vide. Un `uid` présent **deux fois** dans le fichier (même couche ou couches différentes) n'est gardé qu'une fois et signalé (« uid en double »). En complément, l'affichage ne fait plus confiance au contenu importé (`normaliserNombre`, échappement) — défense en profondeur contre l'exécution de code par un fichier réédité.
   - **Garde-fou de « Remplacer »** ✅ (retour de test du 05/12) : « Remplacer » vidant les bases avant d'y écrire, un fichier sans aucun objet valide laissait l'appareil à zéro objet sans rien dire (la transaction réussissait). Désormais : (1) un fichier **sans objet valide** est **refusé** (alerte détaillant les lignes écartées et le nombre d'objets locaux laissés intacts ; pour vider volontairement, utiliser « Effacer les données », §6.5ter) ; (2) si la base locale n'est **pas vide**, une **confirmation** indique le nombre d'objets locaux et celui du fichier, et rappelle que l'action est irréversible (couvre aussi le fichier valide mais très partiel) ; (3) base locale vide → pas de confirmation. « Fusionner » est inchangé (un fichier vide n'a aucun effet). Le contrôle se trouve dans le gestionnaire du bouton (`remplacementAutorise()`, `gpkg.js`), pas dans `appliquerImport()`.
   - **Tout ou rien** ✅ : *Remplacer* (vider + écrire) et *Fusionner* (ajouter + mettre à jour) s'exécutent chacun dans **une seule transaction IndexedDB** (`ecrireLotStores`) : en cas d'erreur à mi-parcours, rien n'est modifié — avant, un échec après le vidage laissait des données locales perdues ou à moitié écrites. L'affichage sur la carte n'a lieu qu'**après** validation de la transaction ; un objet qui ne peut pas être affiché est signalé par une bannière sans interrompre les autres.
   - ⚠️ **Dépendance à l'horloge** (F16) : la fusion compare des `last_update` produits par l'horloge de **chaque appareil**. Un téléphone dont l'heure est fausse (changement de fuseau non suivi, date réglée à la main) peut faire gagner une version plus ancienne ou perdre une modification récente. Vérifier que l'heure des deux appareils est réglée en automatique avant de fusionner. Une date illisible dans le fichier fait écarter la ligne (cf. validation) plutôt que de la traiter comme « très ancienne ».

4. **Effacer les données locales** — cf. §6.5ter, pour le mode opératoire "quartier par quartier" du §2.

5. **Information sur l'état du stockage** ✅ (relecture V3, F8) : l'écran Fichier (mobile) affiche une ligne d'information : stockage persistant ou non (§4), espace utilisé / quota (`navigator.storage.estimate()`), et **date du dernier export** avec le nombre d'objets créés ou modifiés depuis (les suppressions ne sont pas comptées). La date du dernier export est mémorisée sur l'appareil (`localStorage`, hors données de relevé) à chaque export abouti (non annulé) ; « Aucun export n'a été fait depuis l'ouverture… » tant qu'il n'y en a pas. **PC : pas d'écran Fichier** (actions directes de la barre d'outils) — l'information du dernier export y est visible dans la confirmation d'« Effacer les données » (§6.5ter).

### 6.5bis Structure des couches GPKG ✅

Objectif : pouvoir afficher/masquer chaque catégorie indépendamment dans QGIS, en parallèle de l'usage de l'app.

- **Mobilier urbain → 8 couches, une par `type_objet`** : `banc`, `corbeille`, `distributeur_sacs`, `arret_bus`, `abri_bus`, `recyclage_verre`, `recyclage_electronique`, `recyclage_autre` (3 dernières ajoutées le 24/08). Chaque couche contient les mêmes champs qu'en §6.2 (`uid`, `etat`, `nombre`, `commentaire`, `last_update`, coordonnées) — `type_objet` y est redondant (une seule valeur possible par couche) mais conservé pour simplifier la réimportation.
- **Commerce → 1 couche unique**, `commerce`, tous types confondus. `type_commerce` et `etat` (Occupé/Vacant) restent de simples attributs de cette couche, filtrables et stylables dans QGIS sans séparation physique en plusieurs fichiers/tables.
- **Noms techniques** : en ASCII, minuscules, underscores — plus sûrs pour la compatibilité SIG que des accents ou espaces. L'affichage dans QGIS peut néanmoins rester en français lisible via le champ `identifier` du GeoPackage (métadonnée de la couche, distincte du nom technique de table) : ex. table `banc` → identifiant affiché « Bancs ».
- **Identifiants** : `uid` (texte, dédoublonnage) et `fid` (entier, imposé par GeoPackage) suivent les mêmes règles que définies en §3bis, appliquées indépendamment dans chacune des 9 tables.
- Cette séparation en couches est **propre au fichier `.gpkg`** : le stockage local (IndexedDB) reste organisé en 2 bases seulement (`mobilier_urbain`, `commerce`), comme décrit en §3 — l'export répartit vers les 9 couches, l'import consolide depuis les 9 couches vers les 2 bases.
- **Ajout du 24/08 (catégorie recyclage)** : les 3 nouvelles couches s'ajoutent en fin de liste, sans modifier ni renommer les 6 couches existantes — un fichier `.gpkg` exporté avant cet ajout reste importable sans perte, et les mobiliers déjà enregistrés localement (types antérieurs) ne sont en rien affectés.

**Note technique — bugs de `geopackage-js` 4.2.8 contournés** ✅ : la librairie vendorisée a deux bugs sous son adaptateur navigateur (sql.js), découverts et contournés à l'implémentation :
1. `dao.create()`/`addGeoJSONFeatureToGeoPackage()` omettent certains paramètres nommés de la requête SQL générée (`$id`, `$geometry`...), que sql.js refuse. Contournement : écriture en SQL brut (`gp.connection.insert`) avec tous les paramètres explicitement fournis, géométrie (points uniquement) encodée à la main au format GeoPackageBinary plutôt que via la classe `Geometry` de la librairie.
2. `iterateGeoJSONFeatures()`/`queryForGeoJSONFeaturesInTable()` échouent (`projectBoundingBox is not a function`). Contournement : lecture via `dao.queryForAll()` + `dao.getRow()` + `row.geometry.toGeoJSON()`.

Détail et code dans `app/js/gpkg.js` (commentaire d'en-tête). Sans objet pour la suite du projet sauf mise à jour de cette librairie.

**Icônes dans QGIS — tentative abandonnée** : un essai d'intégrer les icônes de l'app comme styles QGIS par défaut (table `layer_styles`, symboles SVG encodés en base64) a été testé le 2026-08-22 puis retiré : QGIS 3.16.1 affiche "Symbole SVG" mais pas l'image elle-même (Claude n'a pas d'installation QGIS pour diagnostiquer/itérer efficacement). Les couches exportées gardent la symbologie par défaut de QGIS ; la mise en forme visuelle reste à la main de l'utilisateur dans QGIS s'il le souhaite.

**Emplacement des fichiers** ✅ — diffère selon la plateforme :
- **Import** : identique partout, via le sélecteur de fichiers natif (`<input type="file">`) — ouvre l'app Fichiers (iPhone) ou l'équivalent Android, navigation manuelle jusqu'au `.gpkg`.
- **Export sur Android (Chrome)** : boîte de dialogue "Enregistrer sous" native (File System Access API) — choix du dossier et du nom à chaque export.
- **Export sur iPhone (Safari)** : cette API n'existe pas ; l'app ouvre la feuille de partage native ("Partager…") pour enregistrer dans Fichiers, AirDrop, mail, etc. Sans cela, le fichier irait dans un dossier Téléchargements par défaut, peu pratique.

### 6.5ter Effacer les données locales ✅ (conception validée le 06/09, développée le 12/09)

Nouveau 3ème bouton dans le menu Fichier (à côté d'Exporter/Importer, PC et mobile), pour la variante de mode opératoire du §2 (relevé quartier par quartier, carte remise à vide entre deux quartiers après export) — reste disponible et sans effet particulier pour les autres modes d'usage.

**Comportement** :
- Vide les deux bases locales (`mobilier_urbain`, `commerce` — réutilise `viderStore()`, déjà utilisée par "Remplacer" à l'import) et retire tous les marqueurs actuellement affichés sur la carte (sans ça, les marqueurs resteraient visibles jusqu'au prochain rechargement de page, la carte n'étant pas recopiée en continu depuis IndexedDB).
- **Ne touche jamais à `localStorage`** : ni `code_appareil`, ni surtout `compteur_local` (cf. §3bis — c'est la condition pour que la consolidation par fusion successive des quartiers, §2, reste sans collision de `uid`). C'est la différence essentielle avec "Remplacer" à l'import, qui vide aussi les données mais dans le but d'y charger un fichier immédiatement après.
- Ne touche pas non plus à l'état des filtres (§6.1quater) ni au dernier type mémorisé pour la saisie en chaîne (§6.6bis) — aucun des deux n'est une donnée de relevé.
- Action irréversible sur les données locales (pas de corbeille, pas d'annulation) : confirmation explicite avant d'agir (`confirm()`, même mécanisme que "Supprimer"), avec un message rappelant l'enjeu (ex. "Effacer toutes les données locales de cet appareil ? Pensez à avoir exporté ce quartier avant de continuer. Cette action est irréversible.") **et rappelant la date du dernier export** avec le nombre d'objets créés ou modifiés depuis (relecture V3, F8 : un export qu'on croit récent mais qui date d'avant la moitié du quartier est la source d'erreur la plus probable). Le vidage des deux bases s'exécute dans **une seule transaction** (`viderStores`) : les deux sont vidées, ou aucune. Choix assumé : un simple rappel dans le message plutôt qu'un verrou technique (ex. suivre si un export a eu lieu depuis la dernière modification) — cohérent avec le reste de l'app, qui fait déjà confiance à l'utilisateur via `confirm()` pour les autres actions destructrices (Supprimer, Remplacer à l'import).

**Répercussion positive constatée en amont** : la consolidation "de façon incrémentale sur PC" décrite au §2 ne nécessite **aucun développement supplémentaire** — le mode "Fusionner" de l'import (§6.5, déjà conçu pour fusionner deux téléphones) fusionne tout aussi bien des quartiers successifs d'un même téléphone, du moment que `compteur_local` progresse sans jamais repartir de zéro entre deux quartiers.

### 6.6 Interface adaptative PC / mobile ✅

Deux concepts d'interface différents selon la taille d'écran, choisis après revue de maquettes (2026-08-22) — bascule **purement responsive** (`window.innerWidth ≥ 768px`), sans détection de plateforme, cohérent avec §6.4bis :

- **PC — barre d'outils + bulle contextuelle.** Une fine barre d'icônes (« + Mobilier », « + Commerce », Filtres, Recentrer, Exporter, Importer, Effacer) en haut à gauche, la carte reste visible à 100 % sinon. Les formulaires (création, édition) s'ouvrent en petite bulle **ancrée au point concerné sur la carte** (position GPS, point sélectionné manuellement, ou point du marqueur édité) plutôt qu'en grand panneau centré. Repli simple si la bulle déborderait de l'écran : elle est ramenée dans les limites visibles (pas d'inversion « intelligente » du côté d'ancrage — simplification assumée). Exporter/Importer restent des actions directes de la barre d'outils, sans écran intermédiaire.
- **Mobile — barre d'onglets du bas.** 4 onglets fixes (Carte, Mobilier, Commerce, Fichier), toujours visibles y compris pendant la saisie. Toucher "Mobilier"/"Commerce" ouvre le même formulaire que le bouton correspondant sur PC, mais en écran plein (au-dessus de la barre d'onglets, qui reste accessible). "Fichier" regroupe Exporter/Importer/Effacer les données (§6.5ter) et la ligne d'information de stockage (§6.5, point 5) sur un écran dédié (pas d'action directe en barre, contrairement au PC). Le filtre reste accessible via une icône flottante sur la carte plutôt que dans la barre d'onglets.
- Le choix **Remplacer/Fusionner** à l'import et l'**identification de l'appareil** restent de vraies boîtes de dialogue centrées sur les deux plateformes : ils ne sont rattachés à aucun point de la carte.
- Un même jeu de fonctions gère les deux modes (`app/js/interface.js` : `positionnerPanneauFormulaire`, `definirOngletActif`) — pas de code dupliqué entre PC et mobile, seul l'habillage CSS diffère selon la largeur d'écran.
- **Ergonomie des panneaux de saisie** ✅ (revu le 23/08) :
  - Listes déroulantes alignées sur la taille des labels (14px, au lieu de 16px) pour un panneau moins haut. Les champs texte restent à 16px (contrainte iOS : en dessous, Safari zoome automatiquement à la mise au point d'un champ texte — pas les listes déroulantes, sans risque à réduire).
  - Le bouton **Enregistrer** est de type `submit` : la touche Entrée dans un champ (sauf le commentaire, où elle insère une nouvelle ligne — comportement standard des `<textarea>`) valide et ferme le panneau, comme un clic sur Enregistrer.
  - **PC uniquement** (retour utilisateur du 23/08 : le bouton n'était activable qu'à la souris car aucun champ n'avait le focus à l'ouverture, rendant Entrée sans effet) : à l'ouverture du panneau (création et édition), le bouton **Enregistrer** reçoit directement le focus — Entrée l'active donc immédiatement, sans aucun clic. Focus volontairement mis sur le bouton plutôt que sur la liste Type : sur certains navigateurs, Entrée avec le focus sur un `<select>` rouvre sa liste au lieu de soumettre le formulaire (constaté par l'utilisateur), alors qu'un bouton reçoit toujours Entrée sans ambiguïté. La liste Type est en plus **pré-remplie avec le dernier type créé** (au lieu de toujours repartir sur le premier de la liste), pour enchaîner rapidement de nombreux objets du même type (saisie en centaines d'unités) : après le tout premier objet d'une série, plus aucune interaction souris n'est nécessaire avec le formulaire lui-même. Sans effet sur mobile (pas de clavier virtuel imposé à l'ouverture, usage plus unitaire).
  - **PC uniquement** : le titre du panneau sert de poignée de déplacement (glisser-déposer à la souris), pour repositionner le panneau sans jamais interférer avec les listes déroulantes/champs sous-jacents.
  - **Mobile uniquement** : le panneau s'ajuste dynamiquement au viewport visuel réel (`window.visualViewport`), pas seulement à la taille de la fenêtre — une bannière native du navigateur (ex. demande d'autorisation de géolocalisation) ou le clavier virtuel réduisent l'espace réellement visible sans redimensionner la fenêtre elle-même ; sans cet ajustement, le bas du panneau (boutons Annuler/Enregistrer) pourrait se retrouver masqué.

### 6.6quater Corrections de mise en page de la relecture V3 ✅ (05/12)

- **Bannière d'erreur masquant l'interface** (F3) : la bannière rouge (`.banniere-erreur`) avait un `z-index` de 3000, supérieur à celui de tous les contrôles : sur mobile 375 px elle recouvrait le bouton Recentrer, la case « Commerces » du panneau de filtres et les boutons de formulaire, rendus inaccessibles tant qu'elle était affichée (une bannière de géolocalisation refusée y reste à chaque lancement). Elle est abaissée à **1400**, sous les contrôles (1500), le panneau de filtres (1600), les formulaires (1800) et la barre d'onglets (1900) : la bannière reste visible mais ne bloque plus rien. Placement en bas d'écran écarté (il masquerait les boutons des formulaires mobiles). Vérifié par un test automatisé à 375/768/1024 px (iframe sur le vrai `index.html` et le vrai CSS, `elementFromPoint`) et en direct.
- **Hauteur de la barre d'onglets** (F15) : le panneau de formulaire mobile utilise la hauteur **mesurée** de `#barre-onglets-mobile` (zone sûre iPhone incluse) au lieu d'une constante de 56 px ; les styles posés en mode mobile sont réinitialisés au passage en PC, et les bulles PC ouvertes sont ramenées dans l'écran lors d'un redimensionnement (rotation, fenêtre). **Non vérifié sur un vrai iPhone.**
- **Classe CSS inutilisée** : `bouton-filtres-mobile` retirée de `#bouton-filtres-mobile` (F13 — seul l'`id` est stylé).

### 6.6ter Robustesse de la barre d'outils mobile ✅ (24/08, retour de terrain)

**Bug rapporté** : sur iPhone 15, après un certain nombre d'objets créés, la barre d'onglets (et le bouton filtre) disparaissait — app inutilisable, export inaccessible. Un rechargement de la page résolvait temporairement le problème, confirmant un bug de **rendu** (pas de perte de données : tout reste en IndexedDB, indépendant de l'affichage) — probablement lié à `position: fixed`/`absolute` mal repositionnés par Safari iOS après un zoom de page ou plusieurs cycles d'ouverture/fermeture de panneau.

Trois corrections, aucune ne dépend d'un diagnostic à 100% certain (impossible à reproduire à l'identique côté Claude, pas d'iPhone disponible) :
- **Zoom de page désactivé** (`user-scalable=no, maximum-scale=1.0` dans la balise viewport) : tout le zoom passe désormais exclusivement par les contrôles de la carte Leaflet, éliminant la cause la plus probable à la racine.
- **Réaffirmation active de la visibilité** (`reafficherBarresMobiles()` dans `app/js/interface.js`) : à chaque fermeture de panneau (création, édition, écran Fichier), la barre d'onglets et le bouton filtre sont explicitement masqués puis réaffichés (avec un recalcul de mise en page forcé entre les deux), plutôt que de faire confiance au CSS seul pour s'auto-corriger — un filet de sécurité qui fonctionne indépendamment de la cause exacte du bug de rendu.
- **`#bouton-filtres-mobile` en `position: fixed`** plutôt que `absolute` (plus robuste face aux changements de viewport, cohérent avec le reste de l'interface mobile).
- **Zone sûre iPhone** (`env(safe-area-inset-bottom)`, nécessite `viewport-fit=cover`) ajoutée à la barre d'onglets et aux éléments qui s'ancrent au-dessus (panneau plein écran, bannière de sélection, étiquette du code appareil) — point connexe traité au passage, probablement pas la cause principale mais une vraie amélioration pour les iPhone à barre d'accueil (X et ultérieurs, dont le 15).

### 6.6bis Raccourcis clavier — saisie en chaîne sur PC ✅ (23/08)

Pour accélérer la saisie répétée de plusieurs objets à la suite (usage PC, sans GPS, généralement par sélection manuelle de points cf. §6.4bis) :

- `M` / `C` ouvrent directement « + Mobilier urbain » / « + Commerce », sans viser la barre d'outils à la souris.
- `1` à `8` sélectionnent le type de mobilier urbain (dans l'ordre de la liste déroulante, étendu de 1-5 à 1-8 le 24/08 avec l'ajout de la catégorie recyclage) pendant que le panneau mobilier est ouvert, sans passer par la liste.
- **PC uniquement** (`estAffichagePC()`) et **jamais actifs si le focus est dans un champ texte/liste/commentaire** — condition essentielle : sans elle, taper ces caractères au clavier (y compris virtuel, sur mobile) déclencherait les raccourcis au lieu de saisir le texte. Combinaisons avec Ctrl/Cmd/Alt ignorées (pour ne pas interférer avec les raccourcis du navigateur/système).
- Volontairement limité aux raccourcis : la ré-ouverture automatique du panneau et le pré-remplissage du dernier type saisi, envisagés puis écartés, auraient risqué d'altérer l'expérience sur Android/iPhone (l'utilisateur souhaitait une solution strictement PC).

## 7. Contraintes techniques ✅

- Fonctionne dans un navigateur mobile moderne (Chrome Android récent, Safari iOS récent) — pas de version d'OS minimale stricte à fixer puisqu'il n'y a pas d'app native à publier.
- Pas de photos (non demandées dans le CdC).
- **Pas de Content-Security-Policy** (décision du 05/12, relecture V3, F1 niveau 3) : une CSP en `<meta>` ajouterait une défense supplémentaire contre l'injection de script, mais le risque de casser Leaflet/sql.js (styles en ligne, WebAssembly) sans possibilité de test sur les vrais téléphones l'a fait différer. Les niveaux 1 et 2 (validation stricte à l'import, affichage non fiable par construction) sont en place (§6.5). À rouvrir si l'app est exposée à des fichiers de sources moins sûres.
- **Zoom de page désactivé** (§6.6ter, `user-scalable=no`) : dérogation assumée à WCAG 1.4.4 (redimensionnement du texte) — contrepartie de la correction du bug de barre d'onglets sur iPhone. Le zoom de la carte reste disponible ; les utilisateurs ayant besoin de grossir le texte doivent le faire au niveau du système.
- **Couplage avec les sous-domaines OSM** (F17) : `estTuileOsm()` (`service-worker.js`) ne met en cache que les tuiles servies par `a/b/c.tile.openstreetmap.org`, ce qui doit rester cohérent avec l'URL de couche de `map.js` (`{s}`) ; un changement de fournisseur ou de sous-domaines exige de modifier les deux.

## 8. Points encore ouverts ❓

Aucun point bloquant restant pour démarrer la mise en place du projet. D'autres questions pourront apparaître au fil du développement (ex. style précis des icônes, wording exact des messages).

## 9. Mise en place du projet (à venir)

Une fois les points ouverts tranchés : structure de dossiers, dépôt Git local, environnement de développement, plan de développement incrémental (une fonctionnalité testable à la fois).

## 10. Stratégie de test ✅

- **Sur PC, sans puce GPS** : entièrement possible pour la quasi-totalité de l'app.
  - Le navigateur fournit quand même une position (Wi-Fi/IP), moins précise mais fonctionnelle pour tester l'UX.
  - Pour des tests précis et reproductibles, **Chrome DevTools → Sensors → Geolocation** permet de simuler une position GPS exacte (coordonnées choisies à la main), y compris un déplacement simulé.
  - Toute la logique indépendante du GPS (formulaires, listes déroulantes, détection de doublon, import/export GPKG, fusion) est testable sur PC sans aucune simulation particulière.
- **Sur téléphone (Android + iPhone)** : validation finale en conditions réelles — précision GPS réelle, ergonomie tactile, comportement PWA installée (icône écran d'accueil, mode hors-connexion de l'app elle-même si le réseau coupe momentanément).

## 11. Feuille de route — Étape 4 (développement incrémental)

1. ✅ Position GPS temps réelle
2. ✅ Identification de l'appareil (code appareil, base du `uid`)
3. ✅ Stockage local (IndexedDB)
4. ✅ Saisie d'un mobilier urbain
5. ✅ Saisie d'un commerce
6. ✅ Modification / suppression
7. ✅ Icônes stylisées définitives (mobilier urbain + couleurs commerce)
8. ✅ Sélection manuelle d'un point sur la carte (repli sans GPS, cf. §6.4bis)
9. ✅ Export GPKG (9 couches : 8 pour le mobilier urbain par type, 1 pour les commerces — cf. §6.5bis)
10. ✅ Import GPKG (remplacer / fusionner, consolidation des 9 couches vers les 2 bases locales — cf. §6.5bis)
11. ✅ Installabilité PWA (manifest, icône d'app, écran d'accueil)
