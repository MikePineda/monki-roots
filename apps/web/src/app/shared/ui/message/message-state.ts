import type { IconName } from '../icon/icon-names'
import type { StatePillTone } from '../state-pill/state-pill.component'

/** How a message stands, for its pill. */
export interface MessageState {
  text: string
  tone: StatePillTone
  icon?: IconName
}
