// Source is the approved 1024px artwork. Center the visible lettering, including the Q tail.
const fs = require('node:fs')
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright')
const res = 'android/app/src/main/res'
;(async () => {
  const browser = await chromium.launch({channel:'chrome'})
  try {
    const page = await browser.newPage()
    await page.evaluate(async src=>{
      window.art = new Image()
      art.src=src
      await art.decode()
    },'data:image/png;base64,'+fs.readFileSync('scripts/pickq-android.png').toString('base64'))
    const render = async (file,size,width,round=false)=>{
      const png = await page.evaluate(({size,width,round})=>{
        const canvas=document.createElement('canvas')
        canvas.width=canvas.height=size
        const ctx=canvas.getContext('2d')
        if(round){
          ctx.arc(size/2,size/2,size/2,0,Math.PI*2)
          ctx.clip()
        }
        ctx.fillStyle='white'
        ctx.fillRect(0,0,size,size)
        ctx.imageSmoothingQuality='high'
        ctx.drawImage(art,size/2-width*528/1024,size/2-width*523/1024,width,width)
        return canvas.toDataURL().split(',')[1]
      },{size,width,round})
      fs.writeFileSync(file,Buffer.from(png,'base64'))
    }
    for(const [bucket,d] of Object.entries({mdpi:1,hdpi:1.5,xhdpi:2,xxhdpi:3,xxxhdpi:4})) {
      const path=res+'/mipmap-'+bucket+'/ic_launcher'
      await render(path+'.png',48*d,48*d)
      await render(path+'_round.png',48*d,42*d,true)
      await render(path+'_foreground.png',108*d,63*d)
    }
    // 480px artwork on the 1080px preview, at the target phone's 3.375 density.
    fs.mkdirSync(res+'/drawable-xxxhdpi',{recursive:true})
    await render(res+'/drawable-xxxhdpi/pickq_wordmark.png',288*4,142*4)
  } finally {await browser.close()}
})()
