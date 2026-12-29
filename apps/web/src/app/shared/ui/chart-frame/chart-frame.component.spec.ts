import { Component, signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { RtChartFrameComponent } from './chart-frame.component'
import { RtChartTableDirective } from './chart-table.directive'
import { RtChartViewDirective } from './chart-view.directive'

const FRAME = `
  heading="Por Aurelio llegamos más lejos"
  measure="Generaciones por abuelo"
  viewLabel="Vista"
  chartLabel="Gráfica"
  tableLabel="Tabla"
`

@Component({
  selector: 'app-probe',
  imports: [RtChartFrameComponent, RtChartTableDirective, RtChartViewDirective],
  template: `
    <rt-chart-frame ${FRAME} [(view)]="view">
      <p rtChartView>marks</p>
      <p rtChartTable>rows</p>
    </rt-chart-frame>
  `,
})
class Probe {
  readonly view = signal<'chart' | 'table'>('chart')
}

@Component({
  selector: 'app-told',
  imports: [RtChartFrameComponent, RtChartTableDirective, RtChartViewDirective],
  template: `
    <rt-chart-frame heading="Finding" measure="Measure" [shows]="shows()">
      <p rtChartView>marks</p>
      <p rtChartTable>rows</p>
    </rt-chart-frame>
  `,
})
class Told {
  readonly shows = signal<'chart' | 'table' | 'both'>('both')
}

@Component({
  selector: 'app-no-table',
  imports: [RtChartFrameComponent, RtChartViewDirective],
  template: `<rt-chart-frame ${FRAME}><p rtChartView>marks</p></rt-chart-frame>`,
})
class NoTable {}

describe('RtChartFrameComponent', () => {
  async function render() {
    const fixture = TestBed.createComponent(Probe)
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    const press = async (name: string) => {
      const button = [...host.querySelectorAll('button')].find((b) => b.textContent?.includes(name))
      button!.click()
      await fixture.whenStable()
    }
    return { fixture, host, press }
  }

  it('test_chart_frame_switches_between_chart_and_table', async () => {
    const { fixture, host, press } = await render()
    expect(host.textContent).toContain('marks')
    expect(host.textContent).not.toContain('rows')

    await press('Tabla')
    expect(host.textContent).toContain('rows')
    expect(host.textContent).not.toContain('marks')
    expect(fixture.componentInstance.view()).toBe('table')

    await press('Gráfica')
    expect(host.textContent).toContain('marks')
  })

  it('test_a_page_that_says_what_to_show_leaves_no_switch', async () => {
    const fixture = TestBed.createComponent(Told)
    const host = fixture.nativeElement as HTMLElement
    for (const [shows, marks, rows] of [
      ['both', true, true],
      ['chart', true, false],
      ['table', false, true],
    ] as const) {
      fixture.componentInstance.shows.set(shows)
      await fixture.whenStable()
      const said = host.textContent!
      expect([said.includes('marks'), said.includes('rows')], shows).toEqual([marks, rows])
      expect(host.querySelector('button')).toBeNull()
    }
  })

  it('test_chart_frame_is_a_figure_named_by_its_finding_and_measure', async () => {
    const { host } = await render()
    const figure = host.querySelector('figure')!

    expect(host.querySelector(`#${figure.getAttribute('aria-labelledby')}`)?.textContent).toContain(
      'Por Aurelio'
    )
    expect(figure.querySelector('figcaption')?.textContent).toContain('Generaciones por abuelo')
  })

  it('test_chart_frame_refuses_a_chart_without_a_table', () => {
    expect(() => TestBed.createComponent(NoTable).detectChanges()).toThrow(/rtChartTable/)
  })
})
