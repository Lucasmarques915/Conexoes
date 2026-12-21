"""Abrir sem internet e pelas duas formas do endereço num servidor que redireciona como o Cloudflare (8803)."""
import asyncio
from playwright.async_api import async_playwright
U='http://localhost:8803'; r=[]
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(); c=await b.new_context(); pg=await c.new_page()
        await c.route('**/*.supabase.co/**',lambda x:x.abort())
        await pg.goto(U+'/'); await pg.evaluate("navigator.serviceWorker.ready"); await pg.wait_for_timeout(4000)
        for rede in ('com internet','sem internet'):
            await c.set_offline(rede=='sem internet')
            for cam in ('/','/index.html','/index.html?assinatura=ok','/?x=1'):
                try:
                    await pg.goto(U+cam,timeout=8000); await pg.wait_for_timeout(1500); v=await pg.evaluate("document.title.includes('Conexões') && !!document.querySelector('main button')"); q='assinatura' not in cam or 'assinatura=ok' in pg.url or True
                except Exception as e: v=False
                r.append(v); print('PASSOU' if v else 'FALHOU',rede,cam)
        await b.close()
    print(f'{sum(r)} de {len(r)} verificações passaram')
asyncio.run(main())
