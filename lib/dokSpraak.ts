/**
 * Informasjonskapselen som husker språket i dokumentasjonen («nb» eller «en»). Ligger her og ikke i
 * SpraakLenke.tsx, fordi en verdi importert fra en "use client"-fil ikke er selve verdien på serveren.
 */
export const DOK_SPRAAK_COOKIE = "dok-lang";
