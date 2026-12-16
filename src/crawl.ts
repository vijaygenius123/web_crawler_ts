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