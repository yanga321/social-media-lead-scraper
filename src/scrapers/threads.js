/**
 * Threads Scraper Module
 * 
 * Scrapes comments and user information from Threads posts.
 * Threads is Meta's Twitter alternative, accessible at threads.net
 */

import { log } from 'apify';

/**
 * Extracts comments and user data from a Threads post
 * @param {import('playwright').Page} page - Playwright page instance
 * @param {string} url - The Threads post URL
 * @param {Object} config - Scraper configuration
 * @returns {Promise<Array>} Array of lead objects
 */
export async function threadsScraper(page, url, config) {
    const { maxComments, includeReplies } = config;
    const leads = [];

    try {
        log.info(`Navigating to Threads post: ${url}`);
        
        // Navigate to the post
        await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
        
        // Wait for the page to load
        await page.waitForTimeout(3000);

        // Check if login is required
        const loginPrompt = await page.$('text=Log in');
        if (loginPrompt) {
            log.warning('Threads requires login for full access. Some data may be limited.');
        }

        // Wait for comments to load
        await page.waitForSelector('[data-pressable-container="true"]', { timeout: 10000 }).catch(() => {
            log.warning('Comment container not found, trying alternative selectors');
        });

        // Scroll to load more comments
        let previousHeight = 0;
        let scrollAttempts = 0;
        const maxScrollAttempts = Math.ceil(maxComments / 10) || 10;

        while (scrollAttempts < maxScrollAttempts) {
            // Get current scroll height
            const currentHeight = await page.evaluate(() => document.body.scrollHeight);
            
            if (currentHeight === previousHeight) {
                // Try clicking "View more replies" buttons
                const viewMoreButtons = await page.$$('text=View more replies');
                if (viewMoreButtons.length > 0 && includeReplies) {
                    for (const button of viewMoreButtons.slice(0, 3)) {
                        try {
                            await button.click();
                            await page.waitForTimeout(1500);
                        } catch (e) {
                            // Button might have been removed
                        }
                    }
                } else {
                    break;
                }
            }

            previousHeight = currentHeight;
            await page.evaluate(() => window.scrollBy(0, 800));
            await page.waitForTimeout(1500);
            scrollAttempts++;
        }

        // Extract comments using multiple selector strategies
        const comments = await page.evaluate((config) => {
            const results = [];
            
            // Strategy 1: Look for comment containers
            const commentContainers = document.querySelectorAll('[data-pressable-container="true"]');
            
            commentContainers.forEach((container, index) => {
                if (results.length >= config.maxComments && config.maxComments > 0) return;
                
                try {
                    // Extract username
                    const usernameEl = container.querySelector('a[href*="/@"]') || 
                                      container.querySelector('span[dir="auto"]');
                    const username = usernameEl?.textContent?.trim() || '';
                    
                    // Extract profile URL
                    const profileLink = container.querySelector('a[href*="/@"]');
                    const profileUrl = profileLink?.href || '';
                    
                    // Extract comment text
                    const textElements = container.querySelectorAll('span[dir="auto"]');
                    let commentText = '';
                    textElements.forEach(el => {
                        const text = el.textContent?.trim();
                        if (text && text.length > 10 && text !== username) {
                            commentText = text;
                        }
                    });
                    
                    // Extract timestamp
                    const timeEl = container.querySelector('time');
                    const timestamp = timeEl?.getAttribute('datetime') || timeEl?.textContent || '';
                    
                    // Extract engagement metrics
                    const likesEl = container.querySelector('[aria-label*="like"]');
                    const likes = likesEl?.textContent?.match(/\d+/)?.[0] || '0';
                    
                    if (username || commentText) {
                        results.push({
                            username: username.replace('@', ''),
                            displayName: username,
                            profileUrl,
                            commentText,
                            timestamp,
                            likes: parseInt(likes) || 0,
                            isReply: container.closest('[data-reply]') !== null,
                        });
                    }
                } catch (e) {
                    // Skip problematic elements
                }
            });

            // Strategy 2: Alternative extraction for newer Threads layout
            if (results.length === 0) {
                const articles = document.querySelectorAll('article, [role="article"]');
                articles.forEach((article, index) => {
                    if (index === 0) return; // Skip the main post
                    if (results.length >= config.maxComments && config.maxComments > 0) return;
                    
                    try {
                        const links = article.querySelectorAll('a');
                        let username = '';
                        let profileUrl = '';
                        
                        links.forEach(link => {
                            if (link.href?.includes('/@') || link.href?.includes('/profile/')) {
                                username = link.textContent?.trim() || '';
                                profileUrl = link.href;
                            }
                        });
                        
                        const textContent = article.textContent || '';
                        const commentText = textContent.substring(0, 500);
                        
                        if (username || commentText.length > 20) {
                            results.push({
                                username: username.replace('@', ''),
                                displayName: username,
                                profileUrl,
                                commentText: commentText.trim(),
                                timestamp: new Date().toISOString(),
                                likes: 0,
                                isReply: false,
                            });
                        }
                    } catch (e) {
                        // Skip problematic elements
                    }
                });
            }

            return results;
        }, { maxComments, includeReplies });

        // Filter out duplicates and empty entries
        const uniqueLeads = [];
        const seenUsers = new Set();

        for (const comment of comments) {
            const key = `${comment.username}-${comment.commentText.substring(0, 50)}`;
            if (!seenUsers.has(key) && (comment.username || comment.commentText)) {
                seenUsers.add(key);
                uniqueLeads.push({
                    ...comment,
                    platform: 'threads',
                });
            }
        }

        leads.push(...uniqueLeads);
        log.info(`Extracted ${leads.length} comments from Threads post`);

    } catch (error) {
        log.error(`Error scraping Threads: ${error.message}`);
        
        // Try to capture any visible data before failing
        try {
            const pageContent = await page.content();
            log.debug(`Page content length: ${pageContent.length}`);
        } catch (e) {
            // Ignore
        }
    }

    return leads;
}

export default threadsScraper;
