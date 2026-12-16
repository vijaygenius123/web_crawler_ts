import {
    normalizeURL, getHeadingFromHTML, getFirstParagraphFromHTML, getURLsFromHTML, getImagesFromHTML,
    extractPageData
} from "./crawl";


test('returns url without protocol (https)', () => {
    expect(normalizeURL('https://www.boot.dev/blog/path')).toBe('www.boot.dev/blog/path')
})

test('returns url without protocol (https) with trailing slash ', () => {
    expect(normalizeURL('https://www.boot.dev/blog/path/')).toBe('www.boot.dev/blog/path')
})


test('returns url without protocol (http)', () => {
    expect(normalizeURL('http://www.boot.dev/blog/path')).toBe('www.boot.dev/blog/path')
})

test('returns url without protocol (http) with trailing slash ', () => {
    expect(normalizeURL('http://www.boot.dev/blog/path/')).toBe('www.boot.dev/blog/path')
})

test("getHeadingFromHTML basic", () => {
    const inputBody = `<html><body><h1>Test Title</h1></body></html>`;
    const actual = getHeadingFromHTML(inputBody);
    const expected = "Test Title";
    expect(actual).toEqual(expected);
});

test("getFirstParagraphFromHTML main priority", () => {
    const inputBody = `
    <html><body>
      <p>Outside paragraph.</p>
      <main>
        <p>Main paragraph.</p>
      </main>
    </body></html>
  `;
    const actual = getFirstParagraphFromHTML(inputBody);
    const expected = "Main paragraph.";
    expect(actual).toEqual(expected);
});

test('getFirstParagraphFromHTML falls back to first p without main', () => {
    const inputBody = `<html><body><p>First.</p><p>Second.</p></body></html>`
    expect(getFirstParagraphFromHTML(inputBody)).toEqual('First.')
})

test('getFirstParagraphFromHTML returns text without nested tags', () => {
    const inputBody = `<html><body><main><p>Hello <strong>world</strong>!</p></main></body></html>`
    expect(getFirstParagraphFromHTML(inputBody)).toEqual('Hello world!')
})

test('getFirstParagraphFromHTML returns empty string when no paragraph', () => {
    const inputBody = `<html><body><h1>Only a title</h1></body></html>`
    expect(getFirstParagraphFromHTML(inputBody)).toEqual('')
})


test("getURLsFromHTML absolute", () => {
    const inputURL = "https://crawler-test.com";
    const inputBody = `<html><body><a href="/path/one"><span>Boot.dev</span></a></body></html>`;

    const actual = getURLsFromHTML(inputBody, inputURL);
    const expected = ["https://crawler-test.com/path/one"];

    expect(actual).toEqual(expected);
});


test("getImagesFromHTML relative", () => {
    const inputURL = "https://crawler-test.com";
    const inputBody = `<html><body><img src="/logo.png" alt="Logo"></body></html>`;

    const actual = getImagesFromHTML(inputBody, inputURL);
    const expected = ["https://crawler-test.com/logo.png"];

    expect(actual).toEqual(expected);
});


test("extractPageData basic", () => {
    const inputURL = "https://crawler-test.com";
    const inputBody = `
    <html><body>
      <h1>Test Title</h1>
      <p>This is the first paragraph.</p>
      <a href="/link1">Link 1</a>
      <img src="/image1.jpg" alt="Image 1">
    </body></html>
  `;

    const actual = extractPageData(inputBody, inputURL);
    const expected = {
        url: "https://crawler-test.com",
        heading: "Test Title",
        first_paragraph: "This is the first paragraph.",
        outgoing_links: ["https://crawler-test.com/link1"],
        image_urls: ["https://crawler-test.com/image1.jpg"],
    };

    expect(actual).toEqual(expected);
});