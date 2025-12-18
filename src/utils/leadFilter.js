/**
 * Lead Filtering Utility
 * 
 * Provides keyword-based filtering to identify potential loan leads
 * from social media comments.
 */

import { log } from 'apify';

/**
 * Default keywords that indicate interest in loans or financing
 * These are commonly used phrases by people seeking financial assistance
 */
export const DEFAULT_LOAN_KEYWORDS = [
    // Direct loan mentions
    'need loan',
    'need a loan',
    'looking for loan',
    'looking for a loan',
    'want loan',
    'want a loan',
    'loan help',
    'loan assistance',
    'apply for loan',
    'get a loan',
    'loan application',
    'loan approval',
    'loan offer',
    'loan provider',
    'loan lender',
    'legit loan',
    'legitimate loan',
    'trusted loan',
    'quick loan',
    'fast loan',
    'urgent loan',
    'emergency loan',
    'instant loan',
    'same day loan',
    
    // Personal loans
    'personal loan',
    'personal finance',
    'personal credit',
    'unsecured loan',
    
    // Business loans
    'business loan',
    'small business loan',
    'startup loan',
    'business funding',
    'business finance',
    'working capital',
    'business credit',
    'sba loan',
    
    // Mortgage and home loans
    'mortgage',
    'home loan',
    'house loan',
    'refinance',
    'refinancing',
    'home equity',
    'first time buyer',
    'first-time buyer',
    'down payment',
    
    // Auto loans
    'car loan',
    'auto loan',
    'vehicle loan',
    'car finance',
    'auto finance',
    
    // Student loans
    'student loan',
    'education loan',
    'tuition loan',
    'college loan',
    
    // Debt and credit
    'debt consolidation',
    'consolidate debt',
    'pay off debt',
    'debt relief',
    'credit repair',
    'bad credit',
    'poor credit',
    'no credit',
    'credit score',
    'improve credit',
    'fix credit',
    
    // Financial need indicators
    'need money',
    'need cash',
    'financial help',
    'financial assistance',
    'financially struggling',
    'money problems',
    'cash advance',
    'payday',
    'borrow money',
    'borrowing',
    'lending',
    'lender',
    
    // Interest and rates
    'interest rate',
    'low interest',
    'apr',
    'monthly payment',
    'installment',
    
    // Questions and inquiries
    'how to get loan',
    'where to get loan',
    'best loan',
    'recommend loan',
    'loan recommendation',
    'anyone know loan',
    'can anyone help',
    'dm me',
    'send dm',
    'inbox me',
    'contact me',
    'help me',
    'please help',
    
    // Specific amounts (common loan amounts)
    'need $',
    'looking for $',
    'borrow $',
    '$1000',
    '$2000',
    '$5000',
    '$10000',
    '$10,000',
    '$20,000',
    '$50,000',
];

/**
 * Keywords that might indicate spam or scam comments to exclude
 */
export const SPAM_INDICATORS = [
    'click here',
    'visit my profile',
    'check my bio',
    'link in bio',
    'guaranteed approval',
    '100% guaranteed',
    'no credit check required',
    'wire transfer',
    'western union',
    'bitcoin only',
    'crypto only',
    'upfront fee',
    'processing fee first',
    'send fee',
    'pay fee first',
];

/**
 * Filters leads based on keyword matching
 * @param {Array} leads - Array of lead objects
 * @param {Array} keywords - Array of keywords to match
 * @returns {Array} Filtered leads that match keywords
 */
export function filterLeads(leads, keywords = DEFAULT_LOAN_KEYWORDS) {
    if (!leads || leads.length === 0) {
        return [];
    }

    const filteredLeads = leads.filter(lead => {
        const commentText = (lead.commentText || '').toLowerCase();
        const username = (lead.username || '').toLowerCase();
        
        // Check if comment contains any of the keywords
        const hasKeyword = keywords.some(keyword => {
            const lowerKeyword = keyword.toLowerCase();
            return commentText.includes(lowerKeyword);
        });
        
        // Check for spam indicators
        const isSpam = SPAM_INDICATORS.some(indicator => {
            return commentText.includes(indicator.toLowerCase());
        });
        
        // Include if has keyword and is not spam
        return hasKeyword && !isSpam;
    });

    log.info(`Filtered ${leads.length} leads down to ${filteredLeads.length} qualified leads`);
    
    return filteredLeads;
}

/**
 * Scores a lead based on keyword relevance
 * Higher score = more likely to be a qualified lead
 * @param {Object} lead - Lead object
 * @param {Array} keywords - Array of keywords
 * @returns {number} Lead score (0-100)
 */
export function scoreLead(lead, keywords = DEFAULT_LOAN_KEYWORDS) {
    const commentText = (lead.commentText || '').toLowerCase();
    let score = 0;
    let matchedKeywords = [];

    // Count keyword matches
    for (const keyword of keywords) {
        if (commentText.includes(keyword.toLowerCase())) {
            score += 10;
            matchedKeywords.push(keyword);
        }
    }

    // Bonus for urgency indicators
    const urgencyWords = ['urgent', 'asap', 'immediately', 'today', 'now', 'emergency'];
    for (const word of urgencyWords) {
        if (commentText.includes(word)) {
            score += 5;
        }
    }

    // Bonus for contact willingness
    const contactIndicators = ['dm', 'inbox', 'message', 'contact', 'email', 'call'];
    for (const indicator of contactIndicators) {
        if (commentText.includes(indicator)) {
            score += 5;
        }
    }

    // Penalty for spam indicators
    for (const spam of SPAM_INDICATORS) {
        if (commentText.includes(spam.toLowerCase())) {
            score -= 20;
        }
    }

    // Cap score at 100
    score = Math.min(Math.max(score, 0), 100);

    return {
        score,
        matchedKeywords,
    };
}

/**
 * Enriches leads with scoring and categorization
 * @param {Array} leads - Array of lead objects
 * @param {Array} keywords - Array of keywords
 * @returns {Array} Enriched leads with scores and categories
 */
export function enrichLeads(leads, keywords = DEFAULT_LOAN_KEYWORDS) {
    return leads.map(lead => {
        const { score, matchedKeywords } = scoreLead(lead, keywords);
        
        // Categorize the lead
        let category = 'low';
        if (score >= 30) category = 'medium';
        if (score >= 50) category = 'high';
        if (score >= 70) category = 'hot';

        // Determine loan type interest
        const loanTypes = [];
        const commentLower = (lead.commentText || '').toLowerCase();
        
        if (commentLower.includes('personal') || commentLower.includes('unsecured')) {
            loanTypes.push('personal');
        }
        if (commentLower.includes('business') || commentLower.includes('startup') || commentLower.includes('sba')) {
            loanTypes.push('business');
        }
        if (commentLower.includes('mortgage') || commentLower.includes('home loan') || commentLower.includes('house')) {
            loanTypes.push('mortgage');
        }
        if (commentLower.includes('car') || commentLower.includes('auto') || commentLower.includes('vehicle')) {
            loanTypes.push('auto');
        }
        if (commentLower.includes('student') || commentLower.includes('education') || commentLower.includes('college')) {
            loanTypes.push('student');
        }
        if (commentLower.includes('debt') || commentLower.includes('consolidat')) {
            loanTypes.push('debt_consolidation');
        }
        
        if (loanTypes.length === 0) {
            loanTypes.push('general');
        }

        return {
            ...lead,
            leadScore: score,
            leadCategory: category,
            matchedKeywords,
            loanTypeInterest: loanTypes,
        };
    });
}

/**
 * Groups leads by category for easier processing
 * @param {Array} leads - Array of enriched lead objects
 * @returns {Object} Leads grouped by category
 */
export function groupLeadsByCategory(leads) {
    return {
        hot: leads.filter(l => l.leadCategory === 'hot'),
        high: leads.filter(l => l.leadCategory === 'high'),
        medium: leads.filter(l => l.leadCategory === 'medium'),
        low: leads.filter(l => l.leadCategory === 'low'),
    };
}

export default {
    DEFAULT_LOAN_KEYWORDS,
    SPAM_INDICATORS,
    filterLeads,
    scoreLead,
    enrichLeads,
    groupLeadsByCategory,
};
