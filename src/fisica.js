// Fisica • which driving model a car starts with: 1 four wheels on springs (telaio.js), 0 the older one on two (chassis.js). One constant for everybody,
// ?fisica=0 or 1 in the address for a comparison. It is a property of each car (s.fisica): the player's follows this, the rivals keep the older, cheaper one.
export const FISICA=0
const asked=/[?&]fisica=(\d)/.exec(globalThis.location?.search??'')?.[1]
export const fisica=+(globalThis.__fisica??asked??FISICA)
