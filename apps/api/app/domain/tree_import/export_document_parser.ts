import type { Couple, Gender, Person, TreeData } from '@monkiroots/shared'
import { TreeOperationError } from '#domain/tree_operation_error'
import { countDroppedFacts } from '#domain/tree_import/dropped_facts'
import type { DroppedFacts } from '#domain/tree_import/dropped_facts'
import { LifeEventReader } from '#domain/tree_import/life_event_reader'
import { readParentLinks } from '#domain/tree_import/parent_link_reader'
import { assertPersonLimit } from '#domain/tree_import/person_limit'
import { readPersonDetails } from '#domain/tree_import/person_details'
import { readPersonName } from '#domain/tree_import/person_name'
import { PlaceCatalog } from '#domain/tree_import/place_catalog'
import { countSkipped } from '#domain/tree_import/skipped_entries'
import type { SkippedEntries } from '#domain/tree_import/skipped_entries'
import { DEFAULT_PARSE_LIMITS } from '#domain/tree_import/tree_source_parser'
import type { ParsedTreeSource, TreeSourceParser } from '#domain/tree_import/tree_source_parser'
import {
  asList,
  asRecord,
  asReference,
  asText,
  isGedcomxType,
} from '#domain/tree_import/untrusted_value'

const FORMAT = 'gedcomx-fs-export'
const VERSION = 1

/** Reads a `TreeImportDocument`. Malformed entries are counted and left out. */
export class ExportDocumentParser implements TreeSourceParser {
  accepts(document: unknown): boolean {
    return asRecord(document)?.format === FORMAT
  }

  parse(document: unknown, limits = DEFAULT_PARSE_LIMITS): ParsedTreeSource {
    const source = asRecord(document)
    if (source === null || source.format !== FORMAT) {
      throw new TreeOperationError('E_UNKNOWN_DOCUMENT', 'The file is not a tree export document')
    }
    if (source.version !== VERSION) {
      throw new TreeOperationError(
        'E_UNSUPPORTED_DOCUMENT_VERSION',
        `This build reads version ${VERSION} of the export document only`
      )
    }
    const rootPersonId = asText(source.rootPersonId)
    if (
      rootPersonId === null ||
      !Array.isArray(source.persons) ||
      !Array.isArray(source.preferredParents)
    ) {
      throw new TreeOperationError(
        'E_UNKNOWN_DOCUMENT',
        'The export document lacks its root person, its persons or its preferred parents'
      )
    }
    assertPersonLimit(source.persons.length, limits)

    const skipped: SkippedEntries = {}
    const droppedFacts: DroppedFacts = {}
    const places = new PlaceCatalog(asList(source.places), skipped)
    const events = new LifeEventReader(places, skipped)
    const tree: TreeData = {
      name: '',
      rootPersonId,
      persons: readPersons(source.persons, events, skipped, droppedFacts),
      parentLinks: readParentLinks(
        source.preferredParents,
        asList(source.childAndParentsRelationships),
        skipped
      ),
      couples: readCouples(asList(source.relationships), events, skipped),
      places: [],
    }
    // Last: reading the facts may add places.
    tree.places = places.all()
    return {
      format: 'gedcomx_json',
      tree,
      exportedAt: asText(source.exportedAt) ?? '',
      skipped,
      droppedFacts,
      isComplete: source.complete !== false,
    }
  }
}

function readPersons(
  entries: readonly unknown[],
  events: LifeEventReader,
  skipped: SkippedEntries,
  droppedFacts: DroppedFacts
): Person[] {
  const persons = new Map<string, Person>()
  for (const entry of entries) {
    const record = asRecord(entry)
    const id = asText(record?.id)
    const known = id === null ? undefined : persons.get(id)
    if (record === null || id === null || known !== undefined) {
      if (known !== undefined && isLiving(record)) known.living = true
      countSkipped(skipped, 'person')
      continue
    }
    const { Birth: birth, Death: death } = events.read(record.facts, ['Birth', 'Death'])
    countDroppedFacts(asList(record.facts), droppedFacts)
    const name = readPersonName(record)
    persons.set(id, {
      id,
      ...name,
      gender: readGender(record.gender),
      living: isLiving(record),
      birth,
      death,
      sourceCount: Array.isArray(record.sources) ? record.sources.length : null,
      ...readPersonDetails(record, name.displayName),
    })
  }
  return [...persons.values()]
}

/** Only an explicit "no" makes a person deceased: a doubt must not publish anybody. */
function isLiving(record: Record<string, unknown> | null): boolean {
  return record?.living !== false
}

function readGender(value: unknown): Gender {
  const type = asRecord(value)?.type
  if (isGedcomxType(type, 'Male')) return 'male'
  return isGedcomxType(type, 'Female') ? 'female' : 'unknown'
}

function readCouples(
  entries: readonly unknown[],
  events: LifeEventReader,
  skipped: SkippedEntries
): Couple[] {
  const couples: Couple[] = []
  for (const entry of entries) {
    const record = asRecord(entry)
    if (typeof record?.type === 'string' && !isGedcomxType(record.type, 'Couple')) continue
    const person1Id = asReference(record?.person1)
    const person2Id = asReference(record?.person2)
    if (
      typeof record?.type !== 'string' ||
      person1Id === null ||
      person2Id === null ||
      person1Id === person2Id
    ) {
      countSkipped(skipped, 'couple')
      continue
    }
    const { Marriage: marriage } = events.read(record.facts, ['Marriage'])
    couples.push({ person1Id, person2Id, marriage })
  }
  return couples
}
