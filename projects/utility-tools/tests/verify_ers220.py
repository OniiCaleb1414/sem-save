import asyncio
from playwright.async_api import async_playwright
import os
import subprocess
import time

async def verify_ers220():
    # Server is already started in bash

    async with async_playwright() as p:
        browser = await p.chromium.launch()
        page = await browser.new_page()

        try:
            # Navigate to dashboard
            await page.goto("http://127.0.0.1:8000/dashboard.html")

            # Wait for any module to appear to ensure JS loaded
            await page.wait_for_selector(".subject-card")

            # Find ERS220 stats line (which is what we click to expand) and click it
            await page.click(".subject-card:has-text('ERS 220') .stats")

            # Take a screenshot of the expanded module
            await page.screenshot(path="ers220_initial.png")

            # Input some marks to verify calculation
            # Semester Test 1 (35%) - first input in assessment section
            # Indices for updateMark are: ERS220, 0 (Semester Mark), 0 (ST1)
            inputs = await page.query_selector_all(".subject-card:has-text('ERS 220') .mark-input")

            # Re-fetch inputs after expansion to be sure
            inputs = await page.query_selector_all(".subject-card:has-text('ERS 220') .mark-input")

            # Set ST1 to 80%
            await inputs[0].fill("80")
            await inputs[0].press("Enter")
            await page.wait_for_timeout(1000) # Wait for update

            # Re-fetch as DOM might change on update
            inputs = await page.query_selector_all(".subject-card:has-text('ERS 220') .mark-input")
            # Set ST2 to 70%
            await inputs[1].fill("70")
            await inputs[1].press("Enter")
            await page.wait_for_timeout(1000)

            inputs = await page.query_selector_all(".subject-card:has-text('ERS 220') .mark-input")
            # Set Class Tests to 90%
            await inputs[2].fill("90")
            await inputs[2].press("Enter")
            await page.wait_for_timeout(1000)

            inputs = await page.query_selector_all(".subject-card:has-text('ERS 220') .mark-input")
            # Set Labs to 100%
            await inputs[3].fill("100")
            await inputs[3].press("Enter")
            await page.wait_for_timeout(1000)

            inputs = await page.query_selector_all(".subject-card:has-text('ERS 220') .mark-input")
            # Set Practical Test to 60%
            await inputs[4].fill("60")
            await inputs[4].press("Enter")
            await page.wait_for_timeout(1000)

            # Expected Semester Mark Calculation:
            # 80*0.3 + 70*0.3 + 90*0.1 + 100*0.15 + 60*0.15
            # = 24 + 21 + 9 + 15 + 9 = 78.0

            inputs = await page.query_selector_all(".subject-card:has-text('ERS 220') .mark-input")
            # Set Exam to 75% (index 5)
            await inputs[5].fill("75")
            await inputs[5].press("Enter")
            await page.wait_for_timeout(1000)

            # Expected Final Mark:
            # (78.0 * 0.5) + (75 * 0.5) = 39 + 37.5 = 76.5

            # Screenshot of results
            await page.screenshot(path="ers220_calculated.png")

            # Verify the displayed marks
            summary_texts = await page.inner_text(".subject-card:has-text('ERS 220') .grade-summary")
            print(f"Summary text: {summary_texts}")

            if "Semester: 78.0%" in summary_texts and "Final: 76.5%" in summary_texts:
                print("ERS220 Calculation Verification: SUCCESS")
            else:
                print("ERS220 Calculation Verification: FAILED")

        finally:
            await browser.close()

if __name__ == "__main__":
    asyncio.run(verify_ers220())
