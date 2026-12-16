import { crawlSiteAsync } from "./crawl";

async function main() {
    const args = process.argv.slice(2);

    if (args.length < 1) {
        console.error("Error: No website URL provided.");
        process.exit(1);
    }

    if (args.length > 3) {
        console.error("Error: Too many arguments provided.");
        process.exit(1);
    }

    const baseURL = args[0];
    const maxConcurrency = args[1] ? Number(args[1]) : 5;
    const maxPages = args[2] ? Number(args[2]) : 100;

    if (Number.isNaN(maxConcurrency) || maxConcurrency < 1) {
        console.error("Error: maxConcurrency must be a positive number.");
        process.exit(1);
    }

    if (Number.isNaN(maxPages) || maxPages < 1) {
        console.error("Error: maxPages must be a positive number.");
        process.exit(1);
    }

    console.log(
        `Starting crawl of: ${baseURL} (maxConcurrency=${maxConcurrency}, maxPages=${maxPages})`,
    );

    const pages = await crawlSiteAsync(baseURL, maxConcurrency, maxPages);

    console.log("Finished crawling.");
    const firstPage = Object.values(pages)[0];
    if (firstPage) {
        console.log(
            `First page record: ${firstPage["url"]} - ${firstPage["heading"]}`,
        );
    }

    process.exit(0);
}

main();