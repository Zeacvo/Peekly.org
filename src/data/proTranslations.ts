import type { Language } from '../translations';

export interface ProTranslation {
  badge: string;
  title: string;
  subtitle: string;
  monthlyLabel: string;
  yearlyLabel: string;
  saveBadge: string;
  perMonth: string;
  perYear: string;
  freeTitle: string;
  freePrice: string;
  freeDesc: string;
  freeFeatures: string[];
  freeCta: string;
  proTitle: string;
  proDesc: string;
  proFeatures: string[];
  proCta: string;
  proActiveCta: string;
  proLifetimeLabel: string;
  proExpiresLabel: string;
  checkoutModalTitle: string;
  checkoutModalDesc: string;
  checkoutSignInBtn: string;
  checkoutContactBtn: string;
  closeBtn: string;
  backHome: string;
}

const en: ProTranslation = {
  badge: 'Peekly Pro',
  title: 'Tactical advantage without limits',
  subtitle: 'Cloud player notes, 365-day CS2 analytics, global PRO lobby badges, and custom personalization.',
  monthlyLabel: 'Monthly',
  yearlyLabel: 'Yearly',
  saveBadge: 'Save 37%',
  perMonth: '/ mo',
  perYear: '/ yr',
  freeTitle: 'Free',
  freePrice: '$0',
  freeDesc: 'Essential FACEIT matchroom intelligence and extension sync.',
  freeFeatures: [
    'Public profile card peekly.org/id/:slug',
    'Last 30 matches history & map radar',
    'Basic browser extension sync',
  ],
  freeCta: 'Current baseline',
  proTitle: 'Peekly Pro',
  proDesc: 'Full cloud intelligence, matchroom scouting, and global status.',
  proFeatures: [
    'Unlimited rematch database & cloud player tags/notes',
    'Full 365-day and All-Time CS2 analytics',
    'Global PRO badge & accent frame in matchroom and profile',
    'Custom live wallpapers (MP4/WebM/GIF), match sounds & profile banner',
    'Smart pre-match scout briefing & map veto tactics',
  ],
  proCta: 'Upgrade to Pro',
  proActiveCta: 'Pro is active',
  proLifetimeLabel: 'Lifetime access',
  proExpiresLabel: 'Active until',
  checkoutModalTitle: 'Checkout & Activation',
  checkoutModalDesc: 'Automated Stripe / YooKassa billing is being finalized. Sign in or reach out on Telegram to activate Peekly Pro for your account.',
  checkoutSignInBtn: 'Sign in to account',
  checkoutContactBtn: 'Open Support / Telegram',
  closeBtn: 'Close',
  backHome: 'Back to Home',
};

const ru: ProTranslation = {
  badge: 'Peekly Pro',
  title: 'Тактическое преимущество без ограничений',
  subtitle: 'Облачные заметки на игроков, аналитика CS2 за 365 дней, глобальный бейдж PRO и кастомизация.',
  monthlyLabel: 'Месяц',
  yearlyLabel: 'Год',
  saveBadge: 'Выгода 37%',
  perMonth: '/ мес',
  perYear: '/ год',
  freeTitle: 'Free',
  freePrice: '$0',
  freeDesc: 'Базовый профиль, радар карт и синхронизация с расширением.',
  freeFeatures: [
    'Базовый профиль peekly.org/id/:slug',
    'История и статистика за 30 матчей',
    'Базовая синхронизация с расширением',
  ],
  freeCta: 'Базовый тариф',
  proTitle: 'Peekly Pro',
  proDesc: 'Облачная база заметок, глубокая аналитика и глобальный статус.',
  proFeatures: [
    'Безлимитная база повторных встреч и личные теги/заметки в облаке',
    'Полная аналитика и статистика за 365 дней / All-Time',
    'Глобальный значок PRO и акцентная рамка в лобби и профиле',
    'Живые обои (MP4/WebM/GIF), свои звуки матча и баннер профиля',
    'Умный пре-матч скаут-брифинг и тактика вето',
  ],
  proCta: 'Оформить Peekly Pro',
  proActiveCta: 'Подписка Pro активна',
  proLifetimeLabel: 'Вечный доступ (Lifetime)',
  proExpiresLabel: 'Активна до',
  checkoutModalTitle: 'Оформление Peekly Pro',
  checkoutModalDesc: 'Автоматический платёжный шлюз подключается. Войдите в аккаунт или напишите в поддержку для моментальной активации Pro.',
  checkoutSignInBtn: 'Войти в аккаунт',
  checkoutContactBtn: 'Написать в Telegram',
  closeBtn: 'Закрыть',
  backHome: 'На главную',
};

export const proTranslations: Record<Language, ProTranslation> = {
  en,
  ru,
  uk: { ...ru, title: 'Тактична перевага без обмежень', monthlyLabel: 'Місяць', yearlyLabel: 'Рік', saveBadge: 'Вигода 37%', proCta: 'Оформити Peekly Pro', backHome: 'На головну' },
  pl: { ...en, title: 'Przewaga taktyczna bez limitów', monthlyLabel: 'Miesięcznie', yearlyLabel: 'Rocznie', saveBadge: 'Oszczędź 37%', proCta: 'Przejdź na Pro' },
  de: { ...en, title: 'Taktischer Vorteil ohne Limits', monthlyLabel: 'Monatlich', yearlyLabel: 'Jährlich', saveBadge: '37% sparen', proCta: 'Auf Pro upgraden' },
  fr: { ...en, title: 'Avantage tactique sans limites', monthlyLabel: 'Mensuel', yearlyLabel: 'Annuel', saveBadge: 'Économisez 37%', proCta: 'Passer à Pro' },
  es: { ...en, title: 'Ventaja táctica sin límites', monthlyLabel: 'Mensual', yearlyLabel: 'Anual', saveBadge: 'Ahorra 37%', proCta: 'Mejorar a Pro' },
  pt: { ...en, title: 'Vantagem tática sem limites', monthlyLabel: 'Mensal', yearlyLabel: 'Anual', saveBadge: 'Economize 37%', proCta: 'Assinar Pro' },
  da: { ...en, monthlyLabel: 'Månedlig', yearlyLabel: 'Årlig', saveBadge: 'Spar 37%' },
  sv: { ...en, monthlyLabel: 'Månadsvis', yearlyLabel: 'Årsvis', saveBadge: 'Spara 37%' },
  tr: { ...en, title: 'Sınırsız taktiksel avantaj', monthlyLabel: 'Aylık', yearlyLabel: 'Yıllık', saveBadge: '%37 tasarruf', proCta: "Pro'ya Geç" },
  fi: { ...en, monthlyLabel: 'Kuukausittain', yearlyLabel: 'Vuosittain', saveBadge: 'Säästä 37%' },
  ko: { ...en, monthlyLabel: '월간', yearlyLabel: '연간', saveBadge: '37% 할인' },
  ja: { ...en, monthlyLabel: '月額', yearlyLabel: '年額', saveBadge: '37%お得' },
  ar: { ...en, monthlyLabel: 'شهرياً', yearlyLabel: 'سنوياً', saveBadge: 'وفر 37%' },
  zh: { ...en, title: '无限战术优势', monthlyLabel: '按月', yearlyLabel: '按年', saveBadge: '立省 37%', proCta: '升级至 Pro' },
};
