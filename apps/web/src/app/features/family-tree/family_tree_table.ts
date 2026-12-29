import { deviceOnlyKind } from '../../domain/tree/device_only_person'
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  Injector,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  output,
  untracked,
} from '@angular/core'
import { RouterLink } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import type { FamilyTree, FamilyTreePerson } from '../../core/tree/tree_view_models'
import { personPath } from '../../domain/address/person_path'
import { placeAlong } from '../../domain/family_tree/tree_opening'
import type { FamilyTreePlace } from '../../domain/family_tree/family_tree'
import { rowFace } from '../../layouts/people/row_face'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtIconComponent } from '../../shared/ui/icon/icon.component'
import { RtTableComponent } from '../../shared/ui/table/table.component'
import { RtTableGroupComponent } from '../../shared/ui/table/table-group.component'
import { RtTablePersonComponent } from '../../shared/ui/table/table-person.component'
import { RtTableYearsComponent } from '../../shared/ui/table/table-years.component'
import { besideId, FamilyTreeTexts, markId } from './family_tree_texts'
import { isSaidToLive } from '../../domain/tree/said_to_live'

/** Rows that the page holds, one part after another: a tree that grew has thousands. */
const ROWS_AT_ONCE = 300

/** The headings of the generations that have a name of their own. */
const NAMED_GENERATIONS = 7

interface Row {
  id: string
  person: FamilyTreePerson | null
  /** Of a gap or of an edge. */
  text: string
  /** The place to open for the next step along the line. */
  opens: string | null
  /** Where else the same person is: the id of another row, or of a place that is not open. */
  elsewhere: string | null
  /** What the way there says. */
  way: string
  isReference: boolean
}

/**
 * The drawing in rows: the focus, partners, children, and generation by generation, with the
 * places that only refer to somebody. The page holds one part of the rows at a time.
 */
@Component({
  selector: 'app-family-tree-table',
  imports: [
    RouterLink,
    RtButtonComponent,
    RtIconComponent,
    RtTableComponent,
    RtTableGroupComponent,
    RtTablePersonComponent,
    RtTableYearsComponent,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (first() > 0) {
      <button
        rt-button
        type="button"
        variant="text"
        data-testid="familyTree.earlierRows"
        (click)="showEarlier()"
      >
        {{ texts.rowsBefore(before() + 1) }}
      </button>
    }
    <table
      rt-table
      data-testid="familyTree.table"
      [attr.aria-label]="'familyTree.tableLabel' | transloco"
    >
      <thead>
        <tr>
          <th scope="col">{{ 'fan.nameColumn' | transloco }}</th>
          <th scope="col">{{ 'fan.yearsColumn' | transloco }}</th>
          <th scope="col">{{ 'familyTree.treeColumn' | transloco }}</th>
        </tr>
      </thead>
      @for (group of shown(); track group.id) {
        <tbody>
          <tr rt-table-group [columns]="3" [heading]="group.heading"></tr>
          @for (row of group.rows; track row.id) {
            <tr data-testid="familyTree.row" [attr.data-place]="row.id">
              @if (row.person; as person) {
                <th scope="row">
                  <a
                    rt-table-person
                    [routerLink]="link(person)"
                    [name]="texts.name(person)"
                    [face]="face(person)"
                    [detail]="detail(person)"
                    [legendary]="person.reliability === 'legendary'"
                  ></a>
                  @if (row.elsewhere; as elsewhere) {
                    <button
                      rt-button
                      type="button"
                      variant="text"
                      data-testid="familyTree.elsewhere"
                      [attr.aria-label]="
                        (row.isReference ? ('familyTree.reference' | transloco) : row.way) +
                        ': ' +
                        texts.name(person)
                      "
                      (click)="goTo(elsewhere)"
                    >
                      {{ row.way }}
                    </button>
                  }
                  @if (person.otherParents > 0 && !row.isReference) {
                    <button
                      rt-button
                      type="button"
                      variant="text"
                      data-testid="familyTree.otherParents"
                      [attr.aria-label]="
                        ('familyTree.otherParents' | transloco) + ': ' + texts.name(person)
                      "
                      (click)="parents.emit(person)"
                    >
                      {{ 'familyTree.otherParents' | transloco }}
                    </button>
                  }
                </th>
                <td rt-table-years [years]="years(person)"></td>
                <td>
                  @if (person.id !== focus().id && startsATree(person)) {
                    <button
                      rt-button
                      type="button"
                      variant="icon"
                      data-testid="familyTree.from"
                      (click)="refocus.emit(person.id)"
                    >
                      <rt-icon
                        name="target"
                        [label]="'familyTree.fromPerson' | transloco: { name: texts.name(person) }"
                      />
                    </button>
                  }
                </td>
              } @else {
                <td colspan="3">
                  @if (row.opens; as place) {
                    <button
                      rt-button
                      type="button"
                      variant="text"
                      data-testid="familyTree.open"
                      (click)="openBranch.emit(place)"
                    >
                      {{ row.text }}
                    </button>
                  } @else {
                    {{ row.text }}
                  }
                </td>
              }
            </tr>
          }
        </tbody>
      }
    </table>
    @if (all() > end()) {
      <button
        rt-button
        type="button"
        variant="text"
        data-testid="familyTree.moreRows"
        (click)="showMore()"
      >
        {{ texts.rowsLeft(end(), all()) }}
      </button>
    }
  `,
})
export class FamilyTreeTable {
  protected readonly texts = inject(FamilyTreeTexts)
  protected readonly face = rowFace()
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement

  private readonly injector = inject(Injector)

  readonly tree = input.required<FamilyTree>()
  readonly slug = input.required<string>()
  readonly refocus = output<string>()
  /** The number of the place whose parents are asked for. */
  readonly openBranch = output<string>()
  readonly parents = output<FamilyTreePerson>()
  /** The place where somebody is drawn, which is not open: it is wanted now. */
  readonly travel = output<string>()

  protected readonly focus = computed(() => this.tree().persons[this.tree().slots[0].person])

  /** A relative who is not in the tree is nobody to draw one from: "you" are, as its viewer. */
  protected startsATree({ id }: FamilyTreePerson): boolean {
    return deviceOnlyKind(id) !== 'between'
  }

  protected readonly groups = computed(() => {
    const { slots, partners, children, persons } = this.tree()
    const rows = new Map<string, string[]>()
    const row = (id: string, person: number, place?: FamilyTreePlace): Row => {
      const key = persons[person]?.id
      if (key !== undefined) {
        const ids = rows.get(key)
        if (ids === undefined) rows.set(key, [id])
        else ids.push(id)
      }
      const isReference = place?.kind === 'reference'
      return {
        ...{ id, person: persons[person] ?? null, isReference },
        elsewhere: place?.home ?? null,
        way: isReference ? this.texts.key('familyTree.referenceRow') : '',
        text: place && person < 0 ? this.texts.gapOf(this.tree(), place) : '',
        opens:
          place?.kind === 'more'
            ? placeAlong(place.number, persons[slots[place.child].person].climb)
            : null,
      }
    }
    const generations: { id: string; heading: string; rows: Row[] }[] = []
    for (const place of slots) {
      // Not a gap of the tree: there is no row to say that somebody is unknown.
      if (place.kind === 'outside') continue
      const at = place.generation
      generations[at] ??= { id: `g${at}`, heading: this.heading(at), rows: [] }
      generations[at].rows.push(row(markId(place), place.person, place))
    }
    const [centre, ...above] = generations
    const groups = [
      centre,
      {
        ...{ id: 'partners', heading: this.texts.key('familyTree.partners') },
        rows: partners.map(({ person }) => row(besideId('p', persons, person), person)),
      },
      {
        ...{ id: 'children', heading: this.texts.key('familyTree.children') },
        rows: children.map(({ person }) => row(besideId('c', persons, person), person)),
      },
      ...above,
    ].filter((group) => group.rows.length > 0)
    for (const one of groups.flatMap((group) => group.rows)) {
      const ids = (one.person && rows.get(one.person.id)) ?? []
      if (ids.length < 2 || one.isReference) continue
      one.elsewhere = ids[(ids.indexOf(one.id) + 1) % ids.length]
      one.way = this.texts.elsewhere(ids.length - 1)
    }
    return groups
  })

  private readonly rows = computed(() => this.groups().flatMap(({ rows }) => rows))
  protected readonly all = computed(() => this.rows().length)
  /** Of the part that the page holds. It starts again with another tree. */
  protected readonly first = linkedSignal({ source: () => this.tree(), computation: () => 0 })
  protected readonly end = computed(() => Math.min(this.all(), this.first() + ROWS_AT_ONCE))
  protected readonly before = computed(() => Math.max(0, this.first() - ROWS_AT_ONCE))
  protected readonly shown = computed(() => {
    const [first, end] = [this.first(), this.end()]
    let at = 0
    return this.groups().flatMap((group) => {
      const from = at
      at += group.rows.length
      const rows = group.rows.slice(Math.max(0, first - from), Math.max(0, end - from))
      return rows.length === 0 ? [] : [{ ...group, rows }]
    })
  })
  /** On its way: the row to go to once its place is open. */
  private due: string | null = null

  constructor() {
    effect(() => {
      const rows = this.rows()
      untracked(() => {
        const due = this.due
        this.due = null
        if (due !== null && rows.some(({ id }) => id === due)) this.goTo(due)
      })
    })
  }

  protected showMore(): void {
    this.first.set(this.end())
    this.focusRow(this.rows()[this.first()].id)
  }

  protected showEarlier(): void {
    this.first.set(this.before())
    this.focusRow(this.rows()[this.first()].id)
  }

  protected link(person: FamilyTreePerson): string | null {
    return personPath(this.slug(), person.id)
  }

  protected detail(person: FamilyTreePerson): string {
    return [
      this.texts.kinship(person),
      ...(person.reliability === 'legendary' ? [this.texts.key('person.legendary')] : []),
    ].join(' · ')
  }

  protected years(person: FamilyTreePerson): string {
    return (
      this.texts.years(person) ?? (isSaidToLive(person) ? this.texts.key('fan.livingYears') : '')
    )
  }

  protected goTo(id: string): void {
    const at = this.rows().findIndex((row) => row.id === id)
    if (at < 0) {
      this.due = id
      return this.travel.emit(id)
    }
    if (at < this.first() || at >= this.end()) this.first.set(at - (at % ROWS_AT_ONCE))
    this.focusRow(id)
  }

  private focusRow(id: string): void {
    afterNextRender(
      () => {
        const rows = [...this.host.querySelectorAll<HTMLElement>('[data-place]')]
        const at = rows.findIndex(({ dataset }) => dataset['place'] === id)
        // A gap has nothing to press: then whoever comes after it.
        const row = rows.slice(at).find((one) => one.querySelector('a, button'))
        row?.querySelector<HTMLElement>('a, button')?.focus()
      },
      { injector: this.injector }
    )
  }

  private heading(generation: number): string {
    return generation <= NAMED_GENERATIONS
      ? this.texts.key(`fan.generation.${generation}`)
      : this.texts.key('familyTree.generation', { generation: String(generation) })
  }
}
