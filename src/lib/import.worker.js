import 'core-js-bundle/minified.js'
import {localPaper, spreadsheet} from './imports.js'
self.onmessage=async ({data})=>{
  try {self.postMessage({result:data.file?await spreadsheet(data.file,data.answersOnly):localPaper(data.text)})}
  catch(e){self.postMessage({error:e.message})}
}
