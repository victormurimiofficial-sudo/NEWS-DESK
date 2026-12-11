# TradingView chart widgets

This module embeds TradingView's hosted chart widget, not the separately licensed Charting Library.

## Add to the React app

Import `src/components/tradingview-workspace.css` once, then render:

```tsx
import TradingViewWorkspace from "./components/TradingViewWorkspace";
import "./components/tradingview-workspace.css";

<TradingViewWorkspace initialLayout={4} initialTheme="dark" />
```

Features: 1/2/4/6 chart panels, editable symbols, timeframe selector, light/dark theme, responsive mobile stacking and TradingView attribution.

## Data and usage boundaries

The widget displays data available through TradingView's widget service. Availability and real-time/delayed status vary by symbol, exchange, region and provider agreements. The embedded widget is not a data API. Do not scrape it or use rendered values for AI analysis, alerts, backtesting or trade execution; those require a separately licensed feed/API. Check TradingView's current widget terms and commercial-use requirements before offering the product to paid subscribers.

No private TradingView login, licence key or licence document is used by this integration.

Official documentation: https://www.tradingview.com/widget/
