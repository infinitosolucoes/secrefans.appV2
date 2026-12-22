"use client";

import { useEffect, useRef, useState } from "react";

export function SignupCaptcha({ attempt }: { attempt: object }) {
  const container = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const host = container.current!;
    let mounted = true;
    async function load() {
      await import("altcha");
      await import("altcha/i18n/pt-br");
      if (!mounted) return;
      const widget = document.createElement("altcha-widget");
      widget.setAttribute("challenge", "/api/signup-captcha");
      widget.setAttribute("language", "pt-br");
      widget.setAttribute("name", "altcha");
      host.replaceChildren(widget);
    }
    load().catch(() => { if (mounted) setFailed(true); });
    return () => { mounted = false; host.replaceChildren(); };
  }, [attempt]);
  return failed ? <p role="alert">Não foi possível carregar o CAPTCHA. Recarregue a página.</p> : <div ref={container} />;
}
