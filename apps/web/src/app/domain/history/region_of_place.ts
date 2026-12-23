import { foldName } from '../tree/folded_name'
import type { HistoryRegion } from './history_event'

type PlaceRegion = Exclude<HistoryRegion, 'world'>

/**
 * Country codes and the names a place may end with, in Spanish, in English
 * and as the country calls itself. Written without accents, as `foldName` does.
 */
const COUNTRIES: Record<PlaceRegion, { codes: string; names: string }> = {
  iberia: {
    codes: 'ES PT AD GI',
    names:
      'spain,espana,portugal,andorra,castilla,castile,aragon,navarra,navarre,cataluna,catalonia,al andalus',
  },
  americas: {
    codes:
      'MX US CA GT BZ SV HN NI CR PA CU DO HT PR JM CO VE EC PE BO CL AR UY PY BR TT BB BS GY SR',
    names:
      'mexico,estados unidos mexicanos,nueva espana,new spain,estados unidos,estados unidos de america,united states,united states of america,usa,canada,guatemala,belice,belize,el salvador,honduras,nicaragua,costa rica,panama,cuba,republica dominicana,dominican republic,haiti,puerto rico,jamaica,colombia,venezuela,ecuador,peru,bolivia,chile,argentina,uruguay,paraguay,brasil,brazil',
  },
  british_isles: {
    codes: 'GB IE IM JE GG',
    names:
      'united kingdom,reino unido,great britain,gran bretana,england,inglaterra,scotland,escocia,wales,gales,ireland,irlanda,northern ireland,irlanda del norte',
  },
  mediterranean: {
    codes: 'IT GR TR EG IL PS LB SY TN DZ MA LY HR MT CY VA SM',
    names:
      'italy,italia,greece,grecia,turkey,turquia,egypt,egipto,israel,lebanon,libano,syria,siria,tunisia,tunez,algeria,argelia,morocco,marruecos,libya,libia,croatia,croacia,malta,cyprus,chipre,imperio bizantino,byzantine empire',
  },
  europe: {
    codes: 'FR DE NL BE LU CH AT PL CZ SK HU RO BG RU UA BY LT LV EE SE NO DK FI IS SI RS BA',
    names:
      'france,francia,germany,alemania,deutschland,netherlands,paises bajos,holanda,holland,belgium,belgica,luxembourg,luxemburgo,switzerland,suiza,austria,poland,polonia,czech republic,republica checa,slovakia,eslovaquia,hungary,hungria,romania,rumania,bulgaria,russia,rusia,ukraine,ucrania,lithuania,lituania,sweden,suecia,norway,noruega,denmark,dinamarca,finland,finlandia,iceland,islandia,prussia,prusia,holy roman empire,sacro imperio romano germanico',
  },
}

const REGIONS = new Map<string, PlaceRegion>()
for (const [region, { codes, names }] of Object.entries(COUNTRIES)) {
  // Codes keep their capitals, so "CA" is never a name.
  for (const key of [...codes.split(' '), ...names.split(',')]) {
    REGIONS.set(key, region as PlaceRegion)
  }
}

/**
 * The region of a place of birth, from its country code or, because most
 * trees have none, from the country at the end of its name. `null` when
 * neither is known: it never guesses from a town.
 */
export function regionOfPlace(
  countryCode: string | null,
  name: string | null
): HistoryRegion | null {
  if (countryCode !== null && REGIONS.has(countryCode)) return REGIONS.get(countryCode) ?? null
  const country = foldName(name?.split(',').at(-1) ?? '')
  return REGIONS.get(country) ?? null
}
