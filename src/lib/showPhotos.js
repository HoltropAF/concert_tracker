// * A show's stored pictures: your own, and one from someone else.
export const showPhotoPaths = concerts => (concerts || []).flatMap(c => [c?.photo, c?.otherPhoto]).filter(Boolean)
