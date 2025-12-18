/**
 * Facebook Scraper Module
 * 
 * Scrapes comments and user information from Facebook posts.
 * Note: Facebook has strict anti-scraping measures, so this scraper
 * uses various techniques to extract publicly available data.
 */

import { log } from 'apify';

/**
 * Extracts comments and user data from a Facebook post
 * @param {import('playwright').Page} page - Playwright page instance
 * @param {string} url - The Facebook post URL
 * @param {Object} config - Scraper configuration
 * @returns {Promise<Array>} Array of lead objects
 */
export async function facebookScraper(page, url, config) {
    const { maxComments, includeReplies } = config;
    const leads = [];

    try {
        log.info(`Navigating to Facebook post: ${url}`);

        // Set cookies to appear as a regular visitor
        await page.context().addCookies([
            {
                name: 'locale',
                value: 'en_US',
                domain: '.facebook.com',
                path: '/',
            },
        ]);

        // Navigate to the post
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
        
        // Wait for initial content
        await page.waitForTimeout(3000);

        // Check for login wall and try to dismiss it
        try {
            const closeButton = await page.$('[aria-label="Close"]');
            if (closeButton) {
                await closeButton.click();
                await page.waitForTimeout(1000);
            }
        } catch (e) {
            // No login wall or couldn't close
        }

        // Try to click "See more comments" to load more
        let loadMoreAttempts = 0;
        const maxLoadAttempts = Math.ceil(maxComments / 20) || 5;

        while (loadMoreAttempts < maxLoadAttempts) {
            try {
                // Look for "View more comments" or similar buttons
                const viewMoreSelectors = [
                    'text=View more comments',
                    'text=See more comments',
                    'text=View previous comments',
                    '[aria-label*="more comments"]',
                    'text=View all',
                ];

                let clicked = false;
                for (const selector of viewMoreSelectors) {
                    const button = await page.$(selector);
                    if (button) {
                        await button.click();
                        await page.waitForTimeout(2000);
                        clicked = true;
                        break;
                    }
                }

                if (!clicked) break;
                loadMoreAttempts++;
            } catch (e) {
                break;
            }
        }

        // Expand replies if enabled
        if (includeReplies) {
            try {
                const replyButtons = await page.$$('text=View replies');
                for (const button of replyButtons.slice(0, 10)) {
                    try {
                        await button.click();
                        await page.waitForTimeout(1000);
                    } catch (e) {
                        // Button might have been removed
                    }
                }
            } catch (e) {
                // No reply buttons
            }
        }

        // Scroll to load more content
        for (let i = 0; i < 5; i++) {
            await page.evaluate(() => window.scrollBy(0, 500));
            await page.waitForTimeout(1000);
        }

        // Extract comments using multiple strategies
        const comments = await page.evaluate((config) => {
            const results = [];
            
            // Strategy 1: Modern Facebook layout
            const commentSelectors = [
                '[aria-label*="Comment by"]',
                '[data-testid="UFI2Comment/root_depth_0"]',
                '[role="article"]',
                'div[class*="comment"]',
            ];

            for (const selector of commentSelectors) {
                const elements = document.querySelectorAll(selector);
                
                elements.forEach((element, index) => {
                    if (results.length >= config.maxComments && config.maxComments > 0) return;
                    
                    try {
                        // Extract user info
                        const userLink = element.querySelector('a[href*="/user/"], a[href*="facebook.com/"]');
                        const username = userLink?.textContent?.trim() || '';
                        const profileUrl = userLink?.href || '';
                        
                        // Clean profile URL
                        let cleanProfileUrl = profileUrl;
                        if (profileUrl.includes('?')) {
                            cleanProfileUrl = profileUrl.split('?')[0];
                        }
                        
                        // Extract comment text
                        const textElements = element.querySelectorAll('span[dir="auto"], div[dir="auto"]');
                        let commentText = '';
                        
                        textElements.forEach(el => {
                            const text = el.textContent?.trim();
                            // Filter out UI elements and get actual comment
                            if (text && text.length > 5 && 
                                !text.includes('Like') && 
                                !text.includes('Reply') &&
                                !text.includes('Share') &&
                                text !== username) {
                                if (text.length > commentText.length) {
                                    commentText = text;
                                }
                            }
                        });
                        
                        // Extract timestamp
                        const timeEl = element.querySelector('abbr, time, a[href*="comment_id"]');
                        const timestamp = timeEl?.getAttribute('data-utime') || 
                                         timeEl?.getAttribute('datetime') ||
                                         timeEl?.textContent || '';
                        
                        // Extract reactions/likes
                        const reactionsEl = element.querySelector('[aria-label*="reaction"], [aria-label*="like"]');
                        const reactions = reactionsEl?.textContent?.match(/\d+/)?.[0] || '0';
                        
                        // Determine if this is a reply
                        const isReply = element.closest('[data-testid*="reply"]') !== null ||
                                       element.classList.contains('reply') ||
                                       element.getAttribute('aria-label')?.includes('Reply');
                        
                        if (username || commentText.length > 10) {
                            results.push({
                                username,
                                displayName: username,
                                profileUrl: cleanProfileUrl,
                                commentText: commentText.substring(0, 1000),
                                timestamp,
                                likes: parseInt(reactions) || 0,
                                isReply,
                            });
                        }
                    } catch (e) {
                        // Skip problematic elements
                    }
                });
                
                if (results.length > 0) break; // Use first successful strategy
            }

            // Strategy 2: Extract from aria-labels (backup)
            if (results.length === 0) {
                const allElements = document.querySelectorAll('[aria-label]');
                
                allElements.forEach(el => {
                    const label = el.getAttribute('aria-label') || '';
                    if (label.includes('Comment by') || label.includes('commented')) {
                        if (results.length >= config.maxComments && config.maxComments > 0) return;
                        
                        // Parse the aria-label
                        const match = label.match(/Comment by ([^:]+)/);
                        const username = match ? match[1].trim() : '';
                        
                        const textContent = el.textContent || '';
                        
                        if (username || textContent.length > 20) {
                            results.push({
                                username,
                                displayName: username,
                                profileUrl: '',
                                commentText: textContent.substring(0, 1000),
                                timestamp: '',
                                likes: 0,
                                isReply: false,
                            });
                        }
                    }
                });
            }

            return results;
        }, { maxComments, includeReplies });

        // Filter out duplicates
        const uniqueLeads = [];
        const seenComments = new Set();

        for (const comment of comments) {
            const key = `${comment.username}-${comment.commentText.substring(0, 50)}`;
            if (!seenComments.has(key) && (comment.username || comment.commentText)) {
                seenComments.add(key);
                uniqueLeads.push({
                    ...comment,
                    platform: 'facebook',
                });
            }
        }

        leads.push(...uniqueLeads);
        log.info(`Extracted ${leads.length} comments from Facebook post`);

        // If no comments found, try mobile version
        if (leads.length === 0) {
            log.info('No comments found on desktop version, trying mobile version...');
            const mobileLeads = await tryMobileVersion(page, url, config);
            leads.push(...mobileLeads);
        }

    } catch (error) {
        log.error(`Error scraping Facebook: ${error.message}`);
    }

    return leads;
}

/**
 * Try scraping the mobile version of Facebook
 * @param {import('playwright').Page} page - Playwright page instance
 * @param {string} url - The Facebook post URL
 * @param {Object} config - Scraper configuration
 * @returns {Promise<Array>} Array of lead objects
 */
async function tryMobileVersion(page, url, config) {
    const leads = [];
    
    try {
        // Convert to mobile URL
        const mobileUrl = url.replace('www.facebook.com', 'm.facebook.com')
                            .replace('facebook.com', 'm.facebook.com');
        
        // Set mobile user agent
        await page.setExtraHTTPHeaders({
            'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 14_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/14.0 Mobile/15E148 Safari/604.1',
        });
        
        await page.goto(mobileUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
        await page.waitForTimeout(3000);

        // Extract from mobile layout
        const comments = await page.evaluate((config) => {
            const results = [];
            const commentDivs = document.querySelectorAll('[data-sigil="comment"], .comment-body, div[id*="comment"]');
            
            commentDivs.forEach((div, index) => {
                if (results.length >= config.maxComments && config.maxComments > 0) return;
                
                try {
                    const userEl = div.querySelector('a[href*="/profile"], a[href*="/user"]');
                    const username = userEl?.textContent?.trim() || '';
                    const profileUrl = userEl?.href || '';
                    
                    const textEl = div.querySelector('[data-sigil="comment-body"], .comment-text');
                    const commentText = textEl?.textContent?.trim() || div.textContent?.trim() || '';
                    
                    if (username || commentText.length > 10) {
                        results.push({
                            username,
                            displayName: username,
                            profileUrl,
                            commentText: commentText.substring(0, 1000),
                            timestamp: '',
                            likes: 0,
                            isReply: false,
                        });
                    }
                } catch (e) {
                    // Skip
                }
            });
            
            return results;
        }, config);

        leads.push(...comments.map(c => ({ ...c, platform: 'facebook' })));
        
    } catch (error) {
        log.warning(`Mobile version scraping failed: ${error.message}`);
    }
    
    return leads;
}

export default facebookScraper;
