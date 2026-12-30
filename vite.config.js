import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import {readdirSync,readFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {createRequire} from 'node:module'

const resolvePackage=createRequire(import.meta.url).resolve
const maps=join(dirname(resolvePackage('pdfjs-dist/package.json')),'cmaps')
const localResources={
  name:'pickq-local-resources',
  apply:'build',
  generateBundle(){
    const license=join(dirname(resolvePackage('@fontsource/noto-serif-sc/400.css')),'LICENSE')
    this.emitFile({type:'asset',fileName:'licenses/Noto-Serif-SC.txt',source:readFileSync(license)})
    for(const name of readdirSync(maps)){
      this.emitFile({type:'asset',fileName:'cmaps/'+name,source:readFileSync(join(maps,name))})
    }
  }
}

const tag = process.env.GITHUB_REF_NAME || ''
const version = /^v?\d+\.\d+\.\d+$/.test(tag) ? tag.replace(/^v/,'') : ''
export default defineConfig({
  // Flyme's WebView 70 drops entire @layer blocks and does not understand dvh.
  build: {target:'chrome70',cssTarget:'chrome70'},
  css: {postcss: {plugins: [{
    postcssPlugin: 'pickq-webview',
    OnceExit(root,{list}) {
      // WebView 70 drops the entire src descriptor on unquoted format(woff2).
      root.walkDecls('src',decl=>{
        decl.value=decl.value.replace(/\s+format\(woff2\)/gi,'')
      })
      // WebView 70 ignores logical shorthands. The app uses horizontal LTR layout.
      root.walkDecls(/^(padding|margin|inset)-(inline|block)$/, decl=>{
        const [base,axis]=decl.prop.split('-')
        const sides=axis==='inline'?['left','right']:['top','bottom']
        const values=list.space(decl.value)
        if(values.length>2)return
        sides.forEach((side,i)=>decl.cloneBefore({prop:base==='inset'?side:base+'-'+side,value:values[i]||values[0]}))
      })
      root.walkAtRules('layer', rule => rule.nodes ? rule.replaceWith(...rule.nodes.slice()) : rule.remove())
    }
  }]}},
  optimizeDeps:{entries:['index.html'],include:['read-excel-file/universal-single-thread','papaparse','katex','pdfjs-dist','pdfjs-dist/build/pdf.worker.mjs']},
  // WebView 70 only runs classic workers. Inline the lazy CSV/XLSX dependencies.
  worker:{format:'iife',rollupOptions:{output:{inlineDynamicImports:true}}},
  define: { 'import.meta.env.PICKQ_TAG': JSON.stringify(version) },
  plugins: [react(), tailwindcss(), localResources],
  server: {
    watch: { ignored: ['**/.shots/**','**/android/**'] },
    host: '127.0.0.1',
    port: 5180,
    strictPort: false
  }
})
