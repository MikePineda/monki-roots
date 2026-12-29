import { ChangeDetectionStrategy, Component } from '@angular/core'

/**
 * The doors of a page, one under the other, 8px apart: `<ul rt-doors><li><a rt-door>…`.
 * The explicit role keeps it a list in Safari, which drops it without bullets.
 */
@Component({
  selector: 'ul[rt-doors]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-2', role: 'list' },
  template: `<ng-content />`,
})
export class RtDoorsComponent {}
