# Claude-Tetris

A modern Tetris game with global leaderboard functionality, built as an AI-human collaboration project to explore enterprise application development patterns using Claude Code and AWS infrastructure.

## Why Create This?

**Four Reasons:**
1. I'd been working through Anthropic's AI Fluency Course and needed a project to discuss as part of that; this one had been on the to-do list for a while
2. To model and validate an enterprise use-case in application development; the objective I had is that this AI Bot could address some Functional Testing elements at the end of the DevOps workflow
3. To continue expanding my usage of Anthropic's Claude Code and use it to create the Tetris AI Bot
4. Continue to learn and develop my skills in Web Application Development, Cloud Platforms and AI tooling. This one touches: Front-End Dev; NoSQL Database usage, API Development, Functions and AI Bot creation

## Project Overview

This project demonstrates a full-stack web application deployment using modern DevOps practices, serverless architecture, and AI-assisted development. The game features a blue-to-pink gradient theme, real-time leaderboard, and automated CI/CD pipeline.

**Key Features:**
- Classic Tetris gameplay using [classic-tetris-js](https://github.com/llop/classic-tetris-js)
- Global leaderboard with top 10 scores
- Modern glassmorphism UI with blue/pink gradient theme
- Serverless backend with auto-scaling capabilities
- CloudFront CDN for global performance
- AI bot for automated gameplay testing

## Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   Route53 DNS   │◄───┤   CloudFront    │    │   API Gateway    │    │   Lambda Fn     │
│   Custom Domain │    │   Distribution  │    │   (REST API)     │◄───┤   Submit Score  │
└─────────────────┘    └─────────────────┘    └──────────────────┘    └─────────────────┘
                                │                       │                       │
                                │                       │              ┌─────────────────┐
                                ▼                       │              │   Lambda Fn     │
                       ┌─────────────────┐              └──────────────┤   Get Leaders   │
                       │   S3 Bucket     │                             └─────────────────┘
                       │   Static Files  │                                      │
                       └─────────────────┘                                      ▼
                                                                       ┌─────────────────┐
                                                                       │   DynamoDB      │
                                                                       │   - Scores      │
                                                                       │   - Leaderboard │
                                                                       └─────────────────┘
```

**Technology Stack:**
- **Frontend:** Vanilla JS, HTML5 Canvas, CSS3 (Glassmorphism)
- **Backend:** AWS Lambda (Node.js 20.x), API Gateway v2
- **Database:** DynamoDB (serverless NoSQL)
- **Hosting:** S3 + CloudFront + Route53
- **IaC:** CloudFormation templates
- **CI/CD:** GitHub Actions with OIDC

## Planning Approach

### Phase 1: Architecture Decision (Collaborative)
- Iterative discussion on serverless vs traditional hosting approaches
- Collaborative evaluation of AWS services for cost efficiency and scalability
- Joint design of API endpoints and DynamoDB data models
- Agreed on blue/pink gradient visual theme and user experience

### Phase 2: Infrastructure as Code (Human-Led)
- Created modular CloudFormation templates for each service
- Implemented GitHub Actions workflows for automated deployment
- Set up OIDC authentication for secure AWS access
- Designed dependency management between stack deployments

### Phase 3: Game Development (AI-Led)
- Integrated classic-tetris-js with custom styling
- Built responsive UI with glassmorphism effects
- Implemented API integration with error handling
- Fixed issues with leaderboard seeding

### Phase 4: DevOps & Testing (Collaborative)
- Automated deployment pipeline with rollback capabilities
- Cross-browser testing and performance optimization
- Security hardening and API rate limiting
- Domain configuration and SSL certificate management
- **AI Bot Development**: Created autonomous Tetris AI using Claude Code (enhanced with Google Gemini) for functional testing and leaderboard validation

## Prerequisites

### 1. AWS Top-Level Domain
- Route53 hosted zone for your domain (e.g., `yourdomain.com`)
- Domain must be registered and DNS pointed to Route53

### 2. GitHub OIDC Configuration
Set up AWS OIDC trust relationship for GitHub Actions and create IAM role with trust policy allowing GitHub Actions access.

### 3. GitHub Repository Secrets & Variables

**Required Secrets:**
- `AWS_ROLE_ARN` - ARN of the GitHub Actions execution role
- `AWS_REGION` - Target AWS region (e.g., `eu-west-2`)
- `AWS_ACCOUNT_ID` - Your AWS account ID

**Required Variables:**
- `ROOT_DOMAIN` - Your root domain (e.g., `yourdomain.com`)
- `API_DOMAIN` - API subdomain (e.g., `tetris-api.yourdomain.com`)
- `APP_DOMAIN` - App subdomain (e.g., `tetris.yourdomain.com`)
- `BUCKET_NAME` - S3 bucket name for static files

## Deployment Flow

```mermaid
graph TD
    A[Push to Main] --> B[Deploy IAM Roles]
    A --> C[Deploy DynamoDB Tables]
    
    B --> D[Deploy Submit Score Lambda]
    C --> D
    B --> E[Deploy Leaderboard Lambda]
    C --> E
    
    D --> F[Deploy API Gateway]
    E --> F
    
    A --> G[Deploy API Certificate]
    A --> H[Deploy Web Certificate]
    A --> I[Deploy S3 Bucket]
    
    I --> J[Deploy CloudFront]
    H --> J
    
    F --> K[Deploy API Route53 Record]
    G --> K
    
    J --> L[Deploy Web Route53 Record]
    
    F --> M[Upload Updated Frontend Files]
    K --> M
    
    M --> N[Test Deployment]
    L --> N
    
    style A fill:#e1f5fe
    style N fill:#c8e6c9
    style F fill:#fff3e0
    style J fill:#fff3e0
```

## Quick Start

1. **Fork this repository** and configure secrets/variables

2. **Update API endpoint** in `website-fe-and-backend/api.js`:
   ```javascript
   endpoint: 'https://tetris-api.yourdomain.com'
   ```

3. **Deploy via GitHub Actions**:
   - Push to main branch to trigger deployment
   - Monitor workflow progress in Actions tab
   - Deployment takes ~10-15 minutes

4. **Access your game**:
   - Game: `https://tetris.yourdomain.com`
   - API: `https://tetris-api.yourdomain.com/leaderboard`

## AI Bot Integration

The project includes an AI-powered Tetris bot (`tetris-ai.js`) developed using Claude Code and enhanced with Google Gemini that:
- Implements advanced piece placement algorithms with lookahead planning
- Automatically submits scores to test the leaderboard functionality
- Uses Playwright for browser automation and game interaction
- Provides functional testing validation in the deployment pipeline
- Serves as a proof-of-concept for AI-driven quality assurance

**Enterprise Use Case**: Demonstrates how AI bots can replace traditional functional testing, automatically validating end-to-end workflows including UI interaction, API calls, and database operations.

Run the bot locally:
```bash
npm install playwright
node tetris-ai.js https://tetris.yourdomain.com
```

## Architecture Benefits

- **Serverless**: Auto-scaling, pay-per-use pricing
- **Global CDN**: Sub-100ms response times worldwide
- **Zero-downtime deployments**: Blue/green deployment via CloudFormation
- **Infrastructure as Code**: Reproducible, version-controlled infrastructure
- **Security**: OIDC authentication, least-privilege access patterns

## Cost Estimate

Monthly costs for moderate usage (1,000 games/day):
- Lambda executions: ~$1
- DynamoDB reads/writes: ~$2
- CloudFront data transfer: ~$1
- S3 hosting: ~$0.50
- Route53 DNS: $1

**Total: ~$5.50/month**

## Credits

- **Tetris Game Engine**: [Albert Lobo](https://github.com/llop/classic-tetris-js) - Classic Tetris implementation
- **AI Development**: Built using Anthropic's Claude Code and Google Gemini  - feedback and game guidance provided by James
- **Project Framework**: Created as part of Anthropic's AI Fluency course

---

*This project demonstrates AI-human collaboration in modern software development, showcasing enterprise application patterns and DevOps automation.*