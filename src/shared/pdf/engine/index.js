import { getDocument, GlobalWorkerOptions } from './pdf.min.mjs'
import workerUrl from './pdf.worker.mjs?worker&url'

const assets = import.meta.glob([
  './cmaps/*.bcmap', './standard_fonts/*.{pfb,ttf}', './wasm/{jbig2,openjpeg}.wasm',
], { eager: true, query: '?url', import: 'default' })
const dirs = { cMapUrl: 'cmaps', standardFontDataUrl: 'standard_fonts', wasmUrl: 'wasm' }

class PdfDataFactory {
  async fetch({ kind, filename }) {
    const url = assets[`./${dirs[kind]}/${filename}`]
    if (!url) throw new Error(`Unknown PDF asset: ${filename}`)
    const response = await fetch(url)
    if (!response.ok) throw new Error(`Unable to load PDF asset: ${filename}`)
    return new Uint8Array(await response.arrayBuffer())
  }
}

GlobalWorkerOptions.workerSrc = new URL(workerUrl, document.baseURI).href

export function loadPdf(url, withCredentials = false) {
  return getDocument({
    url,
    withCredentials,
    isEvalSupported: false,
    enableXfa: false,
    BinaryDataFactory: PdfDataFactory,
    useWorkerFetch: false,
    // Enable these PDF.js resources; the factory and bundled worker resolve their real URLs.
    cMapUrl: '/',
    standardFontDataUrl: '/',
    wasmUrl: '/',
    iccUrl: '/',
  })
}
