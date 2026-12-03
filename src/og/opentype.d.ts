// The part of opentype.js 2.x used for measuring text (the package ships no types; @types is not a dependency)
declare module 'opentype.js' {
  export interface Glyph {
    advanceWidth?: number
  }
  export interface Font {
    unitsPerEm: number
    charToGlyphIndex(char: string): number
    charToGlyph(char: string): Glyph
    getKerningValue(left: Glyph, right: Glyph): number
  }
  const opentype: { parse(buffer: ArrayBuffer): Font }
  export default opentype
}
