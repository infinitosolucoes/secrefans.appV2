"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useSyncExternalStore } from "react";

const preferenceKey = "sf_google_analytics";
const preferenceEvent = "sf-google-analytics-change";
type Preference = "accepted" | "rejected" | null;
let currentPreference: Preference = null;

const pageTitles = new Map([
  ["/", "Secretfans"],
  ["/como-comecar", "Como começar · Secretfans"],
  ["/criadores", "Criadores · Secretfans"],
  ["/descobrir", "Descobrir · Secretfans"],
  ["/explorar", "Explorar · Secretfans"],
  ["/novidades", "Novidades · Secretfans"],
]);

type AnalyticsWindow = Window & { dataLayer?: IArguments[]; gtag?: typeof gtag };

const gtag: (...command: unknown[]) => void = function () {
  const browser = window as AnalyticsWindow;
  // eslint-disable-next-line prefer-rest-params -- Match the command format in Google's tag snippet.
  (browser.dataLayer ??= []).push(arguments);
};

function readPreference(): Preference {
  try {
    const value = localStorage.getItem(preferenceKey);
    return value === "accepted" || value === "rejected" ? value : null;
  } catch {
    return currentPreference;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(preferenceEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(preferenceEvent, onChange);
  };
}

const serverPreference = () => undefined;

export function GoogleAnalytics({
  measurementId,
  nonce,
}: {
  measurementId: string;
  nonce: string;
}) {
  const preference = useSyncExternalStore<Preference | undefined>(
    subscribe,
    readPreference,
    serverPreference,
  );
  const pathname = usePathname();
  const pageTitle = pageTitles.get(pathname);
  const onPrivacyPage = pathname === "/privacidade";
  const disableKey = `ga-disable-${measurementId}`;
  const configured = useRef(false);
  const previousPage = useRef("");

  useEffect(() => {
    const enabled = preference === "accepted" && Boolean(pageTitle);
    Reflect.set(window, disableKey, !enabled);
    if (!enabled) {
      previousPage.current = "";
      return;
    }

    const pageLocation = `${window.location.origin}${pathname}`;
    if (pageLocation === previousPage.current) return;
    const pageReferrer =
      previousPage.current || (document.referrer ? new URL(document.referrer).origin : "");
    gtag("set", {
      page_location: pageLocation,
      page_title: pageTitle,
      page_referrer: pageReferrer,
    });

    if (!configured.current) {
      (window as AnalyticsWindow).gtag = gtag;
      gtag("consent", "default", {
        analytics_storage: "granted",
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied",
      });
      gtag("js", new Date());
      gtag("config", measurementId, {
        send_page_view: false,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
      });

      const script = document.createElement("script");
      script.async = true;
      script.nonce = nonce;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
      document.head.append(script);
      configured.current = true;
    }

    gtag("event", "page_view", {
      send_to: measurementId,
      page_location: pageLocation,
      page_title: pageTitle,
      page_referrer: pageReferrer,
    });
    previousPage.current = pageLocation;
  }, [disableKey, measurementId, nonce, pageTitle, pathname, preference]);

  function savePreference(value: Exclude<Preference, null>) {
    if (value === "rejected") Reflect.set(window, disableKey, true);
    currentPreference = value;
    try {
      localStorage.setItem(preferenceKey, value);
    } catch {
      // Keep the preference for this visit if browser storage is unavailable.
    }
    window.dispatchEvent(new Event(preferenceEvent));
  }

  if (preference === undefined || (!onPrivacyPage && (!pageTitle || preference !== null))) {
    return null;
  }

  return (
    <section
      aria-labelledby="analytics-preference-title"
      className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-xl rounded-xl border border-ink-muted bg-surface-alt p-4 text-ink shadow-xl"
    >
      <h2 id="analytics-preference-title" className="type-heading">
        Cookies de análise
      </h2>
      <p className="type-body mt-1 text-ink-muted">
        Usamos o Google Analytics para medir visitas a páginas públicas. Você pode mudar sua escolha
        na{" "}
        {onPrivacyPage ? (
          "Política de Privacidade."
        ) : (
          <Link href="/privacidade" className="underline">
            Política de Privacidade.
          </Link>
        )}
      </p>
      {onPrivacyPage && preference && (
        <p className="type-label mt-2" role="status">
          {preference === "accepted"
            ? "Cookies de análise ativados"
            : "Cookies de análise desativados"}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          className="rounded-md border border-ink-muted px-3 py-2"
          onClick={() => savePreference("rejected")}
        >
          Recusar
        </button>
        <button
          type="button"
          className="rounded-md border border-ink-muted px-3 py-2"
          onClick={() => savePreference("accepted")}
        >
          Aceitar
        </button>
      </div>
    </section>
  );
}
