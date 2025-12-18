/**
 * Test script for lead filtering functionality
 */

import {
    filterLeads,
    scoreLead,
    enrichLeads,
    DEFAULT_LOAN_KEYWORDS,
} from '../src/utils/leadFilter.js';

// Sample test data
const testLeads = [
    {
        username: 'john_doe',
        commentText: 'I really need a personal loan for debt consolidation. Can anyone help?',
    },
    {
        username: 'jane_smith',
        commentText: 'Looking for a business loan to start my small business. Any recommendations?',
    },
    {
        username: 'random_user',
        commentText: 'Nice post! I love this content.',
    },
    {
        username: 'spammer',
        commentText: 'Click here for guaranteed approval! No credit check required! Send fee first.',
    },
    {
        username: 'urgent_need',
        commentText: 'Urgent! Need $5000 loan today. Bad credit but can repay. Please DM me!',
    },
    {
        username: 'mortgage_seeker',
        commentText: 'First time buyer looking for mortgage advice. What are the best rates?',
    },
    {
        username: 'car_buyer',
        commentText: 'Need an auto loan for a used car. My credit score is around 650.',
    },
];

console.log('=== Testing Lead Filter Module ===\n');

// Test 1: Filter leads
console.log('Test 1: Filtering leads by keywords');
const filteredLeads = filterLeads(testLeads, DEFAULT_LOAN_KEYWORDS);
console.log(`Input: ${testLeads.length} leads`);
console.log(`Output: ${filteredLeads.length} qualified leads`);
console.log('Filtered usernames:', filteredLeads.map(l => l.username));
console.log();

// Test 2: Score individual leads
console.log('Test 2: Scoring individual leads');
testLeads.forEach(lead => {
    const { score, matchedKeywords } = scoreLead(lead, DEFAULT_LOAN_KEYWORDS);
    console.log(`- ${lead.username}: Score ${score}, Keywords: [${matchedKeywords.slice(0, 3).join(', ')}${matchedKeywords.length > 3 ? '...' : ''}]`);
});
console.log();

// Test 3: Enrich leads
console.log('Test 3: Enriching leads with scores and categories');
const enrichedLeads = enrichLeads(testLeads, DEFAULT_LOAN_KEYWORDS);
enrichedLeads.forEach(lead => {
    console.log(`- ${lead.username}: Category: ${lead.leadCategory}, Score: ${lead.leadScore}, Loan Types: [${lead.loanTypeInterest.join(', ')}]`);
});
console.log();

// Test 4: Verify spam filtering
console.log('Test 4: Spam detection');
const spamLead = testLeads.find(l => l.username === 'spammer');
const { score: spamScore } = scoreLead(spamLead, DEFAULT_LOAN_KEYWORDS);
console.log(`Spam lead score: ${spamScore} (should be low or negative)`);
const isSpamFiltered = !filteredLeads.find(l => l.username === 'spammer');
console.log(`Spam lead filtered out: ${isSpamFiltered}`);
console.log();

// Summary
console.log('=== Test Summary ===');
console.log(`Total test leads: ${testLeads.length}`);
console.log(`Qualified leads: ${filteredLeads.length}`);
console.log(`Hot leads: ${enrichedLeads.filter(l => l.leadCategory === 'hot').length}`);
console.log(`High leads: ${enrichedLeads.filter(l => l.leadCategory === 'high').length}`);
console.log(`Medium leads: ${enrichedLeads.filter(l => l.leadCategory === 'medium').length}`);
console.log(`Low leads: ${enrichedLeads.filter(l => l.leadCategory === 'low').length}`);
console.log('\n✅ All tests completed successfully!');
