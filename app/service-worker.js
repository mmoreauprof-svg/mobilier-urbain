// Service worker — mise en cache pour un usage hors-ligne sur le terrain (§4).
//
// Deux caches distincts :
// - CACHE_APP : tous les fichiers de l'application (HTML/CSS/JS/librairies/icônes),
//   préchargés à l'installation, servis "cache d'abord" pour un chargement instantané
//   même sans réseau.
// - CACHE_TUILES : images de la carte OpenStreetMap, mises en cache au fur et à
//   mesure qu'elles sont affichées ("réseau d'abord, secours sur le cache") — une
//   zone déjà consultée une fois en ligne reste ensuite disponible hors-ligne ; une
//   zone jamais visitée reste vide sans connexion.
//
// Pour publier une mise à jour du code : incrémenter VERSION ci-dessous. Sans ça,
// les appareils déjà installés continueraient à utiliser les anciens fichiers mis
// en cache (même symptôme que le cache HTTP du navigateur, déjà rencontré plusieurs
// fois en développement).

const VERSION = 'v12';
const CACHE_APP = `mobilier-urbain-app-${VERSION}`;
const CACHE_TUILES = 'mobilier-urbain-tuiles';

// Plafond du cache des tuiles de carte (relecture V3, F7) : sans limite, le cache
// grossissait indéfiniment (une exploration à fort zoom hors de la zone de
// travail), alors qu'il partage le quota du navigateur avec IndexedDB — où se
// trouvent les relevés. Le plafond n'est pas un chiffre arbitraire : c'est le
// NOMBRE DE TUILES NÉCESSAIRES pour couvrir Viroflay et ses environs proches à
// tous les zooms utiles (14 à 19), calculé ci-dessous. Au-delà, les tuiles les
// plus anciennement chargées sont supprimées en premier ; une tuile revue en
// ligne redevient « récente ». Valeurs à ajuster ici si la zone de travail change.
const CENTRE_COUVERTURE_TUILES = [48.8032, 2.1673]; // identique à VIROFLAY (map.js)
const RAYON_COUVERTURE_M = 2500; // Viroflay (~2,7 km²) + environs proches : carré de ~5 km de côté
const ZOOM_MIN_PLAFOND = 14;
const ZOOM_MAX_PLAFOND = 19; // maxZoom de la carte (map.js)
const INTERVALLE_PURGE_TUILES = 100; // la purge (coûteuse : lecture de toutes les clés) n'est lancée qu'une écriture sur 100

// Numéro de tuile OSM (schéma « slippy map ») contenant un point, à un zoom donné.
function numeroTuile(latitude, longitude, zoom) {
  const n = 2 ** zoom;
  const x = Math.floor(((longitude + 180) / 360) * n);
  const latitudeRad = (latitude * Math.PI) / 180;
  const y = Math.floor(((1 - Math.log(Math.tan(latitudeRad) + 1 / Math.cos(latitudeRad)) / Math.PI) / 2) * n);
  return { x, y };
}

// Rectangle (nord/sud/ouest/est, en degrés) autour d'un centre, à `rayonM` mètres de chaque côté.
function zoneAutour(centre, rayonM) {
  const degresLatitude = rayonM / 111320;
  const degresLongitude = rayonM / (111320 * Math.cos((centre[0] * Math.PI) / 180));
  return {
    nord: centre[0] + degresLatitude,
    sud: centre[0] - degresLatitude,
    ouest: centre[1] - degresLongitude,
    est: centre[1] + degresLongitude
  };
}

// Nombre de tuiles à charger pour couvrir entièrement une zone, tous zooms de
// `zoomMin` à `zoomMax` compris.
function compterTuilesPourZone(zone, zoomMin, zoomMax) {
  let total = 0;
  for (let zoom = zoomMin; zoom <= zoomMax; zoom++) {
    const nordOuest = numeroTuile(zone.nord, zone.ouest, zoom);
    const sudEst = numeroTuile(zone.sud, zone.est, zoom);
    total += (sudEst.x - nordOuest.x + 1) * (sudEst.y - nordOuest.y + 1);
  }
  return total;
}

const ZONE_COUVERTURE_TUILES = zoneAutour(CENTRE_COUVERTURE_TUILES, RAYON_COUVERTURE_M);
const PLAFOND_TUILES = compterTuilesPourZone(ZONE_COUVERTURE_TUILES, ZOOM_MIN_PLAFOND, ZOOM_MAX_PLAFOND);

function nombreTuilesAPurger(nombreEntrees, plafond) {
  return Math.max(0, nombreEntrees - plafond);
}

// Supprime les entrées les plus anciennes au-delà du plafond. Cache.keys() renvoie
// les entrées dans l'ordre d'ajout, et une écriture sur une URL déjà présente la
// replace en dernière position (vérifié par un test) : le début de la liste est donc
// bien « chargée le moins récemment ».
async function purgerCacheTuiles(cache, plafond) {
  const cles = await cache.keys();
  const aSupprimer = nombreTuilesAPurger(cles.length, plafond);
  for (let i = 0; i < aSupprimer; i++) {
    await cache.delete(cles[i]);
  }
  return aSupprimer;
}

let ecrituresTuilesDepuisPurge = 0;

const FICHIERS_APP = [
  '.',
  'index.html',
  'manifest.json',
  'css/style.css',
  'lib/leaflet/leaflet.css',
  'lib/leaflet/leaflet.js',
  'lib/leaflet/images/marker-icon.png',
  'lib/leaflet/images/marker-icon-2x.png',
  'lib/leaflet/images/marker-shadow.png',
  'lib/geopackage/geopackage.min.js',
  'lib/geopackage/sql-wasm.wasm',
  'js/util.js',
  'js/map.js',
  'js/position.js',
  'js/device.js',
  'js/geo.js',
  'js/icones.js',
  'js/storage.js',
  'js/filtres.js',
  'js/interface.js',
  'js/mobilier.js',
  'js/commerce.js',
  'js/gpkg.js',
  'js/pwa.js',
  'icons/app-icon-32.png',
  'icons/app-icon-180.png',
  'icons/app-icon-192.png',
  'icons/app-icon-512.png',
  'icons/app-icon-maskable-192.png',
  'icons/app-icon-maskable-512.png',
  'icons/banc.svg',
  'icons/corbeille.svg',
  'icons/distributeur-sacs.svg',
  'icons/arret-bus.svg',
  'icons/abri-bus.svg',
  'icons/recyclage-verre.svg',
  'icons/recyclage-electronique.svg',
  'icons/recyclage-autre.svg',
  'icons/commerce-occupe.svg',
  'icons/commerce-vacant.svg',
];

// Fonction pure (audit 2026-08-23, relecture du 24/08, point 1) : extraite du
// gestionnaire 'install' pour être testable directement, sans dépendre du
// contexte Service Worker (caches.open, cache.add...) qui ne peut pas être
// reproduit fidèlement dans le harnais de test.
function fichiersEnEchec(resultatsAllSettled, fichiers) {
  return resultatsAllSettled
    .map((r, i) => (r.status === 'rejected' ? fichiers[i] : null))
    .filter(Boolean);
}

// cache.addAll() est tout ou rien : un seul fichier en échec (404, coupure
// réseau pendant l'installation) faisait échouer toute la mise en cache sans
// que rien ne le signale (audit 2026-08-23, point 6) — l'app se croyait
// installée avec un cache vide ou incomplet. On met en cache fichier par
// fichier et on prévient les pages ouvertes en cas d'échec partiel.
self.addEventListener('install', (evenement) => {
  evenement.waitUntil((async () => {
    const cache = await caches.open(CACHE_APP);
    const resultats = await Promise.allSettled(FICHIERS_APP.map((url) => cache.add(url)));
    const manquants = fichiersEnEchec(resultats, FICHIERS_APP);
    if (manquants.length) {
      console.warn('Mise en cache incomplète à l\'installation :', manquants);
      const clients = await self.clients.matchAll({ includeUncontrolled: true, type: 'window' });
      clients.forEach((client) => client.postMessage({ type: 'cache-incomplet', manquants }));
    }
  })());
  self.skipWaiting();
});

self.addEventListener('activate', (evenement) => {
  evenement.waitUntil(
    caches.keys()
      .then((noms) => Promise.all(
        noms
          .filter((nom) => nom !== CACHE_APP && nom !== CACHE_TUILES)
          .map((nom) => caches.delete(nom))
      ))
      .then(() => caches.open(CACHE_TUILES))
      .then((cache) => purgerCacheTuiles(cache, PLAFOND_TUILES)) // ramène au plafond un cache déjà trop gros
      .catch((erreur) => console.warn('Purge du cache de tuiles impossible :', erreur)) // ne doit jamais faire échouer l'activation
      .then(() => self.clients.claim())
  );
});

function estTuileOsm(url) {
  return /^https:\/\/[abc]\.tile\.openstreetmap\.org\//.test(url);
}

// Fonction pure (relecture du 24/08, point 1) : décide de la stratégie à
// appliquer à une requête, extraite du gestionnaire 'fetch' pour être
// testable directement (méthode + URL en entrée, une chaîne en sortie —
// aucune dépendance à evenement.respondWith()/caches/fetch réels).
function strategieCache(methode, url) {
  if (methode !== 'GET') return 'aucune';
  if (estTuileOsm(url)) return 'tuile';
  if (url.startsWith(self.location.origin)) return 'app';
  return 'aucune';
}

self.addEventListener('fetch', (evenement) => {
  const strategie = strategieCache(evenement.request.method, evenement.request.url);

  if (strategie === 'tuile') {
    evenement.respondWith(
      fetch(evenement.request)
        .then((reponse) => {
          const copie = reponse.clone();
          caches.open(CACHE_TUILES).then((cache) => cache.put(evenement.request, copie).then(() => {
            ecrituresTuilesDepuisPurge++;
            if (ecrituresTuilesDepuisPurge >= INTERVALLE_PURGE_TUILES) {
              ecrituresTuilesDepuisPurge = 0;
              return purgerCacheTuiles(cache, PLAFOND_TUILES);
            }
          })).catch((erreur) => console.warn('Mise en cache d\'une tuile impossible :', erreur));
          return reponse;
        })
        .catch(() => caches.match(evenement.request))
    );
  } else if (strategie === 'app') {
    evenement.respondWith(
      caches.match(evenement.request).then((reponse) => reponse || fetch(evenement.request))
    );
  }
});
