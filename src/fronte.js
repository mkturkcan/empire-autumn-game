// Fronte (front). The title page has two sides: the featured drives (invito.js), with which every visit begins, and the road that the player has
// chosen. There the film of that road runs behind the page (sigla.js), with its name, what it is like and one button to drive it; the four cards lie small
// beside the tiles, and one click lays them out again. The tiles stay where they are on both sides.
// The address says which side it is (own=1): a road picked on the page of all roads is another page, and it opens on that side, under the picture of the road
// (index.html). Who only comes back finds the featured drives.
const params=new URLSearchParams(globalThis.location?.search??'')
export const fronte={
  road:params.has('own')&&!params.has('drive'),
  turn(road){
    this.road=road
    try{const u=new URL(location.href);if(road)u.searchParams.set('own',1);else u.searchParams.delete('own');history.replaceState(null,'',u)}catch{}
  }
}
// What belongs to one side only; the rest of the page serves both.
export const ownOf={road:'.viaRoad,.playlist,.roadOnly',cards:'.iv,.thisRoad,.cardsOnly'}
