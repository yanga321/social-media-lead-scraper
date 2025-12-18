# Social Media Lead Scraper for Loan Marketers

An Apify actor that scrapes leads from social media platforms (Threads, Facebook) by extracting commenter information from posts. This tool is designed specifically for loan marketers looking to identify potential customers who express interest in loans, financing, or related financial services.

## Features

- **Multi-Platform Support**: Scrape comments from Threads and Facebook posts
- **Smart Lead Filtering**: Automatically identify potential loan leads using keyword matching
- **Lead Scoring**: Score and categorize leads based on relevance (hot, high, medium, low)
- **Loan Type Detection**: Automatically detect the type of loan interest (personal, business, mortgage, auto, student, debt consolidation)
- **Spam Detection**: Filter out spam and scam comments
- **Configurable**: Customize keywords, comment limits, and scraping behavior
- **Proxy Support**: Built-in proxy configuration for reliable scraping

## Input Configuration

| Field | Type | Description | Default |
|-------|------|-------------|---------|
| `platform` | string | Social media platform to scrape (`threads` or `facebook`) | `threads` |
| `postUrls` | array | List of post URLs to scrape comments from | Required |
| `maxComments` | integer | Maximum comments to scrape per post (0 = unlimited) | `100` |
| `filterByKeywords` | boolean | Enable keyword-based lead filtering | `true` |
| `customKeywords` | array | Additional keywords for filtering | `[]` |
| `includeReplies` | boolean | Include replies to comments | `true` |
| `proxyConfiguration` | object | Proxy settings | Optional |
| `maxConcurrency` | integer | Maximum concurrent browser pages | `5` |

### Example Input

```json
{
    "platform": "threads",
    "postUrls": [
        "https://www.threads.net/@username/post/ABC123",
        "https://www.threads.net/@anotheruser/post/XYZ789"
    ],
    "maxComments": 100,
    "filterByKeywords": true,
    "customKeywords": ["need financing", "credit help"],
    "includeReplies": true,
    "maxConcurrency": 3
}
```

## Output

The actor outputs lead data to the default dataset. Each lead contains:

| Field | Description |
|-------|-------------|
| `username` | Commenter's username |
| `displayName` | Commenter's display name |
| `profileUrl` | Link to commenter's profile |
| `commentText` | The comment content |
| `timestamp` | When the comment was posted |
| `likes` | Number of likes/reactions |
| `isReply` | Whether this is a reply to another comment |
| `platform` | Source platform (threads/facebook) |
| `sourceUrl` | URL of the original post |
| `scrapedAt` | Timestamp of when the data was scraped |
| `leadScore` | Relevance score (0-100) |
| `leadCategory` | Category (hot/high/medium/low) |
| `matchedKeywords` | Keywords found in the comment |
| `loanTypeInterest` | Detected loan type interests |

### Example Output

```json
{
    "username": "john_doe",
    "displayName": "John Doe",
    "profileUrl": "https://www.threads.net/@john_doe",
    "commentText": "I really need a personal loan for debt consolidation. Can anyone recommend a good lender?",
    "timestamp": "2024-01-15T10:30:00Z",
    "likes": 5,
    "isReply": false,
    "platform": "threads",
    "sourceUrl": "https://www.threads.net/@financeadvice/post/ABC123",
    "scrapedAt": "2024-01-15T12:00:00Z",
    "leadScore": 65,
    "leadCategory": "high",
    "matchedKeywords": ["personal loan", "debt consolidation", "need a loan"],
    "loanTypeInterest": ["personal", "debt_consolidation"]
}
```

## Default Loan Keywords

The actor comes with a comprehensive list of loan-related keywords:

### Direct Loan Mentions
- need loan, looking for loan, loan help, loan assistance
- quick loan, fast loan, urgent loan, emergency loan

### Loan Types
- Personal loan, business loan, mortgage, home loan
- Car loan, auto loan, student loan, education loan

### Financial Need Indicators
- Need money, financial help, debt consolidation
- Bad credit, poor credit, credit repair

### Inquiry Phrases
- How to get loan, best loan, recommend loan
- DM me, inbox me, contact me

## Usage Tips

1. **Target Relevant Posts**: Focus on posts about financial topics, money advice, or debt-related discussions for better lead quality.

2. **Use Custom Keywords**: Add industry-specific terms or local language variations to improve lead detection.

3. **Monitor Lead Scores**: Prioritize leads with higher scores (hot/high categories) for better conversion rates.

4. **Respect Rate Limits**: Use reasonable `maxConcurrency` settings and enable proxy configuration to avoid being blocked.

5. **Comply with Terms of Service**: Ensure your use of scraped data complies with platform terms of service and applicable laws.

## Limitations

- **Login Requirements**: Some platforms may require login for full access to comments
- **Anti-Scraping Measures**: Social media platforms actively combat scraping; results may vary
- **Public Data Only**: Only publicly visible comments can be scraped
- **Rate Limiting**: Excessive scraping may result in temporary blocks

## Legal Disclaimer

This tool is provided for educational and research purposes. Users are responsible for ensuring their use of this tool complies with:

- Platform Terms of Service
- Applicable data protection laws (GDPR, CCPA, etc.)
- Anti-spam regulations (CAN-SPAM, etc.)
- Local laws regarding data collection and marketing

Always obtain proper consent before contacting scraped leads for marketing purposes.

## Support

For issues, feature requests, or questions, please open an issue on the GitHub repository or contact the developer.

## License

ISC License
