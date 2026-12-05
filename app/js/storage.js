// Stockage local permanent, IndexedDB (§3, §6.5 des spécifications)

// DB_NOM_OVERRIDE (non défini dans l'app normale) permet à test.html d'isoler
// sa propre base IndexedDB, sans jamais toucher aux données réelles.
const DB_NOM = (typeof DB_NOM_OVERRIDE !== 'undefined') ? DB_NOM_OVERRIDE : 'MobilierUrbainDB';
const DB_VERSION = 1;

function ouvrirBaseDeDonnees() {
  return new Promise((resolve, reject) => {
    const requete = indexedDB.open(DB_NOM, DB_VERSION);

    requete.onupgradeneeded = (evenement) => {
      const db = evenement.target.result;
      if (!db.objectStoreNames.contains('mobilier_urbain')) {
        db.createObjectStore('mobilier_urbain', { keyPath: 'uid' });
      }
      if (!db.objectStoreNames.contains('commerce')) {
        db.createObjectStore('commerce', { keyPath: 'uid' });
      }
    };

    requete.onsuccess = (evenement) => resolve(evenement.target.result);
    requete.onerror = (evenement) => reject(evenement.target.error);
  });
}

const basePromise = ouvrirBaseDeDonnees();

// Relecture V3 du 05/12 (F11) : une transaction peut être avortée (échec de
// commit, quota dépassé) SANS qu'aucune requête ne signale d'erreur — seul
// l'événement "abort" se produit. Sans l'écouter, la promesse restait en
// attente indéfiniment : formulaire figé, aucun message, et le filet
// "unhandledrejection" ne se déclenchait pas (aucun rejet).
function attendreTransaction(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = (evenement) => {
      const erreurRequete = evenement && evenement.target && evenement.target.error;
      reject(erreurRequete || transaction.error || new Error('Erreur IndexedDB'));
    };
    transaction.onabort = () => reject(transaction.error || new Error('Transaction IndexedDB avortée'));
  });
}

// Exécute `action(transaction)` dans UNE transaction. Si l'action lève une
// exception (ex. DataError : objet sans uid), la transaction est explicitement
// avortée — sinon IndexedDB validerait les opérations déjà demandées
// (ex. un clear() suivi d'un put() invalide viderait quand même la base).
async function executerTransaction(nomsStores, mode, action) {
  const db = await basePromise;
  const transaction = db.transaction(nomsStores, mode);
  const fin = attendreTransaction(transaction);
  try {
    action(transaction);
  } catch (erreur) {
    fin.catch(() => {}); // le rejet de "fin" (suite à abort) est déjà porté par l'exception relancée
    try { transaction.abort(); } catch (e) { /* déjà terminée */ }
    throw erreur;
  }
  return fin;
}

function enregistrerDansStore(nomStore, objet) {
  return executerTransaction(nomStore, 'readwrite', (transaction) => {
    transaction.objectStore(nomStore).put(objet);
  });
}

async function listerStore(nomStore) {
  const db = await basePromise;
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(nomStore, 'readonly');
    const requete = transaction.objectStore(nomStore).getAll();
    requete.onsuccess = () => resolve(requete.result);
    requete.onerror = () => reject(requete.error);
    transaction.onabort = () => reject(transaction.error || new Error('Transaction IndexedDB avortée'));
  });
}

function supprimerDeStore(nomStore, uid) {
  return executerTransaction(nomStore, 'readwrite', (transaction) => {
    transaction.objectStore(nomStore).delete(uid);
  });
}

function viderStore(nomStore) {
  return executerTransaction(nomStore, 'readwrite', (transaction) => {
    transaction.objectStore(nomStore).clear();
  });
}

// Écriture d'un lot dans plusieurs stores en UNE transaction : tout ou rien
// (relecture V3, F4). `contenus` = { nomStore: [objets] }. Avec `vider: true`,
// chaque store est vidé dans la même transaction avant l'écriture (« Remplacer »
// à l'import) — un objet invalide ne laisse alors plus une base vidée à moitié
// remplie : la transaction entière est annulée, l'ancien contenu reste intact.
function ecrireLotStores(contenus, { vider = false } = {}) {
  const noms = Object.keys(contenus);
  return executerTransaction(noms, 'readwrite', (transaction) => {
    for (const nom of noms) {
      const store = transaction.objectStore(nom);
      if (vider) store.clear();
      for (const objet of contenus[nom]) store.put(objet);
    }
  });
}

function viderStores(noms) {
  const contenus = {};
  noms.forEach((nom) => { contenus[nom] = []; });
  return ecrireLotStores(contenus, { vider: true });
}

function enregistrerMobilierUrbain(objet) {
  return enregistrerDansStore('mobilier_urbain', objet);
}

function listerMobilierUrbain() {
  return listerStore('mobilier_urbain');
}

function enregistrerCommerce(objet) {
  return enregistrerDansStore('commerce', objet);
}

function listerCommerces() {
  return listerStore('commerce');
}

// Stockage persistant (relecture V3, F8) : les relevés n'existent que sur
// l'appareil (§2 : pas de backend) — sans cette demande, le navigateur peut les
// purger sous pression de stockage (et Safari iOS après une période
// d'inactivité pour un site non installé). Renvoie true/false (accordé ou non),
// ou null si le navigateur ne propose pas cette API. Sans effet de bord visible :
// Chrome décide seul (installation, usage), Firefox peut afficher une demande.
async function demanderStockagePersistant() {
  if (!(navigator.storage && navigator.storage.persist)) return null;
  try {
    return await navigator.storage.persist();
  } catch (e) {
    return false;
  }
}

demanderStockagePersistant();
