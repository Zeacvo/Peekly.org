import type { Language } from '../translations';

export interface ProfileStatsTranslation {
  loading: string;
  notFound: string;
  backHome: string;
  accountSettings: string;
  shareProfile: string;
  linkCopied: string;
  verifiedPeekly: string;
  peeklyPro: string;
  nextLevel: string;
  last30: string;
  allTimePro: string;
  winRate: string;
  kdRatio: string;
  adr: string;
  avgKills: string;
  headshots: string;
  matchesWL: string;
  recentForm: string;
  streak: string;
  eloProgression: string;
  mapPoolStats: string;
  sortByMatches: string;
  sortByWinRate: string;
  colMap: string;
  colMatches: string;
  colWinRate: string;
  colKd: string;
  colAdr: string;
  colHs: string;
  matchHistory: string;
  colDate: string;
  colResult: string;
  colElo: string;
  colKda: string;
  frequentTeammates: string;
  together: string;
  noDetailedStats: string;
  noTeammates: string;
}

const en: ProfileStatsTranslation = {
  loading: 'Loading FACEIT CS2 profile...',
  notFound: 'Player not found',
  backHome: 'Back to Home',
  accountSettings: 'Account settings',
  shareProfile: 'Share profile',
  linkCopied: 'Link copied',
  verifiedPeekly: 'Verified Peekly',
  peeklyPro: 'Peekly Pro',
  nextLevel: 'Next level',
  last30: 'Last 30 matches',
  allTimePro: 'All-time (Pro)',
  winRate: 'Win Rate',
  kdRatio: 'K/D Ratio',
  adr: 'ADR',
  avgKills: 'AVG Kills',
  headshots: 'Headshots %',
  matchesWL: 'Matches (W / L)',
  recentForm: 'Recent Form',
  streak: 'Streak',
  eloProgression: 'ELO Progression',
  mapPoolStats: 'Map Pool Statistics',
  sortByMatches: 'By Matches',
  sortByWinRate: 'By Win Rate',
  colMap: 'Map',
  colMatches: 'Matches',
  colWinRate: 'Win Rate',
  colKd: 'K/D',
  colAdr: 'ADR',
  colHs: 'HS%',
  matchHistory: 'Match History',
  colDate: 'Date',
  colResult: 'Result',
  colElo: 'ELO',
  colKda: 'K / D / A',
  frequentTeammates: 'Frequent Teammates',
  together: 'matches',
  noDetailedStats: 'Detailed match history and map breakdown require FACEIT Data API v4 key in environment.',
  noTeammates: 'No frequent teammates found in recent matches.',
};

const ru: ProfileStatsTranslation = {
  loading: 'Загрузка профиля FACEIT CS2...',
  notFound: 'Игрок не найден',
  backHome: 'На главную',
  accountSettings: 'Настройки аккаунта',
  shareProfile: 'Поделиться профилем',
  linkCopied: 'Ссылка скопирована',
  verifiedPeekly: 'Verified Peekly',
  peeklyPro: 'Peekly Pro',
  nextLevel: 'До след. уровня',
  last30: 'Последние 30 матчей',
  allTimePro: 'За всё время (Pro)',
  winRate: 'Винрейт',
  kdRatio: 'K/D Ratio',
  adr: 'ADR',
  avgKills: 'AVG Kills',
  headshots: 'Хедшоты %',
  matchesWL: 'Матчи (W / L)',
  recentForm: 'Текущая форма',
  streak: 'Серия',
  eloProgression: 'Динамика ELO',
  mapPoolStats: 'Эффективность по картам',
  sortByMatches: 'По матчам',
  sortByWinRate: 'По винрейту',
  colMap: 'Карта',
  colMatches: 'Матчи',
  colWinRate: 'Винрейт',
  colKd: 'K/D',
  colAdr: 'ADR',
  colHs: 'HS%',
  matchHistory: 'История матчей',
  colDate: 'Дата',
  colResult: 'Итог',
  colElo: 'ELO',
  colKda: 'K / D / A',
  frequentTeammates: 'Частые напарники',
  together: 'игр вместе',
  noDetailedStats: 'Детальная история матчей и статистика карт появятся после подключения FACEIT_API_KEY в окружении.',
  noTeammates: 'Частые напарники в последних матчах не найдены.',
};

export const profileStatsTranslations: Record<Language, ProfileStatsTranslation> = {
  en,
  ru,
  uk: { ...ru, loading: 'Завантаження профілю FACEIT CS2...', notFound: 'Гравця не знайдено', backHome: 'На головну', accountSettings: 'Налаштування акаунта', shareProfile: 'Поділитися профілем', linkCopied: 'Посилання скопійовано', last30: 'Останні 30 матчів', allTimePro: 'За весь час (Pro)', winRate: 'Вінрейт', matchHistory: 'Історія матчів', frequentTeammates: 'Часті напарники' },
  pl: { ...en, loading: 'Ładowanie profilu FACEIT CS2...', notFound: 'Nie znaleziono gracza', backHome: 'Strona główna', accountSettings: 'Ustawienia konta', shareProfile: 'Udostępnij profil', matchHistory: 'Historia meczów', frequentTeammates: 'Części sojusznicy' },
  de: { ...en, loading: 'FACEIT CS2-Profil wird geladen...', notFound: 'Spieler nicht gefunden', backHome: 'Zur Startseite', accountSettings: 'Kontoeinstellungen', shareProfile: 'Profil teilen', matchHistory: 'Spielverlauf', frequentTeammates: 'Häufige Mitspieler' },
  fr: { ...en, loading: 'Chargement du profil FACEIT CS2...', notFound: 'Joueur introuvable', backHome: "Retour à l'accueil", accountSettings: 'Paramètres du compte', shareProfile: 'Partager le profil', matchHistory: 'Historique des matchs', frequentTeammates: 'Coéquipiers fréquents' },
  es: { ...en, loading: 'Cargando perfil de FACEIT CS2...', notFound: 'Jugador no encontrado', backHome: 'Volver al inicio', accountSettings: 'Ajustes de cuenta', shareProfile: 'Compartir perfil', matchHistory: 'Historial de partidas', frequentTeammates: 'Compañeros frecuentes' },
  pt: { ...en, loading: 'Carregando perfil FACEIT CS2...', notFound: 'Jogador não encontrado', backHome: 'Voltar ao início', accountSettings: 'Configurações da conta', shareProfile: 'Compartilhar perfil', matchHistory: 'Histórico de partidas', frequentTeammates: 'Companheiros frequentes' },
  da: { ...en, backHome: 'Tilbage til forsiden', accountSettings: 'Kontoindstillinger', shareProfile: 'Del profil' },
  sv: { ...en, backHome: 'Tillbaka till startsidan', accountSettings: 'Kontoinställningar', shareProfile: 'Dela profil' },
  tr: { ...en, loading: 'FACEIT CS2 profili yükleniyor...', notFound: 'Oyuncu bulunamadı', backHome: 'Ana Sayfa', accountSettings: 'Hesap ayarları', shareProfile: 'Profili paylaş', matchHistory: 'Maç Geçmişi', frequentTeammates: 'Sık Takım Arkadaşları' },
  fi: { ...en, backHome: 'Takaisin etusivulle', accountSettings: 'Tiliasetukset', shareProfile: 'Jaa profiili' },
  ko: { ...en, loading: 'FACEIT CS2 프로필 로딩 중...', notFound: '플레이어를 찾을 수 없습니다', backHome: '홈으로', accountSettings: '계정 설정', shareProfile: '프로필 공유' },
  ja: { ...en, loading: 'FACEIT CS2 プロフィール読み込み中...', notFound: 'プレイヤーが見つかりません', backHome: 'ホームへ', accountSettings: 'アカウント設定', shareProfile: 'プロフィールを共有' },
  ar: { ...en, notFound: 'اللاعب غير موجود', backHome: 'العودة للرئيسية', accountSettings: 'إعدادات الحساب', shareProfile: 'مشاركة الملف الشخصي' },
  zh: { ...en, loading: '正在加载 FACEIT CS2 资料...', notFound: '未找到玩家', backHome: '返回首页', accountSettings: '账户设置', shareProfile: '分享主页', matchHistory: '比赛记录', frequentTeammates: '常见队友' },
};
