export async function saveFile(blob,name){
  if(window.Capacitor?.isNativePlatform?.()){
    const [{Filesystem,Directory},{Share}]=await Promise.all([import('@capacitor/filesystem'),import('@capacitor/share')])
    const path='pickq/'+name
    const base={path,directory:Directory.Cache}
    const chunk=768*1024
    for(let start=0;start<blob.size;start+=chunk){
      const data=await new Promise((resolve,reject)=>{
        const reader=new FileReader()
        reader.onload=()=>resolve(reader.result.split(',')[1])
        reader.onerror=()=>reject(reader.error)
        reader.readAsDataURL(blob.slice(start,start+chunk))
      })
      if(!start)await Filesystem.writeFile({...base,data,recursive:true})
      else await Filesystem.appendFile({...base,data})
    }
    const {uri}=await Filesystem.getUri(base)
    await Share.share({title:name,files:[uri]})
    return
  }
  const a=document.createElement('a')
  a.download=name
  a.href=URL.createObjectURL(blob)
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
