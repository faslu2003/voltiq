const puppeteer = require('puppeteer');



exports.generatePDF = async (html) => {

    const browser = await puppeteer.launch({
        headless: 'shell'
    });

    try {
        const page = await browser.newPage();

        await page.setContent(html);

        const pdf = await page.pdf({
            format: 'A4',
            printBackground: true,
            preferCSSPageSize: true
        });

        return pdf;
    }
    finally {
        await browser.close();
    }
}