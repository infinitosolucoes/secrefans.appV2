import Image from "next/image";

const PHOTOS = [
  "/api/imagem/hero/reel-1.webp",
  "/api/imagem/hero/reel-2.webp",
  "/api/imagem/hero/reel-3.webp",
];
const SLOT = 6; // segundos por foto (ciclo de 18s, ver globals.css)

/** Bordas da foto se dissolvem no fundo: nas laterais e embaixo (o topo fica sob o menu). */
const FADE = {
  maskImage:
    "linear-gradient(to right, transparent 0%, #000 16%, #000 84%, transparent 100%), linear-gradient(to bottom, #000 82%, transparent 100%)",
  WebkitMaskImage:
    "linear-gradient(to right, transparent 0%, #000 16%, #000 84%, transparent 100%), linear-gradient(to bottom, #000 82%, transparent 100%)",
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
      className="pointer-events-none absolute inset-0"
    >
      <div className="relative mx-auto h-full max-w-[1240px] px-4 md:px-6">
        {/* brilho rosa atrás da foto, para o espaço ao redor não ficar chapado */}
        <div
          aria-hidden
          className="absolute inset-y-0 right-0 hidden w-[52%] bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--rosa-neon)_26%,transparent),transparent)] md:block"
        />
        <div
          className="absolute inset-0 md:inset-x-auto md:right-6 md:aspect-[4/5] md:w-auto"
          style={FADE}
        >
          {PHOTOS.map((src, i) => (
            <Image
              key={src}
              src={src}
              alt=""
              fill
              unoptimized
              priority={i === 0}
              sizes="(min-width: 768px) 45vw, 100vw"
              className="reel-photo object-cover object-[50%_0%] md:object-contain md:object-[50%_100%]"
              style={{ animationDelay: `${i * SLOT}s` }}
            />
          ))}
        </div>
        {/* no celular o texto fica sobre a foto: escurece para manter a leitura */}
        <div aria-hidden className="absolute inset-0 bg-noite/72 md:hidden" />
        <ul aria-hidden className="absolute right-6 bottom-5 flex w-28 gap-2 md:right-8">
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
    </div>
  );
}
