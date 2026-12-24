import { yearViolations as violationsOf } from '@monkiroots/shared/testing'
import type { AppSource } from './app-sources'

/** Where the web takes the years of the core from. */
const YEAR_FILES = ['domain/tree/person_year.ts', 'domain/tree/event_year.ts']

/** Every place where a file of the web dates a person without `domain/tree/person_year.ts`. */
export function yearViolations(source: AppSource): string[] {
  return violationsOf(source, {
    yearFiles: YEAR_FILES,
    dateReaders: ['domain/timeline/recorded_about.ts'],
  })
}
