import {JSDOM} from 'jsdom'
import pLimit from "p-limit";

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

export interface ExtractedPageData {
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

export class ConcurrentCrawler {
    private baseURL: string;
    private pages: Record<string, ExtractedPageData>;
    private limit: <T>(fn: () => Promise<T>) => Promise<T>;
    private maxPages: number;
    private shouldStop: boolean;
    private allTasks: Set<Promise<void>>;
    private visited: Set<string>;

    constructor(
        baseURL: string,
        maxConcurrency: number = 5,
        maxPages: number = 100,
    ) {
        this.baseURL = baseURL;
        this.pages = {};
        this.limit = pLimit(maxConcurrency);
        this.maxPages = maxPages;
        this.shouldStop = false;
        this.allTasks = new Set();
        this.visited = new Set();
    }

    private addPageVisit(normalizedURL: string): boolean {
        if (this.shouldStop) {
            return false;
        }

        if (this.visited.has(normalizedURL)) {
            return false;
        }

        if (this.visited.size >= this.maxPages) {
            this.shouldStop = true;
            console.log("Reached maximum number of pages to crawl.");
            return false;
        }

        this.visited.add(normalizedURL);
        return true;
    }

    private async getHTML(currentURL: string): Promise<string> {
        return await this.limit(async () => {
            const response = await fetch(currentURL, {
                headers: {
                    "User-Agent": "BootCrawler/1.0",
                },
            });

            if (response.status >= 400) {
                throw new Error(`HTTP error ${response.status} on ${currentURL}`);
            }

            const contentType = response.headers.get("content-type");
            if (!contentType || !contentType.includes("text/html")) {
                throw new Error(`Non-HTML content-type (${contentType}) on ${currentURL}`);
            }

            return await response.text();
        });
    }

    private async crawlPage(currentURL: string): Promise<void> {
        if (this.shouldStop) {
            return;
        }

        const currentURLObj = new URL(currentURL);
        const baseURLObj = new URL(this.baseURL);
        if (currentURLObj.hostname !== baseURLObj.hostname) {
            return;
        }

        const normalizedURL = normalizeURL(currentURL);
        if (!this.addPageVisit(normalizedURL)) {
            return;
        }

        console.log(`Crawling: ${currentURL}`);
        let html = "";
        try {
            html = await this.getHTML(currentURL);
        } catch (err) {
            console.error(`Failed to fetch ${currentURL}:`, err);
            return;
        }

        if (this.shouldStop) {
            return;
        }

        const data = extractPageData(html, currentURL);
        this.pages[normalizedURL] = data;

        const crawlPromises: Promise<void>[] = [];
        for (const nextURL of data.outgoing_links) {
            if (this.shouldStop) {
                break;
            }
            const task = this.crawlPage(nextURL);
            this.allTasks.add(task);
            task.finally(() => {
                this.allTasks.delete(task);
            });
            crawlPromises.push(task);
        }

        await Promise.all(crawlPromises);
    }

    public async crawl(): Promise<Record<string, ExtractedPageData>> {
        const rootTask = this.crawlPage(this.baseURL);
        this.allTasks.add(rootTask);
        rootTask.finally(() => {
            this.allTasks.delete(rootTask);
        });

        await rootTask;
        return this.pages;
    }
}

export async function crawlSiteAsync(
    baseURL: string,
    maxConcurrency: number = 5,
    maxPages: number = 100,
): Promise<Record<string, ExtractedPageData>> {
    const crawler = new ConcurrentCrawler(baseURL, maxConcurrency, maxPages);
    return await crawler.crawl();
}