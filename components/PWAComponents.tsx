import React, { useEffect, useState } from 'react';
import {
  Download,
  WifiOff,
  Share,
  X,
  Smartphone,
  ExternalLink,
  Copy,
  Check,
  MoreVertical,
  Compass,
  Info,
} from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export interface PWAEnvironment {
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  isKakaoTalk: boolean;
  isInAppBrowser: boolean;
  inAppLabel: string;
  isInIframe: boolean;
  install: () => Promise<boolean>;
  getExternalBrowserHref: () => string;
  currentUrl: string;
}

function detectEnvironment() {
  if (typeof window === 'undefined') {
    return {
      isInstalled: false,
      isIOS: false,
      isAndroid: false,
      isKakaoTalk: false,
      isInAppBrowser: false,
      inAppLabel: '',
      isInIframe: false,
      currentUrl: '',
    };
  }

  const ua = window.navigator.userAgent.toLowerCase();
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;

  const isIOS =
    /iphone|ipad|ipod/.test(ua) ||
    (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
  const isAndroid = /android/.test(ua);
  const isKakaoTalk = /kakaotalk/.test(ua);
  const isNaver = /naver/.test(ua);
  const isLine = /\bline\//.test(ua);
  const isInstagram = /instagram/.test(ua);
  const isFacebook = /fbav|fban/.test(ua);
  const isBand = /band/.test(ua);
  const isDaum = /daumapps/.test(ua);

  const isInAppBrowser =
    isKakaoTalk || isNaver || isLine || isInstagram || isFacebook || isBand || isDaum;

  const inAppLabel = isKakaoTalk
    ? '카카오톡'
    : isNaver
    ? '네이버'
    : isLine
    ? '라인'
    : isInstagram
    ? '인스타그램'
    : isFacebook
    ? '페이스북'
    : isBand
    ? '밴드'
    : '인앱';

  let isInIframe = false;
  try {
    isInIframe = window.self !== window.top;
  } catch {
    isInIframe = true;
  }

  return {
    isInstalled: isStandalone,
    isIOS,
    isAndroid,
    isKakaoTalk,
    isInAppBrowser,
    inAppLabel,
    isInIframe,
    currentUrl: window.location.href,
  };
}

export function usePWAInstall(): PWAEnvironment {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [env, setEnv] = useState(() => detectEnvironment());

  useEffect(() => {
    setEnv(detectEnvironment());

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setEnv((prev) => ({ ...prev, isInstalled: true }));
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setEnv((prev) => ({ ...prev, isInstalled: true }));
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  const getExternalBrowserHref = () => {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    if (!url) return '#';
    if (env.isKakaoTalk) {
      return `kakaotalk://web/openExternal?url=${encodeURIComponent(url)}`;
    }
    if (env.isAndroid) {
      const noScheme = url.replace(/^https?:\/\//, '');
      const scheme = url.startsWith('http://') ? 'http' : 'https';
      return `intent://${noScheme}#Intent;scheme=${scheme};package=com.android.chrome;end`;
    }
    return url;
  };

  return {
    isInstallable: !!deferredPrompt,
    ...env,
    install,
    getExternalBrowserHref,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}

const InstallGuideModal: React.FC<{
  env: PWAEnvironment;
  onClose: () => void;
}> = ({ env, onClose }) => {
  const [copied, setCopied] = useState(false);

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(env.currentUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  const externalHref = env.getExternalBrowserHref();

  return (
    <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white p-6 shadow-2xl max-h-[90dvh] overflow-y-auto pb-safe">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-slate-900 text-white">
              <Smartphone className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900">
                {env.isInAppBrowser
                  ? `${env.inAppLabel} 인앱 브라우저 안내`
                  : '보령학사 FM 앱 설치 안내'}
              </h3>
              <p className="text-[11px] font-medium text-slate-500">
                바탕화면 아이콘 생성 및 주소창 없는 전체화면 실행
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-slate-100"
            aria-label="닫기"
          >
            <X className="w-5 h-5 text-slate-400" />
          </button>
        </div>

        {env.isInAppBrowser ? (
          <div className="space-y-4">
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-950 leading-relaxed space-y-2">
              <p className="font-black text-amber-900 flex items-center gap-1.5">
                <Info className="w-4 h-4 text-amber-600 shrink-0" />
                {env.inAppLabel} 내부 브라우저에서는 앱 설치가 제한됩니다
              </p>
              <p>
                플레이스토어 없이 스마트폰 바탕화면에 앱 아이콘을 만들고 전체화면으로 쓰시려면, 먼저{' '}
                <strong>Chrome(안드로이드)</strong> 또는 <strong>Safari(아이폰)</strong>로 이동해 주세요.
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3 text-xs text-slate-700">
              <p className="font-black text-slate-900">외부 브라우저로 여는 방법</p>
              <div className="space-y-2 leading-relaxed">
                <p>
                  1. 화면 우측 상단(또는 하단)의{' '}
                  <MoreVertical className="w-3.5 h-3.5 inline text-slate-900" /> <strong>더보기(⋮)</strong>{' '}
                  또는 <Share className="w-3.5 h-3.5 inline text-blue-600" /> <strong>공유</strong> 버튼을 누르세요.
                </p>
                <p>
                  2. <strong>&ldquo;다른 브라우저로 열기&rdquo;</strong> 또는{' '}
                  <strong>&ldquo;Safari / Chrome으로 열기&rdquo;</strong>를 선택하세요.
                </p>
                <p>
                  3. 열린 브라우저에서 <strong>&ldquo;앱 설치하기&rdquo;</strong> 버튼을 누르면 바탕화면에 앱 아이콘이 추가됩니다.
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <a
                href={externalHref}
                className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-xs font-black text-white hover:bg-blue-700 transition-colors"
              >
                <Compass className="w-4 h-4" />
                외부 브라우저(Chrome/Safari)로 바로 열기
              </a>
              <button
                type="button"
                onClick={handleCopyUrl}
                className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-black text-slate-700 hover:bg-slate-50 transition-colors"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4 text-slate-500" />}
                {copied ? '접속 주소가 복사되었습니다' : '접속 주소 복사하기'}
              </button>
            </div>
          </div>
        ) : env.isIOS ? (
          <div className="space-y-4">
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-700 leading-relaxed space-y-2.5">
              <p>
                1. <strong>Safari</strong> 하단 또는 상단 도구모음의{' '}
                <Share className="w-3.5 h-3.5 inline text-blue-600 mx-0.5" /> <strong>공유</strong> 버튼을 누르세요.
              </p>
              <p>
                2. 아래로 스크롤하여 <strong>&ldquo;홈 화면에 추가&rdquo;</strong>를 선택하세요.
              </p>
              <p>
                3. 우측 상단 <strong>추가</strong>를 누르면 바탕화면에 앱 아이콘이 생성되며, 주소창 없는 전체화면 앱으로 실행됩니다.
              </p>
            </div>
            {env.isInIframe && (
              <a
                href={env.currentUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-xs font-black text-white hover:bg-blue-700 transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
                새 탭(독립 창)에서 열어 설치하기
              </a>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-700 leading-relaxed space-y-2.5">
              <p className="font-black text-slate-900">브라우저별 바로 설치 방법</p>
              <p>
                • <strong>안드로이드 Chrome / 삼성 인터넷</strong>: 우측 상단 <strong>⋮</strong>(또는 하단 <strong>≡</strong>) 메뉴 →{' '}
                <strong>&ldquo;앱 설치&rdquo;</strong> 또는 <strong>&ldquo;홈 화면에 추가&rdquo;</strong>를 누르세요.
              </p>
              <p>
                • <strong>PC Chrome / Edge</strong>: 주소창 우측 끝 <strong>[설치]</strong> 아이콘 또는 메뉴 →{' '}
                <strong>&ldquo;보령학사 FM 설치&rdquo;</strong>를 누르세요.
              </p>
              <p className="text-slate-500">
                설치 후에는 주소창 없이 일반 네이티브 앱처럼 전체화면으로 바로 실행됩니다.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              {env.isInIframe && (
                <a
                  href={env.currentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 min-h-[44px] flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-black text-white hover:bg-blue-700 transition-colors"
                >
                  <ExternalLink className="w-4 h-4" />
                  새 창에서 열기
                </a>
              )}
              <button
                type="button"
                onClick={handleCopyUrl}
                className="flex-1 min-h-[44px] flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-black text-slate-700 hover:bg-slate-50 transition-colors"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4 text-slate-500" />}
                {copied ? '주소 복사됨' : '주소 복사'}
              </button>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full min-h-[44px] rounded-xl bg-slate-900 py-2.5 text-xs font-black text-white hover:bg-slate-800 transition-colors"
        >
          확인
        </button>
      </div>
    </div>
  );
};

export const InAppBrowserBanner: React.FC = () => {
  const env = usePWAInstall();
  const [dismissed, setDismissed] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  if (env.isInstalled || !env.isInAppBrowser || dismissed) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(env.currentUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <>
      <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 sm:p-4 text-slate-900">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs sm:text-sm font-black text-amber-950">
              {env.inAppLabel} 인앱 브라우저로 접속 중입니다
            </p>
            <p className="text-[11px] sm:text-xs font-medium text-amber-900 leading-relaxed">
              우측 상단 <strong>⋮ → 다른 브라우저(크롬/사파리)로 열기</strong> 후 &lsquo;앱 설치하기&rsquo;를 누르면 바탕화면에 앱이 생성됩니다.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-amber-700 hover:bg-amber-100 shrink-0"
            aria-label="안내 닫기"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <a
            href={env.getExternalBrowserHref()}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-black text-white hover:bg-blue-600 transition-colors whitespace-nowrap shrink-0"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            외부 브라우저로 열기
          </a>
          <button
            type="button"
            onClick={() => setShowGuide(true)}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-xs font-black text-amber-900 hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0"
          >
            설치 방법 안내
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? '복사됨' : '주소 복사'}
          </button>
        </div>
      </div>

      {showGuide && <InstallGuideModal env={env} onClose={() => setShowGuide(false)} />}
    </>
  );
};

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const env = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (env.isInstalled) return null;

  const handleClick = async () => {
    if (env.isInAppBrowser) {
      setShowGuide(true);
      return;
    }
    if (env.isInstallable) {
      const accepted = await env.install();
      if (!accepted) {
        return;
      }
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`flex items-center justify-center gap-1.5 rounded-xl font-black transition-colors whitespace-nowrap shrink-0 ${
          env.isInAppBrowser
            ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
            : 'bg-slate-900 text-white hover:bg-blue-600'
        } ${compact ? 'min-h-[40px] px-3 py-2 text-[11px]' : 'w-full min-h-[44px] px-4 py-2.5 text-xs'}`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{env.isInAppBrowser ? '앱 설치 안내' : '앱 설치하기'}</span>
      </button>

      {showGuide && <InstallGuideModal env={env} onClose={() => setShowGuide(false)} />}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 md:bottom-4 left-4 z-[90] flex items-center gap-2 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-black text-white shadow-xl">
      <WifiOff className="w-3.5 h-3.5 animate-pulse" />
      오프라인 모드 — 캐시된 데이터 열람 중
    </div>
  );
};
