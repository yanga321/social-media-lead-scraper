/**
 * Social Media Lead Scraper for Loan Marketers
 * 
 * This Apify actor scrapes leads from social media platforms (Threads, Facebook)
 * by extracting commenter information from posts. It's designed to help loan
 * marketers identify potential customers who express interest in loans or financing.
 */

import { Actor, log } from 'apify';
import { PlaywrightCrawler } from 'crawlee';
import { threadsScraper } from './scrapers/threads.js';
import { facebookScraper } from './scrapers/facebook.js';
import { filterLeads, enrichLeads, DEFAULT_LOAN_KEYWORDS } from './utils/leadFilter.js';

// Initialize the Actor
await Actor.init();

try {
    // Get input configuration
    const input = await Actor.getInput() ?? {};
    
    const {
        platform = 'threads',
        postUrls = [],
        maxComments = 100,
        filterByKeywords = true,
        customKeywords = [],
        includeReplies = true,
        proxyConfiguration: proxyConfig,
        maxConcurrency = 5,
    } = input;

    // Validate input
    if (!postUrls || postUrls.length === 0) {
        throw new Error('No post URLs provided. Please provide at least one post URL to scrape.');
    }

    log.info('Starting Social Media Lead Scraper', {
        platform,
        postCount: postUrls.length,
        maxComments,
        filterByKeywords,
        includeReplies,
    });

    // Prepare keywords for filtering
    const keywords = customKeywords.length > 0 
        ? [...DEFAULT_LOAN_KEYWORDS, ...customKeywords]
        : DEFAULT_LOAN_KEYWORDS;

    log.info(`Using ${keywords.length} keywords for lead filtering`);

    // Create proxy configuration
    const proxyConfiguration = proxyConfig 
        ? await Actor.createProxyConfiguration(proxyConfig)
        : undefined;

    // Select the appropriate scraper based on platform
    const scraperConfig = {
        maxComments,
        filterByKeywords,
        keywords,
        includeReplies,
    };

    let scraper;
    switch (platform.toLowerCase()) {
        case 'threads':
            scraper = threadsScraper;
            break;
        case 'facebook':
            scraper = facebookScraper;
            break;
        default:
            throw new Error(`Unsupported platform: ${platform}. Supported platforms: threads, facebook`);
    }

    // Create the Playwright crawler
    const crawler = new PlaywrightCrawler({
        proxyConfiguration,
        maxConcurrency,
        requestHandlerTimeoutSecs: 120,
        navigationTimeoutSecs: 60,
        
        // Browser launch options
        launchContext: {
            launchOptions: {
                headless: true,
                args: [
                    '--disable-gpu',
                    '--no-sandbox',
                    '--disable-setuid-sandbox',
                    '--disable-dev-shm-usage',
                ],
            },
        },

        // Pre-navigation hook to set up the page
        preNavigationHooks: [
            async ({ page }) => {
                // Set a realistic viewport
                await page.setViewportSize({ width: 1280, height: 800 });
                
                // Set user agent to avoid detection
                await page.setExtraHTTPHeaders({
                    'Accept-Language': 'en-US,en;q=0.9',
                });
            },
        ],

        // Main request handler
        requestHandler: async (context) => {
            const { request, page } = context;
            const url = request.url;
            
            log.info(`Processing: ${url}`);
            
            try {
                // Use the platform-specific scraper
                const leads = await scraper(page, url, scraperConfig);
                
                // Filter leads if enabled
                const filteredLeads = filterByKeywords 
                    ? filterLeads(leads, keywords)
                    : leads;

                // Enrich leads with scores and categories
                const enrichedLeads = enrichLeads(filteredLeads, keywords);

                log.info(`Found ${leads.length} comments, ${filteredLeads.length} qualified leads`);

                // Push data to the dataset
                for (const lead of enrichedLeads) {
                    await Actor.pushData({
                        ...lead,
                        platform,
                        sourceUrl: url,
                        scrapedAt: new Date().toISOString(),
                    });
                }
            } catch (error) {
                log.error(`Error scraping ${url}: ${error.message}`);
                throw error;
            }
        },

        // Handle failed requests
        failedRequestHandler: async ({ request }, error) => {
            log.error(`Request ${request.url} failed: ${error.message}`);
        },
    });

    // Prepare URLs for crawling
    const requests = postUrls.map(url => ({
        url: typeof url === 'string' ? url : url.url,
        userData: { platform },
    }));

    // Run the crawler
    await crawler.run(requests);

    log.info('Scraping completed successfully!');

} catch (error) {
    log.error('Actor failed:', error);
    throw error;
} finally {
    // Gracefully exit the Actor
    await Actor.exit();
}
