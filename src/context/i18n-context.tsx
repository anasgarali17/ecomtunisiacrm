import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

export type Lang = 'fr' | 'ar'

const DICT = {
  // Brand / shell
  'app.search':                   { fr: 'Rechercher…',                       ar: 'بحث…' },

  // Sidebar nav
  'nav.dashboard':                { fr: 'Tableau de bord',                   ar: 'لوحة القيادة' },
  'nav.messenger':                { fr: 'Messenger',                         ar: 'ماسنجر' },
  'nav.alerts':                   { fr: 'Alertes',                           ar: 'التنبيهات' },
  'nav.orders':                   { fr: 'Commandes',                         ar: 'الطلبات' },
  'nav.map':                      { fr: 'Carte Tunisie',                     ar: 'خريطة تونس' },
  'nav.customers':                { fr: 'Clients',                           ar: 'العملاء' },
  'nav.analytics':                { fr: 'Analytique',                        ar: 'التحليلات' },
  'nav.inventory':                { fr: 'Inventaire',                        ar: 'المخزون' },
  'nav.pages':                    { fr: 'Pages',                             ar: 'الصفحات' },
  'nav.users':                    { fr: 'Utilisateurs',                      ar: 'المستخدمون' },
  'nav.sandbox':                  { fr: 'Bac à sable',                       ar: 'المختبر' },
  'nav.database':                 { fr: 'Database',                          ar: 'قاعدة البيانات' },
  'nav.settings':                 { fr: 'Paramètres',                        ar: 'الإعدادات' },

  // Sync pill
  'sync.loading':                 { fr: 'Synchronisation…',                  ar: 'مزامنة…' },
  'sync.error':                   { fr: 'Erreur sync',                       ar: 'خطأ في المزامنة' },
  'sync.supabase':                { fr: 'Supabase',                          ar: 'Supabase' },
  'sync.mixed':                   { fr: 'Partiel',                           ar: 'جزئي' },
  'sync.mock':                    { fr: 'Mode démo',                         ar: 'وضع تجريبي' },
  'sync.lastSync':                { fr: 'Dernière sync',                     ar: 'آخر مزامنة' },

  // Common UI
  'common.all':                   { fr: 'Tous',                              ar: 'الكل' },
  'common.search':                { fr: 'Rechercher',                        ar: 'بحث' },
  'common.export':                { fr: 'Exporter',                          ar: 'تصدير' },
  'common.refresh':               { fr: 'Rafraîchir',                        ar: 'تحديث' },
  'common.cancel':                { fr: 'Annuler',                           ar: 'إلغاء' },
  'common.confirm':               { fr: 'Confirmer',                         ar: 'تأكيد' },
  'common.continue':              { fr: 'Continuer',                         ar: 'متابعة' },
  'common.finish':                { fr: 'Terminer',                          ar: 'إنهاء' },
  'common.open':                  { fr: 'Ouvrir',                            ar: 'فتح' },
  'common.add':                   { fr: 'Ajouter',                           ar: 'إضافة' },
  'common.filters':               { fr: 'Filtres',                           ar: 'فلاتر' },
  'common.none':                  { fr: 'Aucun',                             ar: 'لا شيء' },
  'common.loading':               { fr: 'Chargement…',                       ar: 'جارٍ التحميل…' },
  'common.noResults':             { fr: 'Aucun résultat.',                   ar: 'لا توجد نتائج.' },

  // Dashboard
  'dash.title':                   { fr: 'Tableau de bord',                   ar: 'لوحة القيادة' },
  'dash.subtitle':                { fr: 'Performance de vos chatbots aujourd\'hui', ar: 'أداء روبوتاتك اليوم' },
  'dash.kpi.confirmed':           { fr: 'Commandes confirmées',              ar: 'الطلبات المؤكدة' },
  'dash.kpi.conversations':       { fr: 'Conversations',                     ar: 'المحادثات' },
  'dash.kpi.activeOrders':        { fr: 'Commandes actives',                 ar: 'الطلبات النشطة' },
  'dash.kpi.revenue':             { fr: 'Revenu total',                      ar: 'إجمالي الإيرادات' },
  'dash.kpi.conversion':          { fr: 'Taux de conversion',                ar: 'معدل التحويل' },
  'dash.kpi.vs7d':                { fr: 'vs 7 jours',                        ar: 'مقابل 7 أيام' },

  // Messenger
  'messenger.title':              { fr: 'Messenger',                         ar: 'ماسنجر' },
  'messenger.conversations':      { fr: 'conversations',                     ar: 'محادثات' },
  'messenger.filter.all':         { fr: 'Toutes',                            ar: 'الكل' },
  'messenger.filter.open':        { fr: 'Ouvertes',                          ar: 'مفتوحة' },
  'messenger.filter.escalated':   { fr: 'Escaladées',                        ar: 'مصعدة' },
  'messenger.filter.completed':   { fr: 'Terminées',                         ar: 'مكتملة' },
  'messenger.empty':              { fr: 'Sélectionnez une conversation pour commencer.', ar: 'اختر محادثة للبدء.' },
  'messenger.compose':            { fr: 'Écrire un message…',                ar: 'اكتب رسالة…' },
  'messenger.takeOver':           { fr: 'Prendre la main',                   ar: 'تولي المحادثة' },
  'messenger.botActive':          { fr: 'Le bot répond automatiquement. Prendre la main pour escalader.', ar: 'الروبوت يرد تلقائياً. تولّ المحادثة للتصعيد.' },
  'messenger.info':               { fr: 'Informations',                      ar: 'المعلومات' },
  'messenger.orders':             { fr: 'Commandes',                         ar: 'الطلبات' },

  // Alerts
  'alerts.title':                 { fr: 'Alertes',                           ar: 'التنبيهات' },
  'alerts.subtitle':              { fr: 'Conversations nécessitant une attention humaine.', ar: 'محادثات تتطلب تدخل بشري.' },
  'alerts.critical':              { fr: 'Critiques',                         ar: 'حرجة' },
  'alerts.warning':               { fr: 'À surveiller',                      ar: 'للمراقبة' },
  'alerts.info':                  { fr: 'Information',                       ar: 'إعلامية' },
  'alerts.queue':                 { fr: 'File d\'attente',                   ar: 'قائمة الانتظار' },
  'alerts.empty':                 { fr: 'Aucune alerte. Tout va bien.',      ar: 'لا توجد تنبيهات. كل شيء على ما يرام.' },

  // Orders
  'orders.title':                 { fr: 'Commandes',                         ar: 'الطلبات' },
  'orders.subtitle':              { fr: 'Pipeline et gestion des commandes.', ar: 'مسار وإدارة الطلبات.' },
  'orders.exportCsv':             { fr: 'Exporter CSV',                      ar: 'تصدير CSV' },
  'orders.kpi.total':             { fr: 'Total',                             ar: 'الإجمالي' },
  'orders.kpi.pending':           { fr: 'En attente',                        ar: 'في الانتظار' },
  'orders.kpi.shipped':           { fr: 'Expédiées',                         ar: 'مشحونة' },
  'orders.kpi.delivered':         { fr: 'Livrées',                           ar: 'مسلمة' },
  'orders.search':                { fr: 'Rechercher par client, produit, ID, téléphone…', ar: 'ابحث بالعميل، المنتج، المعرف، الهاتف…' },
  'orders.allPages':              { fr: 'Toutes les pages',                  ar: 'كل الصفحات' },
  'orders.allStatuses':           { fr: 'Tous les statuts',                  ar: 'كل الحالات' },
  'orders.empty':                 { fr: 'Aucune commande ne correspond aux filtres.', ar: 'لا توجد طلبات تطابق الفلاتر.' },
  'orders.col.client':            { fr: 'Client',                            ar: 'العميل' },
  'orders.col.product':           { fr: 'Produit',                           ar: 'المنتج' },
  'orders.col.total':             { fr: 'Total',                             ar: 'الإجمالي' },
  'orders.col.page':              { fr: 'Page',                              ar: 'الصفحة' },
  'orders.col.status':            { fr: 'Statut',                            ar: 'الحالة' },
  'orders.col.date':              { fr: 'Date',                              ar: 'التاريخ' },

  // Status labels
  'status.pending':               { fr: 'En attente',                        ar: 'في الانتظار' },
  'status.confirmed':             { fr: 'Confirmée',                         ar: 'مؤكدة' },
  'status.processing':            { fr: 'Traitement',                        ar: 'قيد المعالجة' },
  'status.shipped':               { fr: 'Expédiée',                          ar: 'مشحونة' },
  'status.delivered':             { fr: 'Livrée',                            ar: 'مسلمة' },
  'status.cancelled':             { fr: 'Annulée',                           ar: 'ملغاة' },

  // Customers
  'customers.title':              { fr: 'Clients',                           ar: 'العملاء' },
  'customers.subtitle':           { fr: 'Base clients consolidée à partir des commandes.', ar: 'قاعدة عملاء موحدة من الطلبات.' },
  'customers.kpi.total':          { fr: 'Clients',                           ar: 'العملاء' },
  'customers.kpi.vip':            { fr: 'VIP',                               ar: 'VIP' },
  'customers.kpi.recurring':      { fr: 'Récurrents',                        ar: 'متكررون' },
  'customers.kpi.avg':            { fr: 'Panier moyen',                      ar: 'متوسط السلة' },
  'customers.seg.vip':            { fr: 'VIP',                               ar: 'VIP' },
  'customers.seg.recurring':      { fr: 'Récurrent',                         ar: 'متكرر' },
  'customers.seg.new':            { fr: 'Nouveau',                           ar: 'جديد' },
  'customers.sort.spent':         { fr: 'Tri : dépenses',                    ar: 'ترتيب: الإنفاق' },
  'customers.sort.orders':        { fr: 'Tri : commandes',                   ar: 'ترتيب: الطلبات' },
  'customers.sort.recent':        { fr: 'Tri : récents',                     ar: 'ترتيب: الأحدث' },

  // Inventory
  'inventory.title':              { fr: 'Inventaire',                        ar: 'المخزون' },
  'inventory.subtitle':           { fr: 'Catalogue produits connecté au chatbot.', ar: 'كتالوج المنتجات المرتبط بالروبوت.' },
  'inventory.new':                { fr: 'Nouveau produit',                   ar: 'منتج جديد' },
  'inventory.kpi.products':       { fr: 'Produits',                          ar: 'المنتجات' },
  'inventory.kpi.inStock':        { fr: 'En stock',                          ar: 'متوفر' },
  'inventory.kpi.avgPrice':       { fr: 'Prix moyen',                        ar: 'متوسط السعر' },
  'inventory.kpi.categories':     { fr: 'Catégories',                        ar: 'الفئات' },
  'inventory.outOfStock':         { fr: 'Rupture',                           ar: 'نفد' },
  'inventory.inStock':            { fr: 'En stock',                          ar: 'متوفر' },

  // Analytics
  'analytics.title':              { fr: 'Analytique',                        ar: 'التحليلات' },
  'analytics.subtitle':           { fr: 'Performance détaillée sur les 7 derniers jours.', ar: 'الأداء التفصيلي خلال آخر 7 أيام.' },

  // Pages
  'pages.title':                  { fr: 'Pages Facebook',                    ar: 'صفحات فيسبوك' },
  'pages.subtitle':               { fr: 'Pages connectées au chatbot via Meta API.', ar: 'الصفحات المرتبطة بالروبوت عبر Meta API.' },
  'pages.connect':                { fr: 'Connecter une page',                ar: 'ربط صفحة' },

  // Users
  'users.title':                  { fr: 'Utilisateurs',                      ar: 'المستخدمون' },
  'users.subtitle':               { fr: 'Gestion des accès et des rôles de l\'équipe.', ar: 'إدارة الصلاحيات والأدوار للفريق.' },
  'users.invite':                 { fr: 'Inviter un utilisateur',            ar: 'دعوة مستخدم' },

  // Sandbox
  'sandbox.title':                { fr: 'Bac à sable',                       ar: 'المختبر' },
  'sandbox.subtitle':             { fr: 'Simulateur de conversation pour tester le bot.', ar: 'محاكي محادثة لاختبار الروبوت.' },
  'sandbox.reset':                { fr: 'Réinitialiser',                     ar: 'إعادة الضبط' },

  // Database
  'database.title':               { fr: 'Database',                          ar: 'قاعدة البيانات' },
  'database.subtitle':            { fr: 'Tables Supabase en lecture seule.', ar: 'جداول Supabase للقراءة فقط.' },
  'database.subtitleNoConn':      { fr: 'Supabase non configuré — ajoutez VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY dans .env.', ar: 'Supabase غير مهيأ — أضف VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY في .env.' },

  // Settings
  'settings.title':               { fr: 'Paramètres',                        ar: 'الإعدادات' },
  'settings.subtitle':            { fr: 'Préférences de votre espace de travail.', ar: 'تفضيلات مساحة العمل.' },
  'settings.tab.appearance':      { fr: 'Apparence',                         ar: 'المظهر' },
  'settings.tab.language':        { fr: 'Langue',                            ar: 'اللغة' },
  'settings.tab.webhook':         { fr: 'Webhook',                           ar: 'Webhook' },
  'settings.tab.api':             { fr: 'API',                               ar: 'API' },
  'settings.theme.light':         { fr: 'Clair',                             ar: 'فاتح' },
  'settings.theme.dark':          { fr: 'Sombre',                            ar: 'داكن' },
  'settings.theme.system':        { fr: 'Système',                           ar: 'النظام' },

  // Map
  'map.title':                    { fr: 'Carte Tunisie',                     ar: 'خريطة تونس' },
  'map.subtitle':                 { fr: 'Distribution géographique des commandes par gouvernorat.', ar: 'التوزيع الجغرافي للطلبات حسب الولاية.' },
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
    return saved === 'ar' || saved === 'fr' ? saved : 'fr'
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
