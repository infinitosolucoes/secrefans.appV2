import Image from "next/image";
import Link from "next/link";

/**
 * Logo oficial Rebrand 2026 (coração-cadeado). Arquivos raster copiados do design system;
 * pedir ao designer o vetor SVG para tamanhos grandes. Sempre sobre fundo escuro.
 */
export function Logo({
  variant = "horizontal",
  href = "/",
}: {
  variant?: "horizontal" | "symbol" | "responsive";
  href?: string;
}) {
  const img =
    variant === "symbol" ? (
      <Image
        src="/brand/simbolo-coracao-cadeado.png"
        alt="Secretfans"
        width={36}
        height={40}
        priority
      />
    ) : (
      <Image
        src="/brand/logo-cadeado-horizontal.png"
        alt="Secretfans"
        width={160}
        height={44}
        priority
        className="h-9 w-auto max-[360px]:h-7 claro:h-7"
      />
    );
  return (
    <Link
      href={href}
      className="inline-flex shrink-0 items-center rounded-md claro:bg-noite claro:px-2 claro:py-1"
      aria-label="Secretfans, página inicial"
    >
      {variant === "responsive" ? (
        <picture className="max-[480px]:w-8 max-[480px]:[&_img]:w-full max-[480px]:[&_img]:object-contain">
          <source media="(max-width: 479px)" srcSet="/brand/simbolo-coracao-cadeado.png" />
          {img}
        </picture>
      ) : (
        img
      )}
    </Link>
  );
}
