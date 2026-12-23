/** The current time. A class, so tests can swap it in the container. */
export class Clock {
  now(): Date {
    return new Date()
  }
}
