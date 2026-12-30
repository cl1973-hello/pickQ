// Workers have their own global scope. PDF.js uses Promise.try and modern URL APIs.
import 'core-js-bundle/minified.js'
import 'pdfjs-dist/build/pdf.worker.mjs'
