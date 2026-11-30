import Image from "next/image";

const PHOTOS = ["/brand/hero/reel-1.webp", "/brand/hero/reel-2.webp", "/brand/hero/reel-3.webp"];
const SLOT = 6; // segundos por foto (ciclo de 18s, ver globals.css)

/** A foto some para a esquerda (onde ficam as letras) e para as bordas de cima e de baixo. */
const FADE = {
  maskImage:
    "linear-gradient(to right, transparent 0%, #000 38%), linear-gradient(to bottom, #000 80%, transparent 100%)",
  WebkitMaskImage:
    "linear-gradient(to right, transparent 0%, #000 38%), linear-gradient(to bottom, #000 80%, transparent 100%)",
  maskComposite: "intersect",
  WebkitMaskComposite: "source-in",
} as const;

/**
 * Banner do hero: as fotos ocupam o lado direito da tela inteira (sem moldura) e se alternam
 * devagar; o texto da landing fica por cima, à esquerda. No celular a foto vira o fundo, escurecido.
 * As fotos devem ser sempre de criadoras maiores de 18 anos e com autorização.
 */
export function HeroReel() {
  return (
    <div
      aria-label="Fotos de criadoras da Secretfans"
      role="img"
      className="pointer-events-none absolute inset-y-0 right-0 w-full md:w-[72%]"
    >
      <div className="absolute inset-0 md:[mask-image:none]" style={FADE}>
        {PHOTOS.map((src, i) => (
          <Image
            key={src}
            src={src}
            alt=""
            fill
            priority={i === 0}
            sizes="(min-width: 768px) 72vw, 100vw"
            className="reel-photo object-cover object-[50%_0%]"
            style={{ animationDelay: `${i * SLOT}s` }}
          />
        ))}
      </div>
      {/* no celular o texto fica sobre a foto: escurece para manter a leitura */}
      <div aria-hidden className="absolute inset-0 bg-noite/65 md:bg-transparent" />
      <ul aria-hidden className="absolute right-8 bottom-8 flex w-40 gap-2 md:right-12">
        {PHOTOS.map((src, i) => (
          <li key={src} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/25">
            <span
              className="reel-bar block h-full bg-rosa-neon"
              style={{ animationDelay: `${i * SLOT}s` }}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
