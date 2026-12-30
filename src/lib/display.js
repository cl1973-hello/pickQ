export const fonts={system:'system-ui,sans-serif',serif:'"Noto Serif SC","Noto Serif CJK SC","Songti SC",SimSun,serif'}
export function displayPrefs(p){
  const mode=['light','dark','system'].includes(p?.themeMode)?p.themeMode:p?.oled||p?.dark?'dark':'light'
  return {themeMode:mode,font:Object.hasOwn(fonts,p?.font)?p.font:'system',readingFlow:p?.readingFlow==='horizontal'?'horizontal':'vertical',aiImportSelected:p?.aiImportSelected===true,oled:false}
}
