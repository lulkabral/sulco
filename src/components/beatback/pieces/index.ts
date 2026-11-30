// Peças das cenas do Beatback 2026 (etapa 3 do plano): disco, rótulo, capa + disco, braço, halo,
// peças de canto, fundos, vinil prensado com o selo e o título que sobe linha a linha.
import "./pieces.css";

export { Arm, Disc, DiscText, Halo, type TransitionTarget } from "./Disc";
export { Cover, Photo, Sleeve, type CoverArt } from "./Cover";
export { Corner, CornerDots, CornerGrooves, CornerLabel, CornerMatrix, DuotonePhoto, GfLayer, SceneBg, SharpSvgImage, SpinGroup, type AuraSpot } from "./Graphics";
export { FitTitle, Line, ListFooter, ListHeader, Title } from "./Title";
export { PressedVinyl, SealLabel, vinylBitmap, warmVinyl } from "./Vinyl";
