export const locations=['城市中心','沿海','海面上']
export const intro=7
export const release=1.65
export let site=1
export let origin=0
// Each Three scene and its worker have their own module state.
export function locate(index:number){
  site=index
  origin=[-155,0,68][site]
}
export function radiusAt(x:number,z:number){return Math.hypot(x,z-origin)}
