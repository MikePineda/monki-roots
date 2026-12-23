import { namesIn } from './name_table.ts'
import type { NameTable } from './name_table.ts'

/** They lay within one country of today. */
export const POLITIES_WITHIN_ONE_COUNTRY: NameTable = {
  CA: ['Upper Canada|Alto Canadá|Canada West', 'Lower Canada|Bajo Canadá|Canada East', 'Acadia'],
  DE: ['Swabia|Suabia|Schwaben', 'Franconia|Franken', 'Hannover|Hanover'],
  ES: [
    'Castilla|Castile|Castilla la Vieja|Old Castile|Castilla la Nueva|New Castile',
    'Kingdom of León|Reino de León',
    'Crown of Aragon|Corona de Aragón|Kingdom of Aragon|Reino de Aragón',
    'Kingdom of Granada|Reino de Granada',
    'Kingdom of Toledo|Reino de Toledo',
    'Kingdom of Valencia|Reino de Valencia',
    'Kingdom of Córdoba|Reino de Córdoba',
    'Kingdom of Galicia|Reino de Galicia',
  ],
  FR: [
    'Anjou',
    'Armagnac',
    'Artois',
    'Béarn|Bearne',
    'Berry',
    'Blois',
    'Dauphiné|Delfinado',
    'Gascony|Gascuña|Gascogne',
    'Touraine|Turena',
    'Vermandois',
  ],
  GB: [
    'Wessex',
    'Mercia',
    'Northumbria|Northumberland|Nortumbria',
    'East Anglia|Anglia Oriental',
    'Essex',
    'Sussex',
    'Kent',
    'Strathclyde',
    'Gwynedd',
    'Deheubarth',
    'Powys',
  ],
  IT: [
    'Kingdom of Naples|Reino de Nápoles|Regno di Napoli',
    'Kingdom of the Two Sicilies|Reino de las Dos Sicilias|Regno delle Due Sicilie',
    'Papal States|Estados Pontificios',
    'Republic of Venice|República de Venecia',
    'Republic of Genoa|República de Génova',
  ],
  MX: ['Nueva Galicia|New Galicia', 'Nueva Vizcaya|New Biscay', 'Nuevo Santander'],
}

/**
 * They also covered land of other countries, or their borders do not match any,
 * so the country is only the one that holds most of them.
 */
export const POLITIES_ACROSS_COUNTRIES: NameTable = {
  AR: ['Virreinato del Río de la Plata|Viceroyalty of the Río de la Plata|Río de la Plata'],
  BE: ['Flanders|Flandes|Vlaanderen|Flandre|Flandern'],
  CA: ['New France|Nueva Francia|Nouvelle-France'],
  CO: ['Nueva Granada|New Granada', 'Gran Colombia'],
  DE: [
    'Holy Roman Empire|Sacro Imperio Romano Germánico|Sacro Imperio Romano|Sacro Imperio',
    'Heiliges Römisches Reich',
    'Prussia|Prusia|Preußen',
    'German Empire|Imperio Alemán',
  ],
  ES: ['Tarraconensis|Tarraconense|Hispania Tarraconensis', 'Baetica|Bética|Hispania Baetica'],
  ET: ['Abyssinia|Abisinia'],
  FR: [
    'Gallia Narbonensis|Narbonensis|Galia Narbonense',
    'Gallia Lugdunensis|Lugdunensis|Galia Lugdunense',
    'Gallia Aquitania|Galia Aquitania',
    'Neustria',
  ],
  GB: ['Britannia|Roman Britain|Britania'],
  GT: ['Capitanía General de Guatemala|Captaincy General of Guatemala'],
  HU: ['Kingdom of Hungary|Reino de Hungría', 'Pannonia|Panonia'],
  MX: ['Nueva España|New Spain|Virreinato de Nueva España|Virreinato de la Nueva España'],
  PE: ['Virreinato del Perú|Viceroyalty of Peru'],
  PL: [
    'Kingdom of Poland|Reino de Polonia',
    'Polish-Lithuanian Commonwealth|Mancomunidad Polaco-Lituana',
  ],
  PT: ['Lusitania|Hispania Lusitania'],
  RO: ['Dacia'],
  RU: ['Russian Empire|Imperio Ruso', 'Muscovy|Moscovia'],
  TR: [
    'Byzantine Empire|Imperio Bizantino|Byzantium|Bizancio',
    'Ottoman Empire|Imperio Otomano',
    'Anatolia|Asia Minor|Asia Menor',
  ],
  UA: ['Kievan Rus|Kyivan Rus|Rus de Kiev|Kiev Rus|Rus de Kyiv'],
  US: [
    'British Colonial America|British America|Colonial America|América Colonial Británica',
    'Thirteen Colonies|Trece Colonias',
    'New England|Nueva Inglaterra',
  ],
}

/**
 * No single country can stand for these, so they match nothing and a province
 * to their left decides: `Lusitania, Roman Empire`. Only the tests read this.
 */
export const POLITIES_WITHOUT_A_COUNTRY: readonly string[] = [
  'Roman Empire|Imperio Romano|Western Roman Empire|Eastern Roman Empire',
  'Gaul|Galia|Gallia',
  'Hispania',
  'Frankish Empire|Imperio Franco|Kingdom of the Franks|Reino Franco|Francia Media',
  'Carolingian Empire|Imperio Carolingio',
  'Austria-Hungary|Austro-Hungarian Empire|Austrian Empire|Imperio Austrohúngaro|Austria-Hungría',
  'British Empire|Imperio Británico',
  'Spanish Empire|Imperio Español',
  'Soviet Union|USSR|Unión Soviética|URSS',
  'Yugoslavia',
  'Czechoslovakia|Checoslovaquia',
  'Kingdom of Jerusalem|Reino de Jerusalén',
  'Al-Andalus',
]

export interface HistoricPolity {
  countryCode: string
  approximate: boolean
}

/** Folded name → where it lies today. */
export const HISTORIC_POLITIES: ReadonlyMap<string, HistoricPolity> = new Map([
  ...entries(POLITIES_WITHIN_ONE_COUNTRY, false),
  ...entries(POLITIES_ACROSS_COUNTRIES, true),
])

function entries(table: NameTable, approximate: boolean): [string, HistoricPolity][] {
  return namesIn(table).map(({ name, countryCode }) => [name, { countryCode, approximate }])
}
