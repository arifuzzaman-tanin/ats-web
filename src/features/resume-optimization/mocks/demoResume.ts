/**
 * Temporary stand-in for the formatted text returned by the resume LLM.
 * The editor pipeline consumes this string exactly as it will consume the
 * eventual API response, so swapping the source does not affect rendering.
 */
export const demoResume = `# MAYA THOMPSON
**Senior Software Engineer**
Toronto, ON | (416) 555-0148 | maya.thompson@example.com | linkedin.com/in/mayathompson

## PROFESSIONAL SUMMARY
Product-minded Senior Software Engineer with **9+ years of experience** designing and delivering accessible, cloud-native web applications. Proven record leading cross-functional teams, modernizing legacy platforms, and improving delivery reliability for high-volume customer products. Deep expertise in React, TypeScript, Node.js, AWS, distributed systems, and pragmatic engineering leadership.

## TECHNICAL SKILLS
**Languages:** TypeScript, JavaScript, Python, SQL, HTML5, CSS3

**Frameworks & Libraries:** React, Next.js, Node.js, Express, Redux Toolkit, TanStack Query, Jest, Playwright

**Cloud & Data:** AWS, Docker, Kubernetes, PostgreSQL, Redis, DynamoDB, Elasticsearch

**Engineering Practices:** System design, REST and GraphQL APIs, CI/CD, observability, test automation, accessibility (WCAG 2.2), Agile delivery

## PROFESSIONAL EXPERIENCE
### Northstar Commerce — Senior Software Engineer
**Toronto, ON | March 2021 – Present**

- Led a six-person engineering squad delivering a new merchant onboarding platform used by **18,000+ businesses**, reducing median setup time by 42%.
- Designed a React and TypeScript component architecture that increased feature reuse, improved accessibility compliance, and cut UI regression defects by 31%.
- Decomposed a legacy Node.js service into independently deployable AWS workloads, improving peak throughput by 2.4× while maintaining a 99.95% service-level objective.
- Partnered with product, design, security, and support teams to define quarterly outcomes, sequence technical investments, and resolve high-impact customer pain points.
- Introduced contract testing, preview environments, and automated release checks that reduced rollback frequency from monthly to fewer than two per year.
- Mentored four engineers through design reviews, pairing sessions, and career plans; two earned promotions during the following performance cycle.

### Harbour Financial — Software Engineer
**Toronto, ON | June 2017 – February 2021**

- Built secure customer account workflows with React, Redux, and REST APIs for a digital banking platform serving more than 600,000 users.
- Created an event-driven notification service using Node.js, PostgreSQL, and AWS SQS that processed 12 million monthly events with resilient retry handling.
- Improved Core Web Vitals through route-level code splitting, caching, and image optimization, decreasing the 75th-percentile page load time by 38%.
- Collaborated with compliance specialists to implement auditable consent and data-retention controls for regulated financial workflows.
- Established frontend testing standards and a shared Playwright suite that shortened regression testing from two days to under three hours.
- Served in the production support rotation, writing runbooks and dashboards that reduced mean time to recovery by 27%.

### Cedar Labs — Associate Software Developer
**Waterloo, ON | September 2014 – May 2017**

- Developed responsive SaaS dashboards using JavaScript, React, Sass, and D3 for logistics and manufacturing customers.
- Implemented reusable data visualization components that helped operations teams identify fulfillment delays and capacity constraints.
- Added API integration tests and structured application logging, raising release confidence and reducing repeat production incidents.
- Worked directly with customer success teams to reproduce issues, explain technical trade-offs, and deliver incremental product improvements.

## SELECTED PROJECTS
### Platform Observability Modernization
- Defined service-level indicators for twelve customer-facing services and delivered Grafana dashboards, actionable alerts, and incident review templates.
- Reduced noisy alerts by 55% and gave product teams clear visibility into reliability trends and error-budget consumption.

### Accessible Design System
- Co-led an accessible design system with documented React components, design tokens, usage guidance, and automated accessibility tests.
- Supported adoption across five product teams and improved keyboard and screen-reader consistency throughout the customer journey.

## EDUCATION
**Bachelor of Applied Science, Systems Design Engineering**  
University of Waterloo, Waterloo, ON | 2014

## CERTIFICATIONS
- AWS Certified Solutions Architect – Associate, 2025
- Certified Kubernetes Application Developer (CKAD), 2024
- Professional Scrum Master I (PSM I), 2022

## COMMUNITY LEADERSHIP
- Volunteer mentor with CodeForward Toronto, supporting early-career developers through portfolio reviews and technical interview practice.
- Speaker at Toronto Web Performance Meetup: **“Practical Reliability for Frontend Teams”**, 2025.
`
