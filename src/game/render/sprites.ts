import type { SpriteDef } from '../core/mode'

// An SVG drawn with drawImage every frame is re-rasterized each time, which is slow on phones. Rasterize once into
// an offscreen canvas at the screen's pixel ratio, then draw that.
export type Sprite = { canvas: HTMLCanvasElement; width: number; height: number }

export const rasterize = async (def: SpriteDef, dpr: number): Promise<Sprite> => {
  const image = new Image()
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(def.svg)}`
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(def.width * dpr)
  canvas.height = Math.ceil(def.height * dpr)
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
  return { canvas, width: def.width, height: def.height }
}
