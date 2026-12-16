import {JSDOM} from 'jsdom'


export const normalizeURL = (url: string): string => {
    const urlObj = new URL(url)
    let fullPath = `${urlObj.hostname}${urlObj.pathname}`
    if (fullPath.endsWith('/')) {
        fullPath = fullPath.slice(0, -1)
    }
    return fullPath
}

function getDocument(html: string): Document {
    return new JSDOM(html).window.document
}


export function getHeadingFromHTML(html: string): string {
    const doc = getDocument(html)
    const heading = doc.querySelector('h1') ?? doc.querySelector('h2')
    return heading?.textContent.trim() ?? ''

}

export function getFirstParagraphFromHTML(html: string): string {
    const doc = getDocument(html)
    const p = doc.querySelector('main p') ?? doc.querySelector('p')
    return p?.textContent?.trim() ?? ''
}

export function getURLsFromHTML(html: string, baseURL: string): string[] {
    const doc = getDocument(html)
    const urls: string[] = []
    for (const a of doc.querySelectorAll('a')) {
        const href = a.getAttribute('href')
        if (!href) continue
        try {
            urls.push(new URL(href, baseURL).toString())
        } catch {
            // skip malformed hrefs
        }
    }
    return urls
}


export function getImagesFromHTML(html: string, baseURL: string): string[] {
    const doc = getDocument(html)
    const urls: string[] = []
    for (const a of doc.querySelectorAll('img')) {
        const href = a.getAttribute('src')
        if (!href) continue
        try {
            urls.push(new URL(href, baseURL).toString())
        } catch {
            // skip malformed hrefs
        }
    }
    return urls
}

interface ExtractedPageData {
    url: string;
    heading: string;
    first_paragraph: string;
    outgoing_links: string[];
    image_urls: string[];
}

export function extractPageData(html: string, pageURL: string): ExtractedPageData {
    return {
        url: pageURL,
        heading: getHeadingFromHTML(html), // replace with your previously built helper functions
        first_paragraph: getFirstParagraphFromHTML(html),
        outgoing_links: getURLsFromHTML(html, pageURL),
        image_urls: getImagesFromHTML(html, pageURL),
    };
}

export async function getHTML(url: string): Promise<string | undefined> {
    console.log(`Fetching HTML from: ${url}`);

    try {
        const response = await fetch(url, {
            headers: {
                "User-Agent": "BootCrawler/1.0",
            },
        });

        if (response.status >= 400) {
            console.error(`Error: HTTP status ${response.status}`);
            return;
        }

        const contentType = response.headers.get("content-type");
        if (!contentType || !contentType.includes("text/html")) {
            console.error(`Error: Non-HTML response (${contentType})`);
            return;
        }

        return await response.text();
    } catch (err) {
        console.error(`Error fetching ${url}:`, err);
    }
}

export async function crawlPage(
    baseURL: string,
    currentURL: string = baseURL,
    pages: Record<string, number> = {},
): Promise<Record<string, number>> {
    // 1. Stay on the same domain
    const currentURLObj = new URL(currentURL);
    const baseURLObj = new URL(baseURL);
    if (currentURLObj.hostname !== baseURLObj.hostname) {
        return pages;
    }

    // 2. Normalize the current URL and check if already visited
    const normalizedURL = normalizeURL(currentURL);
    if (pages[normalizedURL] > 0) {
        pages[normalizedURL]++;
        return pages;
    }

    // 3. First time seeing this page
    pages[normalizedURL] = 1;

    // 4. Fetch HTML and extract links
    console.log(`Crawling: ${currentURL}`);
    const html = await getHTML(currentURL);
    if (!html) {
        return pages;
    }

    const nextURLs = getURLsFromHTML(html, currentURL);

    // 5. Recursively crawl each discovered link
    for (const nextURL of nextURLs) {
        pages = await crawlPage(baseURL, nextURL, pages);
    }

    return pages;
}
