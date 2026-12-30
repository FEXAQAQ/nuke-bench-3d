// Mt values are catalogue metadata. The four benchmark tiers stay independent
// of physical damage. See README for the reference and display conventions.
export const catalog=[
  {name:'W54',tier:0,shape:0},
  {name:'Little Boy',tier:1,shape:1},
  {name:'Castle Bravo',tier:2,shape:2,mt:15,year:1954,nation:'美國',height:40},
  {name:'Tsar Bomba',tier:3,shape:3,mt:50,year:1961,nation:'蘇聯',height:67},
  {name:'Test 219',tier:3,shape:3,mt:24.2,year:1962,nation:'蘇聯'},
  {name:'Test 147',tier:3,shape:1,mt:21.1,year:1962,nation:'蘇聯'},
  {name:'Test 174',tier:3,shape:3,mt:20,year:1962,nation:'蘇聯'},
  {name:'Test 173',tier:3,shape:2,mt:19.1,year:1962,nation:'蘇聯'},
  {name:'Castle Yankee',tier:2,shape:2,mt:13.5,year:1954,nation:'美國'},
  {name:'Test 123',tier:2,shape:1,mt:12.5,year:1961,nation:'蘇聯'},
  {name:'Castle Romeo',tier:2,shape:2,mt:11,year:1954,nation:'美國',height:37.5},
  {name:'Ivy Mike',tier:2,shape:0,mt:10.4,year:1952,nation:'美國',height:40.2}
]
export const ranking=catalog.map((_,i)=>i).filter(i=>catalog[i].mt)
  .sort((a,b)=>catalog[b].mt!-catalog[a].mt!)
export const metre=3.5
export const metroWidth=6800*metre/1000
export function cloudLabel(id:number){
  const item=catalog[id]
  return item.height?'雲高參考約 '+item.height+' km':'雲高示意 40 km'
}
export function wideShot(id:number,t:number){
  const item=catalog[id]
  if(!item.mt||t<=5.4)return 0
  const f=Math.min(1,(t-5.4)/4.35)
  return (item.height??40)*1000/metre*Math.pow(f*f*(3-2*f),2.6)
}
