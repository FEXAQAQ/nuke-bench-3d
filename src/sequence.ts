import {origin} from './scene'
import {front} from './coast'

// Hand-authored camera beats and scene coverage. Independent of catalogue yields.
const coverage=[130,270,2890,5100,4240,3900,3650,3350,2640,2440,2230,2050]
const finish=[4,5,7.2,8,7.8,7.6,7.4,7.3,7.1,7,6.9,6.8]
export function cue(x:number,z:number,key:number,id:number,tier:number){
  const d=Math.hypot(x,z-origin)
  const band=d/coverage[id]
  const delay=id<2?d/front[tier]:Math.min(d/front[tier],3.1+Math.min(1,band)*(finish[id]-3.1))
  const patch=.09*Math.sin(x*.012+z*.004)*Math.cos(z*.017)
  const loss=Math.max(0,Math.min(1,1.35-band+patch+.55*(key-.5)))
  return {start:delay+.28*key,loss:band>1.05?0:loss}
}
