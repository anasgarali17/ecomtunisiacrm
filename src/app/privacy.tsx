export default function PrivacyPage() {
  return (
    <div style={{ maxWidth: 820, margin: '0 auto', padding: '40px 24px', fontFamily: 'system-ui, -apple-system, sans-serif', lineHeight: 1.6, color: '#1a1a1a' }}>
      <h1 style={{ fontSize: 28, fontWeight: 700, marginBottom: 8 }}>Politique de confidentialité — Vario CRM</h1>
      <p style={{ color: '#666', marginBottom: 32 }}>Dernière mise à jour : 6 mai 2026</p>

      <h2 style={{ fontSize: 20, fontWeight: 600, marginTop: 32, marginBottom: 12 }}>1. Qui sommes-nous</h2>
      <p>
        Vario est une plateforme CRM destinée aux PME tunisiennes. Notre application connecte les Pages
        Facebook de nos clients à un chatbot IA et un tableau de bord de gestion permettant de centraliser
        les conversations Messenger, automatiser les réponses, et suivre les commandes. Cette politique
        décrit comment Vario collecte, utilise et protège les données personnelles dans le cadre de cette
        intégration avec la plateforme Meta.
      </p>

      <h2 style={{ fontSize: 20, fontWeight: 600, marginTop: 32, marginBottom: 12 }}>2. Données collectées</h2>
      <p>Lorsque vous connectez votre Page Facebook à Vario CRM, nous recevons et stockons :</p>
      <ul style={{ paddingLeft: 24 }}>
        <li>L'identifiant et le nom de votre Page Facebook</li>
        <li>Le jeton d'accès longue durée de la Page (chiffré au repos)</li>
        <li>L'identifiant Facebook (PSID) des clients qui écrivent à votre Page</li>
        <li>Le contenu des messages échangés entre vos clients et votre Page</li>
        <li>Le nom public et la photo de profil des clients (lorsqu'ils sont disponibles via l'API Graph)</li>
        <li>Les métadonnées des conversations (horodatage, statut, tags)</li>
      </ul>

      <h2 style={{ fontSize: 20, fontWeight: 600, marginTop: 32, marginBottom: 12 }}>3. Utilisation des données</h2>
      <p>Les données reçues de Meta sont utilisées exclusivement pour :</p>
      <ul style={{ paddingLeft: 24 }}>
        <li>Afficher les conversations dans le tableau de bord Vario CRM accessible à l'administrateur de la Page</li>
        <li>Permettre au chatbot IA de générer des réponses contextuelles automatiques</li>
        <li>Permettre aux administrateurs de répondre manuellement aux clients depuis le CRM</li>
        <li>Extraire automatiquement les commandes (produit, prix, adresse, gouvernorat) à partir des conversations</li>
        <li>Envoyer des notifications transactionnelles post-vente (confirmation, expédition, livraison)</li>
      </ul>
      <p>
        Aucune donnée n'est utilisée à des fins publicitaires, vendue à des tiers, ou utilisée pour entraîner
        des modèles d'IA généraux.
      </p>

      <h2 style={{ fontSize: 20, fontWeight: 600, marginTop: 32, marginBottom: 12 }}>4. Sous-traitants</h2>
      <p>
        Pour fournir le service, nous faisons appel aux sous-traitants suivants, qui traitent une partie des
        données en notre nom dans le respect du RGPD :
      </p>
      <ul style={{ paddingLeft: 24 }}>
        <li><strong>Supabase Inc.</strong> (Irlande, États-Unis) — hébergement de la base de données chiffrée</li>
        <li><strong>Hostinger International Ltd.</strong> (Lituanie, Chypre, Pays-Bas) — hébergement des automatisations n8n</li>
        <li><strong>OpenAI L.L.C.</strong> (États-Unis) — génération des réponses du chatbot IA</li>
        <li><strong>Vercel Inc.</strong> (États-Unis) — hébergement du frontend de l'application</li>
      </ul>

      <h2 style={{ fontSize: 20, fontWeight: 600, marginTop: 32, marginBottom: 12 }}>5. Conservation des données</h2>
      <p>
        Les conversations et métadonnées sont conservées tant que la Page reste connectée au CRM Vario.
        En cas de désabonnement d'une Page, les jetons d'accès sont immédiatement révoqués et supprimés.
        Les conversations et données clients peuvent être supprimées sur demande (voir section 7).
      </p>

      <h2 style={{ fontSize: 20, fontWeight: 600, marginTop: 32, marginBottom: 12 }}>6. Vos droits (RGPD)</h2>
      <p>
        Conformément au RGPD et aux lois tunisiennes sur la protection des données, vous disposez d'un droit
        d'accès, de rectification, d'effacement, de portabilité et d'opposition concernant vos données
        personnelles. Pour exercer ces droits, contactez-nous à l'adresse ci-dessous.
      </p>

      <h2 style={{ fontSize: 20, fontWeight: 600, marginTop: 32, marginBottom: 12 }}>7. Suppression des données</h2>
      <p>
        Pour demander la suppression de vos données, consultez notre page dédiée :{' '}
        <a href="/data-deletion" style={{ color: '#0066cc' }}>https://vario-performance.vercel.app/data-deletion</a>
      </p>

      <h2 style={{ fontSize: 20, fontWeight: 600, marginTop: 32, marginBottom: 12 }}>8. Contact</h2>
      <p>
        Pour toute question concernant cette politique ou vos données :<br />
        Email : <a href="mailto:contact.variomarketing@gmail.com" style={{ color: '#0066cc' }}>contact.variomarketing@gmail.com</a>
      </p>

      <h2 style={{ fontSize: 20, fontWeight: 600, marginTop: 32, marginBottom: 12 }}>9. Modifications</h2>
      <p>
        Vario peut modifier cette politique à tout moment. La date de dernière mise à jour figure en haut
        de cette page. Les modifications majeures seront communiquées aux administrateurs des Pages
        connectées par email.
      </p>

      <p style={{ marginTop: 48, paddingTop: 24, borderTop: '1px solid #e5e5e5', fontSize: 13, color: '#888' }}>
        © Vario — Tous droits réservés.
      </p>
    </div>
  )
}
