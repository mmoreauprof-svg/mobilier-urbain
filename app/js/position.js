// Affichage de la position GPS en temps réel (§6.1 des spécifications)

let positionMarker = null;
let positionCentree = false;
let dernierePosition = null;
let dernierePositionHorodatage = null; // ms (époque) du relevé
let dernierePositionPrecision; // mètres (coords.accuracy), undefined si inconnue
let erreurGpsDepuisDernierePosition = false;
let alerteGpsAffichee = false;

// Seuils de la « position récente » (§6.4bis, relecture V3, F2) — à ajuster à
// l'usage : une position plus ancienne, plus imprécise ou suivie d'une erreur GPS
// n'est plus utilisée silencieusement pour un enregistrement (cf. positionGpsUtilisable).
const AGE_MAX_POSITION_MS = 60000;
const PRECISION_MAX_POSITION_M = 100;

function getDernierePosition() {
  return dernierePosition;
}

function onPositionRecue(position) {
  const latlng = [position.coords.latitude, position.coords.longitude];
  dernierePosition = latlng;
  dernierePositionHorodatage = (typeof position.timestamp === 'number') ? position.timestamp : Date.now();
  dernierePositionPrecision = position.coords.accuracy;
  erreurGpsDepuisDernierePosition = false;
  alerteGpsAffichee = false;

  if (!positionMarker) {
    positionMarker = L.circleMarker(latlng, {
      radius: 8,
      color: '#ffffff',
      weight: 2,
      fillColor: '#1a73e8',
      fillOpacity: 1
    }).addTo(map);
  } else {
    positionMarker.setLatLng(latlng);
  }

  // On ne recentre la carte que sur la toute première position reçue,
  // pour ne pas gêner l'utilisateur qui aurait déplacé/zoomé la carte ensuite.
  if (!positionCentree) {
    map.setView(latlng, ZOOM_DEFAUT);
    positionCentree = true;
  }
}

function onPositionErreur(erreur) {
  console.warn('Géolocalisation indisponible :', erreur.message);
  // La dernière position connue n'est plus fiable tant qu'aucun nouveau relevé
  // n'arrive (perte de signal, autorisation retirée...) — relecture V3, F2.
  erreurGpsDepuisDernierePosition = true;
  // On ne montre la bannière qu'une fois (jusqu'au prochain fix réussi) pour
  // ne pas spammer l'utilisateur : watchPosition réessaie en continu et
  // rappellerait cette fonction à chaque échec sinon.
  if (!alerteGpsAffichee) {
    alerteGpsAffichee = true;
    afficherBanniereErreur('Position GPS indisponible — vérifiez que la géolocalisation est autorisée pour ce site.');
  }
}

// État de la dernière position connue (null si aucune), avec son âge et sa précision.
function etatPositionGps() {
  if (!dernierePosition) return null;
  return {
    latlng: dernierePosition,
    ageMs: Date.now() - dernierePositionHorodatage,
    precisionM: dernierePositionPrecision,
    erreurDepuis: erreurGpsDepuisDernierePosition
  };
}

function formaterAge(ageMs) {
  const secondes = Math.max(0, Math.round(ageMs / 1000));
  if (secondes < 90) return `${secondes} s`;
  return `${Math.round(secondes / 60)} min`;
}

function formaterPrecision(precisionM) {
  return `±${Math.round(precisionM)} m`;
}

// Raisons pour lesquelles la position n'est pas sûre (liste vide = position fiable).
function motifsPositionSuspecte(etat) {
  const motifs = [];
  if (etat.erreurDepuis) motifs.push('le GPS a signalé une erreur depuis (signal perdu ?)');
  if (etat.ageMs > AGE_MAX_POSITION_MS) motifs.push(`elle date de ${formaterAge(etat.ageMs)}`);
  if (typeof etat.precisionM === 'number' && etat.precisionM > PRECISION_MAX_POSITION_M) {
    motifs.push(`sa précision est de ${formaterPrecision(etat.precisionM)}`);
  }
  return motifs;
}

// Texte affiché dans le formulaire de création : d'où vient la position utilisée.
function descriptionPositionPourFormulaire(positionManuelle) {
  if (positionManuelle) return 'Position choisie sur la carte.';
  const etat = etatPositionGps();
  if (!etat) return '';
  let texte = `Position GPS : il y a ${formaterAge(etat.ageMs)}`;
  if (typeof etat.precisionM === 'number') texte += `, ${formaterPrecision(etat.precisionM)}`;
  return texte + '.';
}

// Faut-il enregistrer à la dernière position GPS connue ? (relecture V3, F2)
// Position fiable → oui, sans rien demander. Absente → non (sélection sur la carte,
// §6.4bis). Ancienne, imprécise ou suivie d'une erreur → l'utilisateur tranche :
// OK = l'utiliser quand même, Annuler = choisir l'emplacement sur la carte. Avant
// ce contrôle, une position périmée (tunnel, intérieur, signal perdu) était
// utilisée silencieusement, parfois à plusieurs centaines de mètres.
function positionGpsUtilisable() {
  const etat = etatPositionGps();
  if (!etat) return false;
  const motifs = motifsPositionSuspecte(etat);
  if (!motifs.length) return true;
  return confirm(
    `La dernière position GPS est peu fiable : ${motifs.join(' ; ')}.\n\n`
    + 'OK = utiliser quand même cette position\n'
    + 'Annuler = choisir l\'emplacement sur la carte'
  );
}

// Recentrage manuel sur la position GPS (bouton dédié, PC et mobile) —
// distinct du recentrage automatique ci-dessus qui ne joue qu'au tout
// premier relevé : ici, l'utilisateur redemande explicitement à tout moment.
function recentrerSurPosition() {
  const etat = etatPositionGps();
  if (!etat) {
    afficherBanniereErreur('Position GPS indisponible — impossible de recentrer la carte.');
    return;
  }
  map.setView(etat.latlng, map.getZoom());
  // Recentrer ne modifie aucune donnée : on le fait quand même, mais on prévient
  // si la position est peu fiable (relecture V3, F2).
  const motifs = motifsPositionSuspecte(etat);
  if (motifs.length) {
    afficherBanniereErreur(`Position GPS peu fiable (${motifs.join(' ; ')}) — la carte a été recentrée sur la dernière position connue.`);
  }
}

document.getElementById('bouton-recentrer').addEventListener('click', recentrerSurPosition);
document.getElementById('bouton-recentrer-mobile').addEventListener('click', recentrerSurPosition);

if ('geolocation' in navigator) {
  navigator.geolocation.watchPosition(onPositionRecue, onPositionErreur, {
    enableHighAccuracy: true,
    maximumAge: 5000,
    timeout: 15000
  });
} else {
  console.warn('Géolocalisation non supportée par ce navigateur.');
  afficherBanniereErreur('Géolocalisation non supportée par ce navigateur.');
}
