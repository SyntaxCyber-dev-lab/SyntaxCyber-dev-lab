// Formulaire de contact chiffré.
// Tout est chiffré dans le navigateur du visiteur avec la clé PUBLIQUE ci-dessous (OpenPGP).
// Web3Forms ne transporte qu'un texte illisible. La clé privée n'est jamais sur ce site.

const CLE_PUBLIQUE = `-----BEGIN PGP PUBLIC KEY BLOCK-----

xjMEazRZhBYJKwYBBAHaRw8BAQdA3wgYE/zd4mOFdnyNObbPyx5OQEVViVss
gg14oVvjwVLNC1N5bnRheEN5YmVywsATBBMWCgCFBYJrNFmEAwsJBwkQdS5R
yabJz/VFFAAAAAAAHAAgc2FsdEBub3RhdGlvbnMub3BlbnBncGpzLm9yZ9Et
Mib7g8f2HMWRnvuVfNafOl6NWc44IPnqDEfnVzrHBRUKCA4MBBYAAgECGQEC
mwMCHgEWIQScOozu6b6FVe2wtT51LlHJpsnP9QAAJ+8A/1aIxaJ+uNi0QhFp
FVkV3DDgCfjBRlzZ2X1KF2G9cM4+APwNqiDMNlDyHIh55V8HV7nAVxWKay9U
rxMV5aXhWBPlA844BGs0WYQSCisGAQQBl1UBBQEBB0B2aF5xI4Jqsm2xohSH
xxeQ5tpSTZvyATBDmJ6zGOpQXwMBCAfCvgQYFgoAcAWCazRZhAkQdS5RyabJ
z/VFFAAAAAAAHAAgc2FsdEBub3RhdGlvbnMub3BlbnBncGpzLm9yZy+wPnNd
Oj+mTLi1LCaZG1cwdwAcc24jhu8QLrNTUi52ApsMFiEEnDqM7um+hVXtsLU+
dS5RyabJz/UAAEDnAQDOXRzamXYABWdsbNAANFuEKCCi7W8aF6qMp1XAJDzg
KgEAjCQk0y/S3bY7X4CyA+/rnyM3eoaGwr5+kP0uqcLHRgo=
=YBWN
-----END PGP PUBLIC KEY BLOCK-----`;
const CLE_WEB3FORMS = '18242027-0796-4d33-b2c5-6139a9d280da'; // publique, c'est normal

const form = document.getElementById('contactForm');
const infoBar = document.getElementById('infoBar');
const btnSend = document.getElementById('btnSend');
const btnClose = document.getElementById('btnClosePage');
const lien = document.getElementById('lien');

// Champs du formulaire et titre affiché dans le message déchiffré
const champs = {
  nom: 'Identité',
  email: 'E-mail',
  tel: 'Téléphone',
  desc: 'Description',
  lien: 'Lien vers les documents',
  msg: 'Demande'
};
const champ = (id) => document.getElementById(id);

function verrouiller(oui) {
  Object.keys(champs).forEach((id) => { champ(id).readOnly = oui; });
}

function afficher(texte, erreur) {
  infoBar.textContent = texte;
  infoBar.className = 'info-bar show' + (erreur ? ' error' : '');
}

function reinitialiser() {
  verrouiller(false);
  infoBar.className = 'info-bar';
  btnSend.textContent = 'Envoyer';
  btnSend.disabled = false;
  btnClose.classList.remove('blink-close');
}

function viderChamps() {
  form.reset();
  reinitialiser();
}

// Ajoute https:// si le visiteur colle un lien sans le début
lien.addEventListener('change', () => {
  const v = lien.value.trim();
  lien.value = v && !/^[a-z][a-z0-9+.-]*:/i.test(v) ? 'https://' + v : v;
});

btnClose.addEventListener('click', () => {
  viderChamps();
  window.location.href = 'https://github.com/SyntaxCyber-dev-lab';
});

document.getElementById('btnEdit').addEventListener('click', () => {
  reinitialiser();
  champ('nom').focus();
});

async function chiffrer() {
  const lignes = ['Date : ' + new Date().toLocaleString('fr-FR', { timeZoneName: 'short' })];
  for (const [id, titre] of Object.entries(champs)) {
    const valeur = champ(id).value.trim();
    if (id === 'msg') lignes.push('', titre + ' :', valeur);
    else if (valeur) lignes.push(titre + ' : ' + valeur);
  }
  const cle = await openpgp.readKey({ armoredKey: CLE_PUBLIQUE });
  const message = await openpgp.createMessage({ text: lignes.join('\n') });
  // Si l'horloge du visiteur est en retard, la clé semblerait créée "dans le futur" et serait refusée :
  // on utilise alors la date de création de la clé.
  const dates = [Date.now(), ...cle.getKeys().map((k) => k.getCreationTime().getTime())];
  return openpgp.encrypt({ message, encryptionKeys: cle, date: new Date(Math.max(...dates)) });
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  btnSend.disabled = true;
  btnSend.textContent = 'Envoi...';
  infoBar.className = 'info-bar';
  verrouiller(true); // pas de modification pendant l'envoi
  try {
    // Si le chiffrement échoue, on s'arrête ici : rien n'est jamais envoyé en clair.
    const texteChiffre = await chiffrer().catch(() => {
      throw new Error('chiffrement impossible dans ce navigateur');
    });
    const donnees = {
      access_key: CLE_WEB3FORMS,
      subject: 'Nouveau message chiffré',
      from_name: 'Formulaire SyntaxCyber',
      message: texteChiffre
    };
    if (champ('botcheck').checked) donnees.botcheck = 'on'; // case piège pour les robots

    const res = await fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(donnees)
    });
    const reponse = await res.json().catch(() => ({}));
    if (!res.ok || !reponse.success) throw new Error(reponse.message || 'HTTP ' + res.status);

    // Envoi réussi : on vide tous les champs, puis on affiche la confirmation
    viderChamps();
    afficher('Message chiffré et envoyé avec succès ! Vous pouvez cliquer sur "Fermer ×" en haut à droite.');
    btnClose.classList.add('blink-close');
  } catch (err) {
    // Échec : le texte du visiteur est conservé
    reinitialiser();
    afficher("Impossible d'envoyer le message pour le moment (" + err.message + '). Réessayez dans un instant.', true);
  }
  infoBar.scrollIntoView({ block: 'center', behavior: 'smooth' });
});

// Le bouton n'est actif que si le chiffrement est prêt
if (window.openpgp) btnSend.disabled = false;
else afficher("Le chiffrement n'a pas pu se charger. Rechargez la page avant d'écrire votre message.", true);
