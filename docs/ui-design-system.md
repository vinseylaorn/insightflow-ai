# UI design system

## Foundations

| Token | Light | Dark |
|---|---|---|
| Primary / secondary | #4F46E5 / #7C3AED | #A5B4FC / #C4B5FD |
| Background / surface | #F8FAFC / #FFFFFF | #080F20 / #111B30 |
| Text / muted | #0F172A / #475569 | #F8FAFC / #CBD5E1 |
| Border | #E2E8F0 | #334155 |
| Success / warning / danger | #10B981 / #F59E0B / #EF4444 | #34D399 / #FBBF24 / #FCA5A5 |

Use semantic colors as indicators alongside text and icons. Darken text variants to meet 4.5:1 for regular text. Inter for English and Noto Sans Khmer for Khmer. Body 14–16 px, line height 1.5 and 1.85 respectively, no Khmer letter spacing. Titles 24–32 px. Tabular numbers. Use a 4 px spacing unit, 16–24 px gutters, 10–16 px radii, one-pixel boundaries and quiet shadows. Limit transitions to 150 ms and respect reduced motion.

## Information architecture for phase 4 onward

- Main — Overview, AI Assistant, AI Insights.
- Analytics — Sales Analytics, Revenue & Profit, Product Analytics, Inventory Analytics, Customer Analytics, Branch Analytics.
- Artificial Intelligence — Sales Forecasting, Inventory Prediction, Product Recommendations, Anomaly Detection, Customer Segmentation.
- Management — Data Sources, Reports, Automation, Notifications, Team Members, Roles & Permissions, Audit Logs, Settings.

Use a collapsible 248/72 px sidebar and sticky 64 px header. Include business and branch selectors, global search, date range, language, theme, notifications and user profile. Hide inaccessible routes. Small screens use an accessible drawer, filter sheet and sticky abbreviated header. Reserve bottom space for the floating assistant. Only expose working actions.

## Overview wireframe

```text
Navigation | Business  Branch   Search   Date   Locale   Theme   Alerts   Profile
           | Overview                         Category    Currency     Demo label
           | Revenue          Profit          Expenses         Orders
           | Customers        Order value     Inventory value  Low stock
           | Revenue and profit trend ........................ Sales by category
           | Branch comparison           Payment methods       Top products
           | Day × hour heatmap .............................. Customer growth
           | Inventory status            Actual vs forecast    Floating assistant
```

Display eight compact metric cards in 4, 2 or 1 columns at desktop, tablet and phone widths. Show value, prior value, signed percentage and directional label, sparkline and keyboard-accessible definition. All cards and charts share today, yesterday, last 7/30 days, this month, last month, this year or custom dates, business, branch, category and currency. Clear stale results on scope change. Distinguish unknown from zero. Label prediction intervals, currency and cutoff.

Use shadcn/ui primitives, Lucide icons and Apache ECharts with accessible table alternatives. TanStack Query owns remote results, Zustand transient layout preferences, React Hook Form and Zod validated forms, next-intl translations. Use semantic headings and landmarks, skip link, 44 px touch targets, visible focus and Escape to dismiss dialogs. Restore focus on close. Tables scroll within containers. Keep primary identifiers visible. Skeletons match content size. Empty states explain missing data. Errors preserve filters and offer retry. Announce successful changes with non-blocking live toasts. Provide dark, light and Khmer visual regression checks.

The initial foundation screen is a bilingual service monitor showing observed readiness, refresh time and retry. It contains no synthetic KPIs or inaccessible navigation.
