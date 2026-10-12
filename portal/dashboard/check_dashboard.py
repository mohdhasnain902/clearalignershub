import asyncio
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        # Test 1: Without login - should show blank dashboard
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context()
        page = await context.new_page()
        
        await page.goto('http://localhost:5174/dashboard')
        await page.wait_for_load_state('networkidle')
        await page.wait_for_timeout(1000)
        
        text = await page.evaluate('() => document.body.textContent?.slice(0, 500) || "No content"')
        print("=== WITHOUT LOGIN ===")
        print("TEXT:", repr(text))
        print("URL:", page.url)
        
        await browser.close()
        
        # Test 2: With login - should show data
        browser2 = await p.chromium.launch(headless=True)
        context2 = await browser2.new_context()
        page2 = await context2.new_page()
        
        await page2.goto('http://localhost:5174/login')
        await page2.wait_for_load_state('networkidle')
        await page2.fill('input[type="email"]', 'admin@clearalignershub.com')
        await page2.fill('input[type="password"]', 'admin123')
        await page2.click('button[type="submit"]')
        await page2.wait_for_timeout(2000)
        
        await page2.goto('http://localhost:5174/dashboard')
        await page2.wait_for_load_state('networkidle')
        await page2.wait_for_timeout(1000)
        
        text2 = await page2.evaluate('() => document.body.textContent?.slice(0, 500) || "No content"')
        print("\n=== WITH LOGIN ===")
        print("TEXT:", repr(text2))
        print("URL:", page2.url)
        
        await browser2.close()

asyncio.run(main())