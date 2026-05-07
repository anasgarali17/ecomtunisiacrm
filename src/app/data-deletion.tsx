export default function DataDeletionPage() {
  return (
    <div style={{ maxWidth: 820, margin: '0 auto', padding: '40px 24px', fontFamily: 'system-ui, -apple-system, sans-serif', lineHeight: 1.6, color: '#1a1a1a' }}>
      <h1 style={{ fontSize: 28, fontWeight: 700, marginBottom: 8 }}>Suppression des données — Vario CRM</h1>
      <p style={{ color: '#666', marginBottom: 32 }}>Dernière mise à jour : 6 mai 2026</p>

      <p>
        Cette page décrit la procédure pour demander la suppression de vos données personnelles
        traitées par Vario CRM dans le cadre de l'intégration Facebook Messenger.
      </p>

      <h2 style={{ fontSize: 20, fontWeight: 600, marginTop: 32, marginBottom: 12 }}>Quelles données sont concernées</h2>
      <p>La suppression couvre toutes les données personnelles que nous détenons sur vous :</p>
      <ul style={{ paddingLeft: 24 }}>
        <li>Identifiant Facebook (PSID) et nom public</li>
        <li>Contenu des conversations Messenger échangées avec une Page connectée à Vario CRM</li>
        <li>Métadonnées de conversation (horodatage, tags, statut)</li>
        <li>Données de commandes extraites automatiquement (produit, adresse, gouvernorat, téléphone)</li>
      </ul>

      <h2 style={{ fontSize: 20, fontWeight: 600, marginTop: 32, marginBottom: 12 }}>Comment demander la suppression</h2>
      <p>Vous pouvez demander la suppression de vos données par l'une des méthodes suivantes :</p>

      <h3 style={{ fontSize: 17, fontWeight: 600, marginTop: 24, marginBottom: 8 }}>1. Par email (méthode recommandée)</h3>
      <p>
        Envoyez un email à <a href="mailto:contact.variomarketing@gmail.com" style={{ color: '#0066cc' }}>contact.variomarketing@gmail.com</a> avec :
      </p>
      <ul style={{ paddingLeft: 24 }}>
        <li>Objet : <strong>Demande de suppression de données — Vario CRM</strong></li>
        <li>Votre nom Facebook tel qu'il apparaît sur votre profil</li>
        <li>Le nom de la Page Facebook avec laquelle vous avez échangé</li>
        <li>Si possible, votre identifiant Facebook (PSID) — disponible auprès de l'administrateur de la Page</li>
      </ul>

      <h3 style={{ fontSize: 17, fontWeight: 600, marginTop: 24, marginBottom: 8 }}>2. Via l'administrateur de la Page</h3>
      <p>
        Vous pouvez également contacter directement l'administrateur de la Page Facebook avec laquelle vous
        avez échangé pour qu'il procède à la suppression depuis le tableau de bord Vario CRM.
      </p>

      <h3 style={{ fontSize: 17, fontWeight: 600, marginTop: 24, marginBottom: 8 }}>3. Révocation côté Facebook</h3>
      <p>
        Vous pouvez également révoquer l'accès de l'application Vario à vos données directement depuis vos
        paramètres Facebook : <strong>Paramètres → Applications et sites Web</strong>. Cela bloquera tout
        nouvel accès, et les données existantes seront supprimées dans un délai de 30 jours.
      </p>

      <h2 style={{ fontSize: 20, fontWeight: 600, marginTop: 32, marginBottom: 12 }}>Délai de traitement</h2>
      <p>
        Toute demande de suppression est traitée dans un délai maximum de <strong>30 jours</strong> à
        compter de sa réception. Vous recevrez une confirmation par email une fois la suppression
        effectuée. Les sauvegardes peuvent contenir des copies des données pendant une période
        supplémentaire de 90 jours, après quoi elles sont automatiquement écrasées.
      </p>

      <h2 style={{ fontSize: 20, fontWeight: 600, marginTop: 32, marginBottom: 12 }}>Données conservées légalement</h2>
      <p>
        Certaines données peuvent être conservées au-delà de la demande de suppression lorsque la loi
        l'exige (par exemple : données comptables liées à une commande effectuée, conservées pendant la
        durée légale tunisienne applicable). Ces données sont anonymisées dans la mesure du possible.
      </p>

      <h2 style={{ fontSize: 20, fontWeight: 600, marginTop: 32, marginBottom: 12 }}>Contact</h2>
      <p>
        Pour toute question :<br />
        Email : <a href="mailto:contact.variomarketing@gmail.com" style={{ color: '#0066cc' }}>contact.variomarketing@gmail.com</a>
      </p>

      <p style={{ marginTop: 48, paddingTop: 24, borderTop: '1px solid #e5e5e5', fontSize: 13, color: '#888' }}>
        © Vario — Tous droits réservés. — <a href="/privacy" style={{ color: '#888' }}>Politique de confidentialité</a>
      </p>
    </div>
  )
}
