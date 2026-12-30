/**
 * Where an `rt-news` stands at the foot of a frame: across the column of a phone, in the right
 * corner of a desktop. It is a box in the flow of the page that stays in sight (the frame
 * makes it sticky), so the page ends above it and nothing is under it for good. Without news
 * it takes no room, and a live region can wait in it.
 */
export const NEWS_PLACE =
  'mx-auto w-full max-w-(--column-max) has-[rt-news]:pb-2 desktop:mr-0 desktop:max-w-110 ' +
  'desktop:has-[rt-news]:pb-6'
