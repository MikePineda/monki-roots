import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { asDesktop } from '../../../../testing/desktop-window'
import { RtSizedComponent } from './sized.component'

@Component({
  imports: [RtSizedComponent],
  template: `
    <rt-sized>
      <ng-template #phone><p id="phone"></p></ng-template>
      <ng-template #desktop><p id="desktop"></p></ng-template>
    </rt-sized>
  `,
})
class Host {}

describe('RtSizedComponent', () => {
  const shown = async () => {
    const fixture = TestBed.createComponent(Host)
    await fixture.whenStable()
    return [...(fixture.nativeElement as HTMLElement).querySelectorAll('p')].map(({ id }) => id)
  }

  it('test_only_the_one_of_this_size_is_in_the_page', async () => {
    expect(await shown()).toEqual(['phone'])
    const back = asDesktop()
    expect(await shown()).toEqual(['desktop'])
    back()
  })
})
