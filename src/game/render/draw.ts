import type { GameMode } from '../core/mode'
import type { Point, TrackPath } from '../core/path'
import type { Sprite } from './sprites'

export type Scene = {
  // The stroke being drawn right now
  draft: Point[]
  path: TrackPath | null
  // Distance of the vehicle along the path
  vehicleAt: number
}

// Draws one frame in CSS px (the context is already scaled by the pixel ratio)
export const drawScene = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  scene: Scene,
  mode: GameMode,
  vehicle: Sprite | null,
) => {
  ctx.clearRect(0, 0, width, height)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  const { track } = mode

  if (scene.path) {
    const samples = scene.path.sample(track.sleeperStep)
    // Sleepers
    ctx.strokeStyle = track.sleeper
    ctx.lineWidth = 3
    ctx.beginPath()
    for (const s of samples) {
      const nx = -Math.sin(s.angle) * 9
      const ny = Math.cos(s.angle) * 9
      ctx.moveTo(s.x - nx, s.y - ny)
      ctx.lineTo(s.x + nx, s.y + ny)
    }
    ctx.stroke()
    // Two rails: a wide dark line with a lighter one on top leaves a double line
    const fine = scene.path.sample(4)
    const trace = () => {
      ctx.beginPath()
      fine.forEach((s, i) => (i ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y)))
      ctx.stroke()
    }
    ctx.strokeStyle = track.rail
    ctx.lineWidth = 9
    trace()
    ctx.strokeStyle = track.railGap
    ctx.lineWidth = 5
    trace()

    if (vehicle) {
      const at = scene.path.at(scene.vehicleAt)
      ctx.save()
      ctx.translate(at.x, at.y)
      ctx.rotate(at.angle)
      // The tram's wheels sit on the rails: anchor its lower edge on the line
      ctx.drawImage(vehicle.canvas, -vehicle.width / 2, -vehicle.height + 3, vehicle.width, vehicle.height)
      ctx.restore()
    }
  }

  if (scene.draft.length > 1) {
    ctx.strokeStyle = track.draft
    ctx.lineWidth = 3
    ctx.setLineDash([2, 8])
    ctx.beginPath()
    scene.draft.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
    ctx.stroke()
    ctx.setLineDash([])
  }
}
