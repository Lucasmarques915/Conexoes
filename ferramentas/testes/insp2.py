import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(); pg=await (await b.new_context(service_workers='block',viewport={'width':360,'height':740})).new_page()
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(1200)
        await pg.evaluate("App.go('newProfile',{},{reset:true})"); await pg.wait_for_timeout(900)
        print(await pg.evaluate("""(()=>{const el=document.querySelector('form.card'); const b=el.getBoundingClientRect(); const out=[]; const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT); let n; while((n=w.nextNode())){ if(!n.textContent.trim())continue; const r=document.createRange(); r.selectNodeContents(n); for(const q of r.getClientRects()) if(q.right>b.right+1||q.left<b.left-1) out.push([n.textContent.slice(0,40), n.parentElement.tagName, n.parentElement.className, Math.round(q.left), Math.round(q.right), Math.round(b.right)]);} return out})()"""))
        await pg.screenshot(path='/tmp/np.png', full_page=True)
        await b.close()
asyncio.run(main())
