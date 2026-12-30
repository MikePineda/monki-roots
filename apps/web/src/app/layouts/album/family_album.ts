import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core'
import type { Gender, GrandparentBranch } from '@monkiroots/shared'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { PortraitStore } from '../../core/portrait/portrait.store'
import { TreeStore } from '../../core/tree/tree.store'
import { personPath } from '../../domain/address/person_path'
import { familyAlbum, type AlbumPlace } from '../../domain/album/family_album'
import { monogram } from '../../domain/fan/short_name'
import type { FanPerson } from '../../domain/tree/ancestor_fan'
import { GRANDPARENT_SLOTS, GRANDPARENTS } from '../../domain/tree/grandparent_slot'
import { grandparentWord } from '../../domain/tree/grandparent_word'
import { namelessKey } from '../../domain/tree/nameless_key'
import type { AlbumFace, AlbumFamily, AlbumSide } from '../../shared/ui/album/album-family'
import { RtAlbumComponent } from '../../shared/ui/album/album.component'
import { RtCardComponent } from '../../shared/ui/card/card.component'
import type { Face } from '../../shared/ui/face/face'

/** Up to the great-grandparents: whoever is three steps below the tree has nobody nearer. */
const GENERATIONS = 3

const capital = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1)

/**
 * The album of whoever looks: themself, their parents and their four grandparents, as the
 * tree has them. A person whose name the tree hides is said by what they are ("Tu papá"),
 * and has a portrait only when the server lets it be seen. A relative who exists on this
 * device only has a dashed ring, no name and no page.
 */
@Component({
  selector: 'app-family-album',
  imports: [RtAlbumComponent, RtCardComponent],
  providers: [PhraseTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (album(); as album) {
      <rt-card>
        <rt-album [family]="album.family" [label]="album.label" [hint]="album.hint" />
      </rt-card>
    }
  `,
})
export class FamilyAlbumOfViewer {
  private readonly store = inject(TreeStore)
  private readonly portraits = inject(PortraitStore)
  private readonly texts = inject(PhraseTexts)
  /** Whether each face leads to its page. Not where the album only says how the tree sees somebody. */
  readonly linked = input(true)

  private readonly fan = this.store.ancestorFan(() => GENERATIONS)

  protected readonly album = computed(() => {
    const kind = this.store.whoLooks()
    if (kind === null || !this.fan.hasValue()) return null
    const { viewer, parents, grandparents, beyond } = familyAlbum(this.fan.value())
    const isYou = kind === 'you' || kind === 'outside'
    const whose = isYou ? 'your' : 'their'
    const is = (relative: string) => this.texts.key(`album.${whose}.${relative}`)

    const foot = this.foot(viewer.person, isYou)
    const side = (which: 0 | 1): AlbumSide => {
      const two = grandparents.slice(2 * which, 2 * which + 2)
      if (two.every(({ person }) => person === null)) {
        const both = this.texts.key('album.notInTree.both')
        return missing(both, is(which === 0 ? 'fathersParents' : 'mothersParents'))
      }
      const [first, second] = two.map((place) => {
        const branch = GRANDPARENTS[place.position - 4]
        return this.relative(place, is(grandparentWord(branch, genderOf(place))), branch)
      })
      return [first, second]
    }
    const [father, mother] = parents.map((place) => {
      const relation = is(isMan(place) ? 'father' : 'mother')
      return place.person === null
        ? { ...missing(capital(relation)), note: this.texts.key('album.notInTree.one') }
        : this.relative(place, relation)
    })
    const family: AlbumFamily = {
      ...{ sides: [side(0), side(1)], parents: [father, mother], viewer: foot },
      beyond: beyond && this.beyond(beyond, is),
    }
    const name = foot.name
    return {
      family,
      label: this.texts.key(`album.label.${whose}`, { name }),
      hint: this.linked() ? this.texts.key(`album.hint.${whose}`) : undefined,
    }
  })

  private foot(person: FanPerson | null, isYou: boolean): AlbumFace {
    const you = this.texts.key('viewer.you')
    // Somebody the tree does not have: the face says who it is, so nothing repeats it under it.
    if (person === null) return { face: { initials: you, you: true }, name: '' }
    const given = person.givenName.trim() || person.name.trim()
    return {
      face: { ...this.face(person), you: isYou },
      name: isYou ? you : given || capital(this.texts.key(namelessKey(person))),
      ...(isYou && given && { relation: given }),
      link: this.link(person),
    }
  }

  private relative(
    { person }: AlbumPlace<FanPerson>,
    relation: string,
    branch?: GrandparentBranch
  ): AlbumFace {
    if (person === null) return missing(this.texts.key('album.notInTree.one'), relation)
    const name = person.givenName.trim() || person.name.trim()
    return {
      face: { ...this.face(person), branch: branch && GRANDPARENT_SLOTS[branch] },
      ...(name ? { name, relation } : { name: capital(relation) }),
      link: this.link(person),
    }
  }

  private beyond(
    { over, people }: { over: number; people: AlbumPlace<FanPerson>[] },
    is: (relative: string) => string
  ): AlbumFamily['beyond'] {
    const branch = GRANDPARENTS[over - 4]
    const [first, second] = people.map((place) =>
      this.relative(place, is(isMan(place) ? 'greatGrandfather' : 'greatGrandmother'), branch)
    )
    return { side: over < 6 ? 0 : 1, child: over % 2 === 0 ? 0 : 1, people: [first, second] }
  }

  private face(person: FanPerson): Face {
    return { portrait: this.portraits.of(person.id), initials: monogram(person.name) }
  }

  private link(person: FanPerson): string | null {
    if (!this.linked()) return null
    return personPath(this.store.slug() ?? '', person.id)
  }
}

type Place = AlbumPlace<FanPerson>

const genderOf = ({ person }: Place): Gender => person?.gender ?? 'unknown'

/** By the place, whose even numbers are the fathers, where nobody recorded a gender. */
function isMan(place: Place): boolean {
  const gender = genderOf(place)
  return gender === 'unknown' ? place.position % 2 === 0 : gender === 'male'
}

function missing(name: string, relation?: string): AlbumFace {
  return { face: { missing: true }, name, relation }
}
