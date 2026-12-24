import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  Injector,
  computed,
  inject,
  input,
  linkedSignal,
  output,
} from '@angular/core'
import { RouterLink } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import type { FamilyTree, FamilyTreePerson } from '../../core/tree/tree_view_models'
import { personPath } from '../../domain/address/tree_path'
import type { FamilyTreePlace } from '../../domain/family_tree/family_tree'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtIconComponent } from '../../shared/ui/icon/icon.component'
import { RtTableComponent } from '../../shared/ui/table/table.component'
import { RtTableGroupComponent } from '../../shared/ui/table/table-group.component'
import { RtTablePersonComponent } from '../../shared/ui/table/table-person.component'
import { FamilyTreeTexts, markId } from './family_tree_texts'

/** Rows that the page holds at first, and that each "more" adds: the deepest tree has thousands. */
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
  /** Where else the same person is: the id of another row. */
  elsewhere: string | null
}

/** The drawing in rows: the focus, partners, children, and generation by generation. */
@Component({
  selector: 'app-family-tree-table',
  imports: [
    RouterLink,
    RtButtonComponent,
    RtIconComponent,
    RtTableComponent,
    RtTableGroupComponent,
    RtTablePersonComponent,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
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
                        ('familyTree.repeated' | transloco) + ': ' + texts.name(person)
                      "
                      (click)="goTo(elsewhere)"
                    >
                      {{ 'familyTree.repeated' | transloco }}
                    </button>
                  }
                  @if (person.otherParents > 0) {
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
                <td>{{ years(person) }}</td>
                <td>
                  @if (person.id !== focus().id) {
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
    @if (all() > most()) {
      <button
        rt-button
        type="button"
        variant="text"
        data-testid="familyTree.moreRows"
        (click)="showMore()"
      >
        {{ texts.rowsLeft(most(), all()) }}
      </button>
    }
  `,
})
export class FamilyTreeTable {
  protected readonly texts = inject(FamilyTreeTexts)
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement

  private readonly injector = inject(Injector)

  readonly tree = input.required<FamilyTree>()
  readonly slug = input.required<string>()
  readonly refocus = output<string>()
  /** The number of the place whose parents are asked for. */
  readonly openBranch = output<string>()
  readonly parents = output<FamilyTreePerson>()

  protected readonly focus = computed(() => this.tree().persons[this.tree().slots[0].person])

  protected readonly groups = computed(() => {
    const { slots, partners, children, persons } = this.tree()
    const rows = new Map<number, string[]>()
    const row = (id: string, person: number, place?: FamilyTreePlace): Row => {
      if (person >= 0) rows.set(person, [...(rows.get(person) ?? []), id])
      return {
        ...{ id, person: persons[person] ?? null, elsewhere: null },
        text: place && person < 0 ? this.texts.gapOf(this.tree(), place) : '',
        opens: place?.leads ?? null,
      }
    }
    const generations: { id: string; heading: string; rows: Row[] }[] = []
    for (const place of slots) {
      const at = place.generation
      generations[at] ??= { id: `g${at}`, heading: this.heading(at), rows: [] }
      generations[at].rows.push(row(markId(place), place.person, place))
    }
    const [centre, ...above] = generations
    const groups = [
      centre,
      {
        ...{ id: 'partners', heading: this.texts.key('familyTree.partners') },
        rows: partners.map(({ person }) => row(`p ${persons[person].id}`, person)),
      },
      {
        ...{ id: 'children', heading: this.texts.key('familyTree.children') },
        rows: children.map(({ person }) => row(`c ${persons[person].id}`, person)),
      },
      ...above,
    ].filter((group) => group.rows.length > 0)
    for (const ids of rows.values()) {
      if (ids.length < 2) continue
      for (const one of groups.flatMap((group) => group.rows)) {
        const at = ids.indexOf(one.id)
        if (at >= 0) one.elsewhere = ids[(at + 1) % ids.length]
      }
    }
    return groups
  })

  protected readonly all = computed(() =>
    this.groups().reduce((all, { rows }) => all + rows.length, 0)
  )
  /** Starts again with another tree. */
  protected readonly most = linkedSignal({
    source: () => this.tree(),
    computation: () => ROWS_AT_ONCE,
  })
  protected readonly shown = computed(() => {
    let left = this.most()
    return this.groups().flatMap((group) => {
      const rows = group.rows.slice(0, left)
      left -= rows.length
      return rows.length === 0 ? [] : [{ ...group, rows }]
    })
  })

  protected showMore(): void {
    const first = this.groups().flatMap(({ rows }) => rows)[this.most()].id
    this.most.update((most) => most + ROWS_AT_ONCE)
    this.focusRow(first)
  }

  protected link(person: FamilyTreePerson): string {
    return personPath(this.slug(), person.id)
  }

  protected detail(person: FamilyTreePerson): string {
    return [
      this.texts.kinship(person),
      ...(person.reliability === 'legendary' ? [this.texts.key('person.legendary')] : []),
    ].join(' · ')
  }

  protected years(person: FamilyTreePerson): string {
    return this.texts.years(person) ?? this.texts.key('fan.livingYears')
  }

  protected goTo(id: string): void {
    const at = this.groups()
      .flatMap(({ rows }) => rows)
      .findIndex((row) => row.id === id)
    this.most.update((most) => Math.max(most, at + 1))
    this.focusRow(id)
  }

  private focusRow(id: string): void {
    afterNextRender(
      () =>
        [...this.host.querySelectorAll<HTMLElement>('[data-place]')]
          .find(({ dataset }) => dataset['place'] === id)
          ?.querySelector<HTMLElement>('a, button')
          ?.focus(),
      { injector: this.injector }
    )
  }

  private heading(generation: number): string {
    return generation <= NAMED_GENERATIONS
      ? this.texts.key(`fan.generation.${generation}`)
      : this.texts.key('familyTree.generation', { generation: String(generation) })
  }
}
