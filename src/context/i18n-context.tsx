import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

export type Lang = 'fr' | 'ar' | 'en'

const DICT = {
  // Brand / shell
  'app.search':                   { fr: 'Rechercher…',                       ar: 'بحث…',                       en: 'Search…' },

  // Sidebar nav
  'nav.dashboard':                { fr: 'Tableau de bord',                   ar: 'لوحة القيادة',               en: 'Dashboard' },
  'nav.messenger':                { fr: 'Messenger',                         ar: 'ماسنجر',                     en: 'Messenger' },
  'nav.alerts':                   { fr: 'Alertes',                           ar: 'التنبيهات',                  en: 'Alerts' },
  'nav.orders':                   { fr: 'Commandes',                         ar: 'الطلبات',                    en: 'Orders' },
  'nav.map':                      { fr: 'Carte Tunisie',                     ar: 'خريطة تونس',                 en: 'Tunisia map' },
  'nav.customers':                { fr: 'Clients',                           ar: 'العملاء',                    en: 'Customers' },
  'nav.analytics':                { fr: 'Analytique',                        ar: 'التحليلات',                  en: 'Analytics' },
  'nav.inventory':                { fr: 'Inventaire',                        ar: 'المخزون',                    en: 'Inventory' },
  'nav.pages':                    { fr: 'Pages',                             ar: 'الصفحات',                    en: 'Pages' },
  'nav.users':                    { fr: 'Utilisateurs',                      ar: 'المستخدمون',                 en: 'Users' },
  'nav.sandbox':                  { fr: 'Testing chatbot',                   ar: 'اختبار الشاتبوت',             en: 'Testing chatbot' },
  'nav.database':                 { fr: 'Database',                          ar: 'قاعدة البيانات',             en: 'Database' },
  'nav.settings':                 { fr: 'Paramètres',                        ar: 'الإعدادات',                  en: 'Settings' },

  // Sync pill
  'sync.loading':                 { fr: 'Synchronisation…',                  ar: 'مزامنة…',                    en: 'Syncing…' },
  'sync.error':                   { fr: 'Erreur sync',                       ar: 'خطأ في المزامنة',            en: 'Sync error' },
  'sync.supabase':                { fr: 'Supabase',                          ar: 'Supabase',                   en: 'Supabase' },
  'sync.mixed':                   { fr: 'Partiel',                           ar: 'جزئي',                       en: 'Partial' },
  'sync.mock':                    { fr: 'Mode démo',                         ar: 'وضع تجريبي',                 en: 'Demo mode' },
  'sync.lastSync':                { fr: 'Dernière sync',                     ar: 'آخر مزامنة',                 en: 'Last sync' },

  // Common UI
  'common.all':                   { fr: 'Tous',                              ar: 'الكل',                       en: 'All' },
  'common.search':                { fr: 'Rechercher',                        ar: 'بحث',                        en: 'Search' },
  'common.export':                { fr: 'Exporter',                          ar: 'تصدير',                      en: 'Export' },
  'common.refresh':               { fr: 'Rafraîchir',                        ar: 'تحديث',                      en: 'Refresh' },
  'common.cancel':                { fr: 'Annuler',                           ar: 'إلغاء',                      en: 'Cancel' },
  'common.confirm':               { fr: 'Confirmer',                         ar: 'تأكيد',                      en: 'Confirm' },
  'common.continue':              { fr: 'Continuer',                         ar: 'متابعة',                     en: 'Continue' },
  'common.finish':                { fr: 'Terminer',                          ar: 'إنهاء',                      en: 'Finish' },
  'common.open':                  { fr: 'Ouvrir',                            ar: 'فتح',                        en: 'Open' },
  'common.add':                   { fr: 'Ajouter',                           ar: 'إضافة',                      en: 'Add' },
  'common.filters':               { fr: 'Filtres',                           ar: 'فلاتر',                      en: 'Filters' },
  'common.none':                  { fr: 'Aucun',                             ar: 'لا شيء',                     en: 'None' },
  'common.loading':               { fr: 'Chargement…',                       ar: 'جارٍ التحميل…',              en: 'Loading…' },
  'common.noResults':             { fr: 'Aucun résultat.',                   ar: 'لا توجد نتائج.',             en: 'No results.' },

  // Dashboard
  'dash.title':                   { fr: 'Tableau de bord',                   ar: 'لوحة القيادة',               en: 'Dashboard' },
  'dash.subtitle':                { fr: 'Performance de vos chatbots aujourd\'hui', ar: 'أداء روبوتاتك اليوم', en: 'Your chatbots\' performance today' },
  'dash.kpi.confirmed':           { fr: 'Commandes confirmées',              ar: 'الطلبات المؤكدة',            en: 'Confirmed orders' },
  'dash.kpi.conversations':       { fr: 'Conversations',                     ar: 'المحادثات',                  en: 'Conversations' },
  'dash.kpi.activeOrders':        { fr: 'Commandes actives',                 ar: 'الطلبات النشطة',             en: 'Active orders' },
  'dash.kpi.revenue':             { fr: 'Revenu total',                      ar: 'إجمالي الإيرادات',           en: 'Total revenue' },
  'dash.kpi.conversion':          { fr: 'Taux de conversion',                ar: 'معدل التحويل',               en: 'Conversion rate' },
  'dash.kpi.vs7d':                { fr: 'vs 7 jours',                        ar: 'مقابل 7 أيام',               en: 'vs 7 days' },

  // Messenger
  'messenger.title':              { fr: 'Messenger',                         ar: 'ماسنجر',                     en: 'Messenger' },
  'messenger.conversations':      { fr: 'conversations',                     ar: 'محادثات',                    en: 'conversations' },
  'messenger.filter.all':         { fr: 'Toutes',                            ar: 'الكل',                       en: 'All' },
  'messenger.filter.open':        { fr: 'Ouvertes',                          ar: 'مفتوحة',                     en: 'Open' },
  'messenger.filter.escalated':   { fr: 'Escaladées',                        ar: 'مصعدة',                      en: 'Escalated' },
  'messenger.filter.completed':   { fr: 'Terminées',                         ar: 'مكتملة',                     en: 'Completed' },
  'messenger.empty':              { fr: 'Sélectionnez une conversation pour commencer.', ar: 'اختر محادثة للبدء.', en: 'Select a conversation to start.' },
  'messenger.compose':            { fr: 'Écrire un message…',                ar: 'اكتب رسالة…',                en: 'Write a message…' },
  'messenger.takeOver':           { fr: 'Prendre la main',                   ar: 'تولي المحادثة',              en: 'Take over' },
  'messenger.botActive':          { fr: 'Le bot répond automatiquement. Prendre la main pour escalader.', ar: 'الروبوت يرد تلقائياً. تولّ المحادثة للتصعيد.', en: 'The bot is replying automatically. Take over to escalate.' },
  'messenger.info':               { fr: 'Informations',                      ar: 'المعلومات',                  en: 'Information' },
  'messenger.orders':             { fr: 'Commandes',                         ar: 'الطلبات',                    en: 'Orders' },

  // Alerts
  'alerts.title':                 { fr: 'Alertes',                           ar: 'التنبيهات',                  en: 'Alerts' },
  'alerts.subtitle':              { fr: 'Conversations nécessitant une attention humaine.', ar: 'محادثات تتطلب تدخل بشري.', en: 'Conversations requiring human attention.' },
  'alerts.critical':              { fr: 'Critiques',                         ar: 'حرجة',                       en: 'Critical' },
  'alerts.warning':               { fr: 'À surveiller',                      ar: 'للمراقبة',                   en: 'To monitor' },
  'alerts.info':                  { fr: 'Information',                       ar: 'إعلامية',                    en: 'Info' },
  'alerts.queue':                 { fr: 'File d\'attente',                   ar: 'قائمة الانتظار',             en: 'Queue' },
  'alerts.empty':                 { fr: 'Aucune alerte. Tout va bien.',      ar: 'لا توجد تنبيهات. كل شيء على ما يرام.', en: 'No alerts. Everything is fine.' },

  // Orders
  'orders.title':                 { fr: 'Commandes',                         ar: 'الطلبات',                    en: 'Orders' },
  'orders.subtitle':              { fr: 'Pipeline et gestion des commandes.', ar: 'مسار وإدارة الطلبات.',      en: 'Order pipeline and management.' },
  'orders.exportCsv':             { fr: 'Exporter CSV',                      ar: 'تصدير CSV',                  en: 'Export CSV' },
  'orders.kpi.total':             { fr: 'Total',                             ar: 'الإجمالي',                   en: 'Total' },
  'orders.kpi.pending':           { fr: 'En attente',                        ar: 'في الانتظار',                en: 'Pending' },
  'orders.kpi.shipped':           { fr: 'Expédiées',                         ar: 'مشحونة',                     en: 'Shipped' },
  'orders.kpi.delivered':         { fr: 'Livrées',                           ar: 'مسلمة',                      en: 'Delivered' },
  'orders.search':                { fr: 'Rechercher par client, produit, ID, téléphone…', ar: 'ابحث بالعميل، المنتج، المعرف، الهاتف…', en: 'Search by customer, product, ID, phone…' },
  'orders.allPages':              { fr: 'Toutes les pages',                  ar: 'كل الصفحات',                 en: 'All pages' },
  'orders.allStatuses':           { fr: 'Tous les statuts',                  ar: 'كل الحالات',                 en: 'All statuses' },
  'orders.empty':                 { fr: 'Aucune commande ne correspond aux filtres.', ar: 'لا توجد طلبات تطابق الفلاتر.', en: 'No orders match the filters.' },
  'orders.col.client':            { fr: 'Client',                            ar: 'العميل',                     en: 'Customer' },
  'orders.col.product':           { fr: 'Produit',                           ar: 'المنتج',                     en: 'Product' },
  'orders.col.total':             { fr: 'Total',                             ar: 'الإجمالي',                   en: 'Total' },
  'orders.col.page':              { fr: 'Page',                              ar: 'الصفحة',                     en: 'Page' },
  'orders.col.status':            { fr: 'Statut',                            ar: 'الحالة',                     en: 'Status' },
  'orders.col.date':              { fr: 'Date',                              ar: 'التاريخ',                    en: 'Date' },

  // Status labels
  'status.pending':               { fr: 'En attente',                        ar: 'في الانتظار',                en: 'Pending' },
  'status.confirmed':             { fr: 'Confirmée',                         ar: 'مؤكدة',                      en: 'Confirmed' },
  'status.processing':            { fr: 'Traitement',                        ar: 'قيد المعالجة',               en: 'Processing' },
  'status.shipped':               { fr: 'Expédiée',                          ar: 'مشحونة',                     en: 'Shipped' },
  'status.delivered':             { fr: 'Livrée',                            ar: 'مسلمة',                      en: 'Delivered' },
  'status.cancelled':             { fr: 'Annulée',                           ar: 'ملغاة',                      en: 'Cancelled' },

  // Customers
  'customers.title':              { fr: 'Clients',                           ar: 'العملاء',                    en: 'Customers' },
  'customers.subtitle':           { fr: 'Base clients consolidée à partir des commandes.', ar: 'قاعدة عملاء موحدة من الطلبات.', en: 'Customer base consolidated from orders.' },
  'customers.kpi.total':          { fr: 'Clients',                           ar: 'العملاء',                    en: 'Customers' },
  'customers.kpi.vip':            { fr: 'VIP',                               ar: 'VIP',                        en: 'VIP' },
  'customers.kpi.recurring':      { fr: 'Récurrents',                        ar: 'متكررون',                    en: 'Recurring' },
  'customers.kpi.avg':            { fr: 'Panier moyen',                      ar: 'متوسط السلة',                en: 'Avg basket' },
  'customers.seg.vip':            { fr: 'VIP',                               ar: 'VIP',                        en: 'VIP' },
  'customers.seg.recurring':      { fr: 'Récurrent',                         ar: 'متكرر',                      en: 'Recurring' },
  'customers.seg.new':            { fr: 'Nouveau',                           ar: 'جديد',                       en: 'New' },
  'customers.sort.spent':         { fr: 'Tri : dépenses',                    ar: 'ترتيب: الإنفاق',             en: 'Sort: spending' },
  'customers.sort.orders':        { fr: 'Tri : commandes',                   ar: 'ترتيب: الطلبات',             en: 'Sort: orders' },
  'customers.sort.recent':        { fr: 'Tri : récents',                     ar: 'ترتيب: الأحدث',              en: 'Sort: recent' },

  // Inventory
  'inventory.title':              { fr: 'Inventaire',                        ar: 'المخزون',                    en: 'Inventory' },
  'inventory.subtitle':           { fr: 'Catalogue produits connecté au chatbot.', ar: 'كتالوج المنتجات المرتبط بالروبوت.', en: 'Product catalog connected to the chatbot.' },
  'inventory.new':                { fr: 'Nouveau produit',                   ar: 'منتج جديد',                  en: 'New product' },
  'inventory.kpi.products':       { fr: 'Produits',                          ar: 'المنتجات',                   en: 'Products' },
  'inventory.kpi.inStock':        { fr: 'En stock',                          ar: 'متوفر',                      en: 'In stock' },
  'inventory.kpi.avgPrice':       { fr: 'Prix moyen',                        ar: 'متوسط السعر',                en: 'Avg price' },
  'inventory.kpi.categories':     { fr: 'Catégories',                        ar: 'الفئات',                     en: 'Categories' },
  'inventory.outOfStock':         { fr: 'Rupture',                           ar: 'نفد',                        en: 'Out of stock' },
  'inventory.inStock':            { fr: 'En stock',                          ar: 'متوفر',                      en: 'In stock' },

  // Analytics
  'analytics.title':              { fr: 'Analytique',                        ar: 'التحليلات',                  en: 'Analytics' },
  'analytics.subtitle':           { fr: 'Performance détaillée sur les 7 derniers jours.', ar: 'الأداء التفصيلي خلال آخر 7 أيام.', en: 'Detailed performance over the last 7 days.' },

  // Pages
  'pages.title':                  { fr: 'Pages Facebook',                    ar: 'صفحات فيسبوك',               en: 'Facebook pages' },
  'pages.subtitle':               { fr: 'Pages connectées au chatbot via Meta API.', ar: 'الصفحات المرتبطة بالروبوت عبر Meta API.', en: 'Pages connected to the chatbot via Meta API.' },
  'pages.connect':                { fr: 'Connecter une page',                ar: 'ربط صفحة',                   en: 'Connect a page' },

  // Users
  'users.title':                  { fr: 'Utilisateurs',                      ar: 'المستخدمون',                 en: 'Users' },
  'users.subtitle':               { fr: 'Gestion des accès et des rôles de l\'équipe.', ar: 'إدارة الصلاحيات والأدوار للفريق.', en: 'Manage team access and roles.' },
  'users.invite':                 { fr: 'Inviter un utilisateur',            ar: 'دعوة مستخدم',                en: 'Invite a user' },

  // Sandbox
  'sandbox.title':                { fr: 'Testing chatbot',                   ar: 'اختبار الشاتبوت',             en: 'Testing chatbot' },
  'sandbox.subtitle':             { fr: 'Simulateur de conversation pour tester le bot.', ar: 'محاكي محادثة لاختبار الروبوت.', en: 'Conversation simulator to test the bot.' },
  'sandbox.reset':                { fr: 'Réinitialiser',                     ar: 'إعادة الضبط',                en: 'Reset' },

  // Database
  'database.title':               { fr: 'Database',                          ar: 'قاعدة البيانات',             en: 'Database' },
  'database.subtitle':            { fr: 'Tables Supabase en lecture seule.', ar: 'جداول Supabase للقراءة فقط.', en: 'Supabase tables (read-only).' },
  'database.subtitleNoConn':      { fr: 'Supabase non configuré — ajoutez VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY dans .env.', ar: 'Supabase غير مهيأ — أضف VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY في .env.', en: 'Supabase not configured — add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.' },

  // Settings
  'settings.title':               { fr: 'Paramètres',                        ar: 'الإعدادات',                  en: 'Settings' },
  'settings.subtitle':            { fr: 'Préférences de votre espace de travail.', ar: 'تفضيلات مساحة العمل.', en: 'Your workspace preferences.' },
  'settings.tab.appearance':      { fr: 'Apparence',                         ar: 'المظهر',                     en: 'Appearance' },
  'settings.tab.language':        { fr: 'Langue',                            ar: 'اللغة',                      en: 'Language' },
  'settings.tab.webhook':         { fr: 'Webhook',                           ar: 'Webhook',                    en: 'Webhook' },
  'settings.tab.api':             { fr: 'API',                               ar: 'API',                        en: 'API' },
  'settings.theme.light':         { fr: 'Clair',                             ar: 'فاتح',                       en: 'Light' },
  'settings.theme.dark':          { fr: 'Sombre',                            ar: 'داكن',                       en: 'Dark' },
  'settings.theme.system':        { fr: 'Système',                           ar: 'النظام',                     en: 'System' },

  // Map
  'map.title':                    { fr: 'Carte Tunisie',                     ar: 'خريطة تونس',                 en: 'Tunisia map' },
  'map.subtitle':                 { fr: 'Distribution géographique des commandes par gouvernorat.', ar: 'التوزيع الجغرافي للطلبات حسب الولاية.', en: 'Geographic distribution of orders by governorate.' },
} as const

export type TKey = keyof typeof DICT

interface I18nState {
  lang: Lang
  setLang: (l: Lang) => void
  t: (key: TKey) => string
  dir: 'ltr' | 'rtl'
}

const Ctx = createContext<I18nState | null>(null)

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    const saved = localStorage.getItem('vario-lang')
    return saved === 'ar' || saved === 'fr' || saved === 'en' ? saved : 'fr'
  })

  useEffect(() => {
    document.documentElement.setAttribute('lang', lang)
    document.documentElement.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr')
    localStorage.setItem('vario-lang', lang)
  }, [lang])

  const t = (key: TKey) => DICT[key]?.[lang] ?? key

  return (
    <Ctx.Provider value={{ lang, setLang: setLangState, t, dir: lang === 'ar' ? 'rtl' : 'ltr' }}>
      {children}
    </Ctx.Provider>
  )
}

export function useI18n(): I18nState {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useI18n must be used within <LanguageProvider>')
  return ctx
}
