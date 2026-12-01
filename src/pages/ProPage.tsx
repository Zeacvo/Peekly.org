import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, Loader2, X } from 'lucide-react';
import type { Language } from '../translations';
import { proTranslations } from '../data/proTranslations';

interface ProPageProps {
  currentLang?: Language;
  onBack?: () => void;
  onOpenLogin?: () => void;
}

interface SubscriptionStatusState {
  isPro: boolean;
  isLifetime: boolean;
  expiresAt: number | null;
}

export const ProPage: React.FC<ProPageProps> = ({
  currentLang = 'en',
  onBack,
  onOpenLogin,
}) => {
  const t = proTranslations[currentLang] || proTranslations.en;
  const [interval, setInterval] = useState<'monthly' | 'yearly'>('yearly');
  const [subStatus, setSubStatus] = useState<SubscriptionStatusState | null>(null);
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [checkoutModalOpen, setCheckoutModalOpen] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [isUnauthenticated, setIsUnauthenticated] = useState(false);

  useEffect(() => {
    fetch('/api/subscription/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.ok) {
          setSubStatus({
            isPro: Boolean(data.isPro),
            isLifetime: Boolean(data.isLifetime),
            expiresAt: data.expiresAt ?? null,
          });
        }
      })
      .catch(() => {});
  }, []);

  const handleCheckout = async () => {
    setIsCheckingOut(true);
    setCheckoutError(null);
    setIsUnauthenticated(false);
    try {
      const res = await fetch('/api/billing/create-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ interval, provider: 'stripe' }),
      });

      if (res.status === 401) {
        setIsUnauthenticated(true);
        setCheckoutModalOpen(true);
        return;
      }

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        configured?: boolean;
        checkoutUrl?: string | null;
        error?: string;
      };

      if (data?.configured && data?.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }

      if (!res.ok && data?.error) {
        setCheckoutError(data.error);
      }
      setCheckoutModalOpen(true);
    } catch {
      setCheckoutModalOpen(true);
    } finally {
      setIsCheckingOut(false);
    }
  };

  const priceDisplay = interval === 'yearly' ? '$29.99' : '$3.99';
  const periodDisplay = interval === 'yearly' ? t.perYear : t.perMonth;

  return (
    <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-20 text-white">
      {onBack && (
        <div className="mb-8">
          <button
            type="button"
            onClick={onBack}
            className="h-10 px-4 text-sm font-semibold border border-[#222228] bg-[#090909] text-white hover:bg-[#FF5500] hover:text-black hover:border-[#FF5500] transition-colors rounded-none inline-flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t.backHome}</span>
          </button>
        </div>
      )}

      {/* Header */}
      <div className="text-center max-w-2xl mx-auto mb-10">
        <span className="inline-block px-3 py-1 bg-[#090909] border border-[#FF5500] text-[#FF5500] text-xs font-mono font-bold mb-4 rounded-none">
          {t.badge}
        </span>
        <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white mb-4">
          {t.title}
        </h1>
        <p className="text-sm sm:text-base text-[#929292] leading-relaxed">
          {t.subtitle}
        </p>

        {/* Billing Cycle Toggle */}
        <div className="inline-flex items-center bg-[#090909] border border-[#222228] p-1 mt-8 rounded-none">
          <button
            type="button"
            onClick={() => setInterval('monthly')}
            className={`px-5 py-2 text-xs sm:text-sm font-semibold transition-colors rounded-none cursor-pointer ${
              interval === 'monthly'
                ? 'bg-[#FFFFFF] text-[#000000]'
                : 'bg-transparent text-[#929292] hover:text-white'
            }`}
          >
            {t.monthlyLabel}
          </button>
          <button
            type="button"
            onClick={() => setInterval('yearly')}
            className={`px-5 py-2 text-xs sm:text-sm font-semibold transition-colors rounded-none cursor-pointer inline-flex items-center gap-2 ${
              interval === 'yearly'
                ? 'bg-[#FFFFFF] text-[#000000]'
                : 'bg-transparent text-[#929292] hover:text-white'
            }`}
          >
            <span>{t.yearlyLabel}</span>
            <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold bg-[#FF5500] text-black rounded-none">
              {t.saveBadge}
            </span>
          </button>
        </div>
      </div>

      {/* Pricing Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
        {/* Free Plan */}
        <div className="bg-[#090909] border border-[#1A1A1F] p-6 sm:p-8 flex flex-col justify-between rounded-none">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xl font-bold text-white">{t.freeTitle}</h2>
            </div>
            <div className="flex items-baseline gap-1.5 mb-3">
              <span className="text-4xl font-bold font-mono text-white">{t.freePrice}</span>
            </div>
            <p className="text-sm text-[#929292] mb-6">{t.freeDesc}</p>

            <ul className="space-y-3 border-t border-[#1A1A1F] pt-6">
              {t.freeFeatures.map((feat, idx) => (
                <li key={idx} className="flex items-start gap-3 text-sm text-[#929292]">
                  <Check className="w-4 h-4 text-white shrink-0 mt-0.5" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-8 pt-6 border-t border-[#1A1A1F]">
            <div className="w-full h-11 flex items-center justify-center border border-[#222228] bg-[#000000] text-xs font-mono text-[#929292] rounded-none">
              {t.freeCta}
            </div>
          </div>
        </div>

        {/* Peekly Pro Plan */}
        <div className="bg-[#090909] border border-[#FF5500] p-6 sm:p-8 flex flex-col justify-between rounded-none relative">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xl font-bold text-white">{t.proTitle}</h2>
              <span className="px-2 py-0.5 bg-[#FF5500] text-black text-[11px] font-mono font-bold rounded-none">
                PRO
              </span>
            </div>
            <div className="flex items-baseline gap-1.5 mb-3">
              <span className="text-4xl font-bold font-mono text-white">{priceDisplay}</span>
              <span className="text-sm font-mono text-[#929292]">{periodDisplay}</span>
            </div>
            <p className="text-sm text-[#929292] mb-6">{t.proDesc}</p>

            <ul className="space-y-3 border-t border-[#1A1A1F] pt-6">
              {t.proFeatures.map((feat, idx) => (
                <li key={idx} className="flex items-start gap-3 text-sm text-white">
                  <Check className="w-4 h-4 text-[#FF5500] shrink-0 mt-0.5" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-8 pt-6 border-t border-[#1A1A1F]">
            {subStatus?.isPro ? (
              <div className="w-full h-11 px-4 flex items-center justify-between border border-[#FF5500] bg-[#000000] text-xs font-mono text-white rounded-none">
                <span className="font-bold text-[#FF5500]">{t.proActiveCta}</span>
                <span className="text-[#929292]">
                  {subStatus.isLifetime
                    ? t.proLifetimeLabel
                    : subStatus.expiresAt
                    ? `${t.proExpiresLabel} ${new Date(subStatus.expiresAt).toLocaleDateString()}`
                    : ''}
                </span>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleCheckout}
                disabled={isCheckingOut}
                className="w-full h-11 bg-[#FFFFFF] text-[#000000] hover:bg-[#FF5500] hover:text-[#000000] font-semibold text-sm transition-colors rounded-none cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {isCheckingOut && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{t.proCta}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Checkout / Activation Modal */}
      {checkoutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#090909] border border-[#222228] p-6 rounded-none">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-white">{t.checkoutModalTitle}</h3>
              <button
                type="button"
                onClick={() => setCheckoutModalOpen(false)}
                className="p-1 text-[#929292] hover:text-white cursor-pointer bg-transparent border-none"
                aria-label={t.closeBtn}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-[#929292] leading-relaxed mb-6">
              {checkoutError || t.checkoutModalDesc}
            </p>

            <div className="flex flex-col gap-2.5">
              {isUnauthenticated && onOpenLogin && (
                <button
                  type="button"
                  onClick={() => {
                    setCheckoutModalOpen(false);
                    onOpenLogin();
                  }}
                  className="w-full h-10 bg-white text-black hover:bg-[#FF5500] font-semibold text-xs transition-colors rounded-none cursor-pointer"
                >
                  {t.checkoutSignInBtn}
                </button>
              )}
              <a
                href="https://t.me/zeacvo"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full h-10 bg-[#000000] border border-[#222228] hover:border-[#FF5500] text-white font-semibold text-xs transition-colors rounded-none flex items-center justify-center no-underline"
              >
                {t.checkoutContactBtn}
              </a>
              <button
                type="button"
                onClick={() => setCheckoutModalOpen(false)}
                className="w-full h-10 bg-transparent border border-[#1A1A1F] text-[#929292] hover:text-white text-xs font-medium transition-colors rounded-none cursor-pointer"
              >
                {t.closeBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
