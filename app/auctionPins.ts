import type {Point} from './geography.ts'
export type ItemPoint=Point&{id:string}
export type PinGroup={anchor:ItemPoint;ids:string[]}

// Choose the copy of each longitude nearest the search point, including at the date line.
export function around(lng:number,origin:number){
 return lng+360*Math.round((origin-lng)/360)
}

// Group pins at their screen size. A stack always points to a real item area.
// Keep coincident items together even at maximum zoom and allow paging through all of them.
export function groupPins(points:ItemPoint[],project:(point:ItemPoint)=>{x:number;y:number}){
 const groups:PinGroup[]=[]
 const rows=new Map<string,{x:number;y:number;group:PinGroup}[]>()
 const width=108,height=54
 for(const point of points){
  const {x,y}=project(point)
  const col=Math.floor(x/width),row=Math.floor(y/height)
  let hit:PinGroup|undefined
  for(let i=col-1;i<=col+1&&!hit;i++)for(let j=row-1;j<=row+1&&!hit;j++){
   hit=rows.get(i+','+j)?.find(a=>Math.abs(a.x-x)<width&&Math.abs(a.y-y)<height)?.group
  }
  if(hit){hit.ids.push(point.id);continue}
  const group={anchor:point,ids:[point.id]}
  groups.push(group)
  const key=col+','+row,cell=rows.get(key)??[]
  cell.push({x,y,group})
  rows.set(key,cell)
 }
 return groups
}
