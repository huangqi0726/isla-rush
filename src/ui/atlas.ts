import { adventures, foundMark, targetOf, outposts } from '../game/journeys'
import { stunts, zones } from '../game/stunts'
import { wildAt } from '../core/backcountry'
import { landmarks } from '../core/places'
import { roads, type Path } from '../core/roads'
import { type Point, TAU, randomSeed, clamp, dist } from '../core/math'
import { EDGE, REGIONS, regionAt } from '../core/world'
import { tideLevel } from '../core/outer-islands'
import { coastDistance, terrainY } from '../core/land'
import { boards, races, ramps, traps } from '../game/data'
import type { Simulation } from '../game/sim'
import { atlasPixels, islandArt, relief } from './cartography'

type Ctx = CanvasRenderingContext2D
const range = EDGE * 2
const density = atlasPixels / range
const tileRadius=512
type AtlasHit = {
  kind: 'event' | 'place' | 'trap' | 'ramp' | 'board'
  index: number
  point: Point
}
type Disc = Point & { radius:number }
type Marker = AtlasHit & Disc & { hitRadius:number }
type MapFrame = Point & { span:number }
type Caption = [number,number,string]
const labels:Caption[][]=[
  [[-605,79,'风帆海岸'],[-180,-428,'琥珀高地'],[353,-267,'绯岩峡谷'],[-79,192,'椰林小镇'],[-257,-51,'青岚山谷'],[9,487,'白沙港']],
  [[316,-2791,'霜冠之巅'],[-146,-2589,'冰镜湖'],[-61,-1317,'云谷缆车']],
  [[1796,-183,'赤金盆地'],[1892,266,'月牙绿洲'],[2211,549,'金浪沙脊']],
  [[-327,1796,'栖町'],[118,1648,'中央站前'],[-315,2252,'港南'],[513,2393,'台场海滨'],[31,1977,'电波塔公园']],
  [[-1990,-18,'镜湖'],[-2051,562,'云杉花甸'],[-1295,-231,'红杉营地']],
  [[-3859,-3016,'云梢牧场'],[-3590,-3693,'雾隐石阵'],[-2799,-2712,'青溪河谷'],[-2266,-2303,'长风花台']],
  [[3092,2179,'熔岩湖'],[2038,2719,'琥珀涌泉'],[2084,3598,'白镜盐湖'],[3226,3802,'双潮沙洲']],
]
function hitsLabel(p: Disc,x:number,z:number,w:number,h:number) {
  return Math.abs(p.x-x)<w*.5+p.radius && Math.abs(p.z-z)<h*.5+p.radius
}

// Keep the selected island visible even when the player is in its centre.
function overviewNames(c:Ctx,selection:number,mpp:number,obstacles:Disc[]){
  const font=clamp(mpp*11.3,177,273)
  const h=font*1.79
  c.textAlign='center'
  c.textBaseline='middle'
  c.font='900 '+font+'px "Noto SC","Microsoft YaHei",sans-serif'
  for(const [id,area]of REGIONS.entries()){
    const chosen=selection===id
    const w=font*(area.name.length+1.74)
    const preferred=[0,-258,-121,318,0,-536,190][id]??0
    const x=area.x
    const choices=[preferred,preferred-363,preferred+363,0,-483,483].filter(v=>Math.abs(v)<(id>=5?842:560))
    const dz=choices.find(v=>!obstacles.some(p=>hitsLabel(p,x,area.z+v,w,h)))??preferred
    const z=area.z+dz
    c.fillStyle=ink
    c.beginPath()
    c.roundRect(x-w*.5,z-h*.5,w,h+font*.124,font*.561)
    c.fill()
    c.fillStyle=chosen?area.color:ink
    c.beginPath()
    c.roundRect(x-w*.5,z-h*.5,w,h,font*.561)
    c.fill()
    c.strokeStyle=chosen?cream:'#fff5da94'
    c.lineWidth=(chosen?.135:.06)*font
    c.stroke()
    dot(c,x-w*.5+font*.558,z,font*.224,chosen?ink:area.color)
    c.fillStyle=chosen?ink:cream
    c.fillText(area.name,x+font*.278,z+font*.022)
  }
}

// Place captions after the interactive symbols. A title can move slightly
// along the feature, but may never cover an active marker or leave the sheet.
function localNames(c:Ctx,frame:MapFrame,region:number,unit:number,discs:Disc[],hour:number) {
  const font=unit*1.02
  c.font='900 '+font+'px "Noto SC","Microsoft YaHei",sans-serif'
  c.textAlign='center'
  c.textBaseline='middle'
  c.strokeStyle='#fff3cde8'
  c.lineWidth=font*.203
  c.fillStyle='#3b3042'
  const written:{x:number;z:number;w:number}[]=[]
  for(const [x,anchor,title]of labels[region]??[]){
    const text=title==='双潮沙洲'?title+(tideLevel(hour)>.3?' · 涉水':' · 浅滩'):title
    const w=font*(text.length+.297)
    if(Math.abs(x-frame.x)+w*.5>frame.span*.489)continue
    for(const offset of [0,1.41,-1.41,2.76,-2.76]){
      const z=anchor+offset*font
      if(z-frame.z>frame.span*.401||z-frame.z< -frame.span*.404)continue
      if(discs.some(p=>hitsLabel(p,x,z,w,font*1.54)))continue
      if(written.some(p=>Math.abs(x-p.x)<(w+p.w)*.5&&Math.abs(z-p.z)<font*1.47))continue
      c.strokeText(text,x,z)
      c.fillText(text,x,z)
      written.push({x,z,w})
      break
    }
  }
}

function markerPosition(p:Point,radius:number,frame:MapFrame,unit:number,reserved:Disc[]):Point {
  const room=(x:number,z:number)=>{
    const u=(x-frame.x)/frame.span,v=(z-frame.z)/frame.span
    if(Math.max(Math.abs(u),Math.abs(v))+radius/frame.span>.49)return false
    if(v<-.374&&(u<-.215||u>.36))return false
    if(v>.408&&Math.abs(u)<.392)return false
    return reserved.every(m=>(m.x-x)**2+(m.z-z)**2>(radius+m.radius+unit*.158)**2)
  }
  if(room(p.x,p.z))return p
  for(let i=2;i<=10;i++){
    const r=i*.434*unit
    for(let j=0;j<12;j++){
      const a=j*TAU/12
      const x=p.x+r*Math.cos(a),z=p.z+r*Math.sin(a)
      if(room(x,z))return {x,z}
    }
  }
  return p
}
const strokeCache = new WeakMap<Path, Path2D>()
const sea = '#438eaa',
  ink = '#302844',
  cream = '#fff6d9'
function stroke(c: Ctx, r: Path, color: string, w: number) {
  let line = strokeCache.get(r)
  if (!line) {
    line = new Path2D()
    for (const p of r.points) line.lineTo(p.x, p.z)
    strokeCache.set(r, line)
  }
  c.strokeStyle = color
  c.lineWidth = w
  c.stroke(line)
}
function dot(c: Ctx, x: number, z: number, s: number, color: string, outline?: string, width = 1) {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, z, s, 0, TAU)
  c.fill()
  if (outline) {
    c.strokeStyle = outline
    c.lineWidth = width
    c.stroke()
  }
}
function flag(c: Ctx, p: Point, size: number, accent: string, selected: boolean, done = false) {
  c.save()
  c.translate(p.x, p.z)
  c.scale(size, size)
  if (selected) dot(c, 0, 0, 1.56, '#fff6cd55', cream, 0.099)
  dot(c, 0, 0.11, 1.09, ink)
  dot(c, 0, 0, 0.97, accent, ink, 0.112)
  c.fillStyle = ink
  c.fillRect(-0.5, -0.456, 0.103, 1.042)
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 3; j++) {
      if ((i + j) % 2 === 0) c.fillRect(-0.412 + i * 0.24, -0.452 + j * 0.24, 0.25, 0.25)
    }
  if (done) {
    dot(c, 0.641, 0.71, 0.406, '#99e879', ink, 0.065)
    c.lineWidth = 0.093
    c.beginPath()
    c.moveTo(0.477, 0.7)
    c.lineTo(0.623, 0.829)
    c.lineTo(0.826, 0.568)
    c.stroke()
  }
  c.restore()
}
function player(c: Ctx, p: Point, h: number, size: number) {
  c.save()
  c.translate(p.x, p.z)
  c.scale(size, size)
  c.rotate(h)
  c.lineJoin = 'round'
  c.beginPath()
  c.moveTo(0, -1.22)
  c.lineTo(0.811, 0.948)
  c.lineTo(0, 0.576)
  c.lineTo(-0.811, 0.948)
  c.closePath()
  c.fillStyle = '#fffef0'
  c.fill()
  c.strokeStyle = ink
  c.lineWidth = 0.293
  c.stroke()
  c.restore()
}
function target(c: Ctx, q: Point, size: number) {
  c.save()
  c.translate(q.x, q.z)
  c.scale(size, size)
  dot(c, 0, 0, 1, '#fff2cb5e', cream, 0.087)
  dot(c, 0, 0, 0.6, '#ff7057', ink, 0.13)
  dot(c, 0, 0, 0.197, cream)
  c.restore()
}
export class Atlas {
  page = document.createElement('canvas')
  private tile=document.createElement('canvas')
  private tileCenter:Point={x:Infinity,z:Infinity}
  private markers: Marker[]=[]
  selection = 0
  region = 0
  overview = false
  displayAll = false
  contains(p: Point) {
    return regionAt(p.x, p.z) === this.region
  }
  get frame(): { x: number; z: number; span: number } {
    return this.overview || this.displayAll
      ? { x: 0, z: 0, span: range }
      : this.region === 1
        ? { x: 0, z: -2056, span: 2396 }
        : REGIONS[this.region]
  }
  exhibit = false
  wild = false
  challenges = false
  pin: Point | null = null
  mini: HTMLCanvasElement
  last = 0
  constructor(mini: HTMLCanvasElement) {
    this.mini = mini
    this.page.width = this.page.height = atlasPixels
    this.tile.width=this.tile.height=tileRadius*2*density
    const c = this.page.getContext('2d')!,
      rng = randomSeed(761)
    c.setTransform(density, 0, 0, density, atlasPixels / 2, atlasPixels / 2)
    relief(c)
    for (let i = 0; i < 27640; i++) {
      const x = rng() * range - EDGE,
        z = rng() * range - EDGE
      if (coastDistance(x, z) < 0) {
        c.fillStyle = '#c2ecf029'
        c.fillRect(x, z, 9 + rng() * 19, 2.7)
      } else {
        const region = regionAt(x, z)
        if (region === 3) {
          c.fillStyle = '#66537b2d'
          c.fillRect(x, z, 10, 14)
        } else if (region === 4 || terrainY(x, z) > 19) {
          c.fillStyle = region === 2 ? '#b24f432d' : '#355e5526'
          c.beginPath()
          c.moveTo(x, z)
          c.lineTo(x + 7, z - (region === 2 ? 5 : 14))
          c.lineTo(x + 14, z)
          c.fill()
        }
      }
    }
    // Draw unobtrusive hill and woodland symbols on the base layer, away from the road symbols.
    const hill = (x: number, y: number, w: number, h: number) => {
      c.fillStyle = '#52624860'
      c.beginPath()
      c.moveTo(x - w, y)
      c.lineTo(x, y - h)
      c.lineTo(x + w, y)
      c.fill()
      c.fillStyle = '#364e534f'
      c.beginPath()
      c.moveTo(x + 2, y)
      c.lineTo(x, y - h)
      c.lineTo(x + w, y)
      c.fill()
      c.fillStyle = '#f9e3af9e'
      c.beginPath()
      c.moveTo(x - w * 0.376, y - h * 0.624)
      c.lineTo(x, y - h)
      c.lineTo(x + w * 0.376, y - h * 0.624)
      c.lineTo(x + 0.126 * w, y - h * 0.697)
      c.lineTo(x - 0.045 * w, y - h * 0.587)
      c.lineTo(x - 0.191 * w, y - h * 0.686)
      c.fill()
    }
    for (const [x, z] of [
      [-94, -229],
      [166, -352],
      [-293, -315],
      [-92, 117],
      [366, -157],
      [427, 54],
      [-356, 343],
    ]) {
      for (let j = 0; j < 3; j++) hill(x + 31 * j - 27, z + 13, 26 + rng() * 16, 45 + rng() * 43)
    }
    for (const [x, z] of [
      [-365, -17],
      [-383, -206],
      [135, -47],
      [124, 362],
      [31, 216],
      [-167, -302],
      [259, -268],
      [-25, -425],
      [-29, 422],
    ]) {
      for (let i = 0; i < 13; i++) {
        const a = x + (rng() - 0.5) * 84,
          b = z + (rng() - 0.5) * 64
        c.fillStyle = '#58744d77'
        c.beginPath()
        c.moveTo(a - 7, b)
        c.lineTo(a, b - 17)
        c.lineTo(a + 7, b)
        c.fill()
        c.fillStyle = '#4a614c7c'
        c.fillRect(a - 1.6, b, 3.2, 4.8)
      }
    }
    for (const [x, z] of [
      [-659, 198],
      [258, 664],
      [635, -374],
      [-337, -627],
    ]) {
      c.fillStyle = '#ffedc7aa'
      c.beginPath()
      c.moveTo(x - 18, z)
      c.lineTo(x + 21, z)
      c.lineTo(x + 11, z + 9)
      c.lineTo(x - 10, z + 9)
      c.fill()
      c.beginPath()
      c.moveTo(x - 11, z - 4)
      c.lineTo(x + 2, z - 29)
      c.lineTo(x + 2, z - 4)
      c.fill()
      c.beginPath()
      c.moveTo(x + 6, z - 4)
      c.lineTo(x + 6, z - 21)
      c.lineTo(x + 16, z - 4)
      c.fill()
    }
    for (let i = 0; i < 27; i++) {
      const x = rng() * 1500 - 750,
        z = -1940 - rng() * 600
      for (let j = 0; j < 3; j++) hill(x + j * 55, z + rng() * 20, 52 + rng() * 24, 58 + rng() * 76)
    }
    for (let i = 0; i < 83; i++) {
      const x = 1210 + rng() * 1420,
        z = -740 + rng() * 1300
      if (coastDistance(x, z) < 64) continue
      c.fillStyle = '#ad503e45'
      c.beginPath()
      c.moveTo(x - 41, z)
      c.quadraticCurveTo(x - 7, z - 53, x + 62, z)
      c.quadraticCurveTo(x, z - 25, x - 41, z)
      c.fill()
    }
    islandArt(c)
    c.strokeStyle = '#fff1c72b'
    c.lineWidth = 1.2
    for (let i = -Math.floor(EDGE / 150); i <= EDGE / 150; i++) {
      c.beginPath()
      c.moveTo(i * 150, -EDGE)
      c.lineTo(i * 150, EDGE)
      c.moveTo(-EDGE, i * 150)
      c.lineTo(EDGE, i * 150)
      c.stroke()
    }
    c.lineJoin = 'round'
    c.lineCap = 'round'
    for (const r of roads) if (!r.dirt) stroke(c, r, '#534256', r.bridge ? 34 : r.coast || r.width > 17 ? 23 : 17)
    for (const r of roads) {
      if (r.dirt) {
        stroke(c, r, '#925844', 12)
        c.setLineDash([9, 10])
        stroke(c, r, '#ffdbaa', 4.91)
        c.setLineDash([])
      } else stroke(c, r, r.bridge ? '#f6de99' : '#ffefcd', r.bridge ? 19 : r.coast || r.width > 17 ? 13 : 10)
    }
  }
  point(u: number, v: number): Point {
    const { x, z, span } = this.frame
    return { x: x + (u - 0.5) * span, z: z + (v - 0.5) * span }
  }
  // Use the same map-space positions for mouse, touch and the painted symbols.
  pick(p:Point):AtlasHit|undefined {
    let hit:Marker|undefined,score=Infinity
    for(const m of this.markers){
      const d=dist(m,p)
      if(d<=m.hitRadius && d<score){
        hit=m
        score=d
      }
    }
    return hit??this.markers.find(m=>dist(m.point,p)<m.hitRadius*.354)
  }
  base(c: Ctx) {
    c.drawImage(this.page, -EDGE, -EDGE, range, range)
  }
  // A 384px crop is enough for a full turn at top speed. Refresh the crop only
  // when the radar nears its edge, rather than sampling the entire atlas each frame.
  private radarBase(c:Ctx,p:Point,radius:number) {
    const mid=this.tileCenter
    if(Math.max(Math.abs(p.x-mid.x),Math.abs(p.z-mid.z))+radius+2>=tileRadius){
      mid.x=Math.round(p.x/8)*8
      mid.z=Math.round(p.z/8)*8
      const tile=this.tile.getContext('2d')!,w=this.tile.width
      tile.fillStyle=sea
      tile.fillRect(0,0,w,w)
      tile.drawImage(this.page,(mid.x+EDGE-tileRadius)*density,(mid.z+EDGE-tileRadius)*density,w,w,0,0,w,w)
    }
    c.drawImage(this.tile,mid.x-tileRadius,mid.z-tileRadius,tileRadius*2,tileRadius*2)
  }
  paint(sim: Simulation, canvas: HTMLCanvasElement) {
    this.markers.length=0
    const index=this.selection
    const race=this.exhibit||this.challenges||this.overview?undefined:races[index]
    this.displayAll=!!race&&race.path.points.some(p=>!this.contains(p))
    const frame=this.frame,{x,z,span}=frame
    const c=canvas.getContext('2d')!,s=canvas.width/span
    const mpp=span/(canvas.clientWidth||canvas.width*.5)
    c.setTransform(s,0,0,s,canvas.width*.5-x*s,canvas.height*.5-z*s)
    c.lineCap='round'
    c.lineJoin='round'
    this.base(c)
    if(this.overview||this.displayAll){
      const size=clamp(8*mpp,119,173)
      const blocked:Disc[]=[{x:sim.car.x,z:sim.car.z,radius:size*1.32}]
      if(sim.nav&&this.overview){
        stroke(c,sim.nav.route,ink,66)
        stroke(c,sim.nav.route,cyan,35)
        blocked.push({...sim.nav.point,radius:size})
      }
      if(race){
        stroke(c,race.path,ink,76)
        stroke(c,race.path,race.color,49)
        blocked.push({...race.spawn,radius:1.6*size})
        if(!race.circuit)blocked.push({...race.path.points.at(-1)!,radius:size})
      }
      overviewNames(c,this.overview?this.region:-1,mpp,blocked)
      if(race){
        flag(c,race.spawn,size,race.color,true)
        if(!race.circuit)target(c,race.path.points.at(-1)!,size)
      }else if(sim.nav)target(c,sim.nav.point,size)
      player(c,sim.car,sim.car.h,size)
      return
    }

    const unit=clamp(12.8*mpp,span*.0207,span*.031)
    const reserved:Disc[]=[{x:sim.car.x,z:sim.car.z,radius:unit*1.098}]
    if(race){
      stroke(c,race.path,'#312540',unit*.815)
      stroke(c,race.path,race.color,unit*.522)
      for(let i=unit*3.53;i<race.path.length;i+=unit*3.53){
        const p=race.path.at(i)
        c.save()
        c.translate(p.x,p.z)
        c.rotate(p.h)
        c.scale(unit,unit)
        c.beginPath()
        c.moveTo(-.183,.147)
        c.lineTo(0,-.167)
        c.lineTo(.183,.147)
        c.strokeStyle='#392b41'
        c.lineWidth=.107
        c.stroke()
        c.restore()
      }
      if(!race.circuit){
        const end=race.path.points.at(-1)!
        target(c,end,unit*.826)
        reserved.push({...end,radius:unit*.854})
      }
    }else if(sim.nav){
      stroke(c,sim.nav.route,'#24243e',unit*.696)
      stroke(c,sim.nav.route,cyan,unit*.41)
    }
    const add=(kind:AtlasHit['kind'],point:Point,index:number,r:number)=>{
      if(!this.contains(point))return
      const radius=r*unit
      const pos=markerPosition(point,radius,frame,unit,reserved)
      const marker={kind,index,point,x:pos.x,z:pos.z,radius,hitRadius:Math.max(radius*1.21,unit*.81)}
      reserved.push(marker)
      this.markers.push(marker)
    }
    // Allocate the symbols in a stable order so changing the selection never
    // makes an adjacent target jump away from the pointer.
    if(this.challenges){
      for(const zone of zones){
        if(!this.contains(zone.path.at(0)))continue
        stroke(c,zone.path,ink,unit*.667)
        stroke(c,zone.path,'#ca82ea',unit*.413)
      }
      stunts.forEach((a,i)=>add('place',a.pose,i,1.19))
    }else if(this.exhibit){
      landmarks.forEach((a,i)=>{
        const site=wildAt(a.pose)
        if(!!site!==this.wild||!this.contains(a.pose))return
        if(site){
          for(const path of site.paths){
            stroke(c,path,'#544138bc',unit*.441)
            c.setLineDash([unit*.35,unit*.37])
            stroke(c,path,'#fff4a6',unit*.214)
            c.setLineDash([])
          }
        }
        add('place',a.pose,i,1.19)
      })
    }else races.forEach((r,i)=>add('event',r.spawn,i,1.26))
    if(!this.challenges){
      traps.forEach((a,i)=>add('trap',a.pose,i,.663))
      ramps.forEach(([p],i)=>add('ramp',p,i,.663))
    }
    boards.forEach((a,i)=>{if(!sim.save.boards[i])add('board',a,i,.329)})
    const pinned=this.pin&&!this.markers.some(m=>m.kind==='place'&&m.point===this.pin)
    if(this.pin&&pinned)reserved.push({...this.pin,radius:unit})
    localNames(c,frame,this.region,unit,reserved,sim.climate.hour)

    for(const m of this.markers){
      if(dist(m,m.point)<.01)continue
      c.beginPath()
      c.moveTo(m.point.x,m.point.z)
      c.lineTo(m.x,m.z)
      c.strokeStyle=cream
      c.lineWidth=unit*.17
      c.stroke()
      c.strokeStyle=ink
      c.lineWidth=unit*.08
      c.stroke()
      dot(c,m.point.x,m.point.z,unit*.129,ink)
    }
    for(const m of this.markers){
      const i=m.index
      switch(m.kind){
        case 'event':
          flag(c,m,i===index?unit*1.17:unit,races[i].color,i===index,sim.save.medals[i]>0)
          break
        case 'place':{
          const color=this.challenges?stunts[i].color:sim.save.visited[i]?'#82f0c4':'#ffdc57'
          if(this.pin===m.point)dot(c,m.x,m.z,unit*1.58,'#fff3cb88',cream,unit*.139)
          dot(c,m.x,m.z+unit*.112,unit*1.041,ink)
          dot(c,m.x,m.z,unit,color,ink,unit*.137)
          c.fillStyle=ink
          c.font='900 '+unit*1.056+'px Arial,sans-serif'
          c.fillText(String(i+1),m.x,m.z+unit*.068)
          break
        }
        case 'trap':
          dot(c,m.x,m.z,m.radius,'#46aaf0',ink,unit*.107)
          c.fillStyle=cream
          c.fillRect(m.x-unit*.377,m.z-unit*.22,unit*.754,unit*.44)
          dot(c,m.x,m.z,unit*.17,ink)
          break
        case 'ramp':
          dot(c,m.x,m.z,m.radius,'#f47c47',ink,unit*.107)
          c.fillStyle=cream
          c.beginPath()
          c.moveTo(m.x-unit*.387,m.z+unit*.222)
          c.lineTo(m.x+unit*.313,m.z-unit*.289)
          c.lineTo(m.x+unit*.313,m.z+unit*.222)
          c.fill()
          break
        case 'board':
          dot(c,m.x,m.z,m.radius,'#ffeb5c',ink,unit*.102)
      }
    }
    if(this.pin&&pinned)target(c,this.pin,unit)
    player(c,sim.car,sim.car.h,unit*.841)
  }
  radar(sim: Simulation, now: number) {
    if (now - this.last < 34) return
    this.last = now
    const d = sim.car,
      c = this.mini.getContext('2d')!,
      r = this.mini.width / 2
    const radius=202+sim.speed*.31
    const mapScale = r/radius
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, r * 2, r * 2)
    c.save()
    c.beginPath()
    c.arc(r, r, r - 2, 0, TAU)
    c.clip()
    c.fillStyle = sea
    c.fillRect(0, 0, r * 2, r * 2)
    c.translate(r, r)
    c.scale(mapScale, mapScale)
    c.rotate(-d.h)
    c.translate(-d.x, -d.z)
    c.lineCap = 'round'
    c.lineJoin = 'round'
    this.radarBase(c,d,radius)
    if (sim.journey) {
      const j = sim.journey,
        spec = adventures[j.id]
      if (j.id !== 2) {
        stroke(c, spec.path, ink, 27)
        stroke(c, spec.path, REGIONS[j.id].color, 16)
        flag(c, spec.end, 18, '#f9f394', false)
      }
      for (const [i, q] of spec.marks.entries()) {
        if (foundMark(j, i) || i < j.next || dist(q,d)>radius+14) continue
        dot(c, q.x, q.z, j.id === 2 ? 9.6 : 7.89, j.id===6?'#6cecfa':j.id===5?'#64ffcf':'#ffda50', ink, 2.8)
      }
      target(c, targetOf(j, d), 17)
    } else if (sim.race && sim.run) {
      const p = sim.race.path
      stroke(c, p, '#51323f', 25)
      stroke(c, p, '#ffbe2c', 16)
      for (const rival of sim.run.rivals) if(!rival.finish) dot(c, rival.x, rival.z, 8, '#ed6360', '#371f34', 3)
      const q = p.at(sim.race.gates[sim.run.gate] ?? p.length)
      dot(c, q.x, q.z, 14, '#ebff5c', '#36273d', 4)
    } else {
      if (sim.nav) {
        stroke(c, sim.nav.route, ink, 27)
        stroke(c, sim.nav.route, cyan, 18)
        target(c, sim.nav.point, 24)
      }
      boards.forEach((q, i) => {
        if (!sim.save.boards[i]&&dist(q,d)<radius+12) dot(c, q.x, q.z, 6, '#ffe860', ink, 2.51)
      })
      for (const z of zones) {
        if(dist(d,z.path.at(0))>radius+z.path.length+11)continue
        stroke(c, z.path, '#704e92', 19)
        stroke(c, z.path, '#e4a0ff', 10)
      }
      for (const trap of traps)if(dist(d,trap.pose)<radius+14)dot(c, trap.pose.x, trap.pose.z, 11, '#58beff', ink, 3)
      for (const [p] of ramps)if(dist(d,p)<radius+14) dot(c, p.x, p.z, 11, '#ff8456', ink, 3)
      for (let i = 0; i < landmarks.length; i++)
        if (!sim.save.visited[i]&&dist(d,landmarks[i].pose)<radius+12) dot(c, landmarks[i].pose.x, landmarks[i].pose.z, 8, cream, ink, 2.54)
      for (const [i, p] of outposts.entries()) {
        if (dist(p, d) > radius+18) continue
        dot(c, p.x, p.z, 13.27, REGIONS[i].color, ink, 3)
        c.save()
        c.translate(p.x, p.z)
        c.rotate(d.h)
        c.fillStyle = ink
        c.fillRect(-6, -7, 12, 14)
        c.fillStyle = cream
        c.fillRect(-4, -5, 8, 3)
        c.restore()
      }
      for (const race of races) {
        if(dist(race.spawn,d)>radius*1.18)continue
        c.save()
        c.translate(race.spawn.x, race.spawn.z)
        c.rotate(d.h)
        flag(c, { x: 0, z: 0 }, (r / mapScale) * 0.15, race.color, false)
        c.restore()
      }
    }
    if (!sim.inEvent && !sim.tour)
      for (const a of sim.locals) if (dist(a, d) < 195) dot(c, a.x, a.z, 4.45, '#fff', ink, 1.657)
    c.restore()
    player(c, { x: r, z: r }, 0, r * 0.153)
    const x = r - Math.sin(d.h) * r * 0.834,
      y = r - Math.cos(d.h) * r * 0.834
    dot(c, x, y, r * 0.114, ink)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = cream
    c.font = '900 ' + r * 0.155 + 'px Arial'
    c.fillText('N', x, y + 1)
  }
}
const cyan = '#73fff0'
