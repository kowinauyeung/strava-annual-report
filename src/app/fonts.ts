import { Big_Shoulders, Zen_Kaku_Gothic_New } from "next/font/google";

export const display = Big_Shoulders({ subsets: ["latin"], weight: ["700", "900"], variable: "--font-display" });

const cjk = Zen_Kaku_Gothic_New({ weight: ["700", "900"], preload: false });

export const FILM_FONT = `${display.style.fontFamily}, ${cjk.style.fontFamily}, sans-serif`;

/** Canvas text doesn't trigger font downloads, so fetch every glyph the film will draw first. */
export async function loadFilmFonts(text: string): Promise<void> {
  const families = [display.style.fontFamily, cjk.style.fontFamily];
  await Promise.allSettled(
    families.flatMap((family) => [700, 900].map((weight) => document.fonts.load(`${weight} 60px ${family}`, `Aa0 ${text}`))),
  );
}
